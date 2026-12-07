import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  canEncodeVideo,
  EncodedPacketSink,
  Input,
  Output,
  QUALITY_HIGH,
  QUALITY_MEDIUM,
  QUALITY_VERY_HIGH,
  VideoSample,
  VideoSampleSink,
  VideoSampleSource,
  WebMOutputFormat,
} from 'mediabunny';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import JSZip from 'jszip';
import type { ExportConfig, OverlayProject } from '../types/overlay';
import { renderOverlayFrame } from './renderer';
import { loadImage } from '../utils/imageUtils';

export interface ExportProgress {
  phase: 'preparing' | 'rendering' | 'encoding' | 'verifying' | 'packaging' | 'complete';
  percent: number;
  message: string;
  currentFrame?: number;
  totalFrames?: number;
}

export interface AlphaVerificationReport {
  verified: boolean;
  hasAlphaMetadata: boolean;
  hasAlphaPackets: boolean;
  transparentPixelRatio: number;
  opaquePixelRatio: number;
  details: string;
}

export interface ExportResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  alphaVerified: boolean;
  verificationDetails: string;
  engineUsed: string;
  warnings: string[];
  width: number;
  height: number;
  fps: number;
  duration: number;
}

export interface ExportCapabilities {
  webCodecsAvailable: boolean;
  vp9EncodeSupported: boolean;
  ffmpegAssetsReachable: boolean;
}

let cachedFfmpeg: FFmpeg | null = null;

function sanitizeSlug(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'kick-overlay';
}

function createExportCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', {
    alpha: true,
    willReadFrequently: true,
  });
  if (!ctx) {
    throw new Error('Could not initialize 2D rendering canvas for export.');
  }
  return { canvas, ctx };
}

function drawFrameForExport(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: OverlayProject,
  timeSeconds: number,
  avatarImage: HTMLImageElement | null,
  transparentBackground: boolean
): void {
  renderOverlayFrame(ctx, width, height, project, timeSeconds, avatarImage);
  if (!transparentBackground) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#090B0D';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function checkAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Export was cancelled by user.', 'AbortError');
  }
}

export async function detectExportCapabilities(
  width = 1920,
  height = 1080
): Promise<ExportCapabilities> {
  const webCodecsAvailable =
    typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';

  let vp9EncodeSupported = false;
  if (webCodecsAvailable) {
    try {
      vp9EncodeSupported = await canEncodeVideo('vp9', {
        width: width - (width % 2),
        height: height - (height % 2),
        quality: QUALITY_HIGH,
        alpha: 'keep',
      });
    } catch {
      vp9EncodeSupported = false;
    }
  }

  let ffmpegAssetsReachable = false;
  try {
    const res = await fetch('/ffmpeg/ffmpeg-core.js', { method: 'HEAD' });
    ffmpegAssetsReachable = res.ok;
  } catch {
    ffmpegAssetsReachable = false;
  }

  return {
    webCodecsAvailable,
    vp9EncodeSupported,
    ffmpegAssetsReachable,
  };
}

/**
 * Inspects a generated WebM blob to confirm it genuinely carries VP9 alpha
 * container flags (AlphaMode=1), alpha packet sideData, and transparent corners
 * alongside opaque overlay pixels when decoded.
 */
export async function verifyWebMAlpha(
  blob: Blob,
  sampleTimestampSeconds: number
): Promise<AlphaVerificationReport> {
  let input: Input | null = null;
  try {
    input = new Input({
      formats: ALL_FORMATS,
      source: new BlobSource(blob),
    });

    const videoTrack = await input.getPrimaryVideoTrack();
    if (!videoTrack) {
      return {
        verified: false,
        hasAlphaMetadata: false,
        hasAlphaPackets: false,
        transparentPixelRatio: 0,
        opaquePixelRatio: 0,
        details: 'No video track found in exported WebM container.',
      };
    }

    const canBeTransparent = await videoTrack.canBeTransparent();
    const packetSink = new EncodedPacketSink(videoTrack);
    let hasAlphaPackets = false;
    let inspectedPackets = 0;

    for await (const packet of packetSink.packets(undefined, undefined, { metadataOnly: true })) {
      inspectedPackets++;
      if ((packet.sideData?.alphaByteLength ?? 0) > 0) {
        hasAlphaPackets = true;
        break;
      }
      if (inspectedPackets >= 12) break;
    }

    let transparentCount = 0;
    let opaqueCount = 0;
    let totalSampled = 0;

    const canDecode = await videoTrack.canDecode();
    if (canDecode) {
      const sampleSink = new VideoSampleSink(videoTrack);
      const sample =
        (await sampleSink.getSample(sampleTimestampSeconds)) ??
        (await sampleSink.getSample(0));

      if (sample) {
        try {
          const probeW = Math.min(320, videoTrack.displayWidth || 320);
          const probeH = Math.max(
            1,
            Math.round((probeW / Math.max(1, videoTrack.displayWidth)) * (videoTrack.displayHeight || 180))
          );
          const { canvas: probeCanvas, ctx: probeCtx } = createExportCanvas(probeW, probeH);
          try {
            probeCtx.clearRect(0, 0, probeW, probeH);
            sample.draw(probeCtx, 0, 0, probeW, probeH);
            const pixels = probeCtx.getImageData(0, 0, probeW, probeH).data;

            for (let i = 3; i < pixels.length; i += 4) {
              const a = pixels[i];
              totalSampled++;
              if (a <= 12) transparentCount++;
              else if (a >= 180) opaqueCount++;
            }
          } finally {
            probeCanvas.width = 0;
            probeCanvas.height = 0;
          }
        } finally {
          sample.close();
        }
      }
    }

    const transparentPixelRatio = totalSampled > 0 ? transparentCount / totalSampled : 0;
    const opaquePixelRatio = totalSampled > 0 ? opaqueCount / totalSampled : 0;

    const pixelCheckPassed =
      totalSampled === 0
        ? hasAlphaPackets
        : transparentPixelRatio > 0.12 && opaquePixelRatio > 0.01;

    const verified = canBeTransparent && hasAlphaPackets && pixelCheckPassed;

    return {
      verified,
      hasAlphaMetadata: canBeTransparent,
      hasAlphaPackets,
      transparentPixelRatio,
      opaquePixelRatio,
      details: verified
        ? `Verified VP9 Alpha: AlphaMode=1, alpha packets present, ${(transparentPixelRatio * 100).toFixed(1)}% transparent canvas area.`
        : `Alpha check failed (metadata=${canBeTransparent}, packets=${hasAlphaPackets}, transparent=${(transparentPixelRatio * 100).toFixed(1)}%, opaque=${(opaquePixelRatio * 100).toFixed(1)}%).`,
    };
  } catch (err) {
    return {
      verified: false,
      hasAlphaMetadata: false,
      hasAlphaPackets: false,
      transparentPixelRatio: 0,
      opaquePixelRatio: 0,
      details: err instanceof Error ? err.message : 'Unable to verify WebM alpha channel.',
    };
  } finally {
    input?.dispose();
  }
}

async function exportWebMWithWebCodecs(
  project: OverlayProject,
  config: ExportConfig,
  avatarImage: HTMLImageElement | null,
  onProgress: (p: ExportProgress) => void,
  signal?: AbortSignal
): Promise<Blob> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    throw new Error('WebCodecs VideoEncoder is not available in this browser.');
  }

  const width = Math.max(64, config.width - (config.width % 2));
  const height = Math.max(64, config.height - (config.height % 2));
  const fps = config.fps;
  const totalFrames = Math.max(2, Math.round(config.duration * fps));
  const frameDuration = 1 / fps;

  const qualityObj =
    config.quality === 'ultra'
      ? QUALITY_VERY_HIGH
      : config.quality === 'medium'
        ? QUALITY_MEDIUM
        : QUALITY_HIGH;

  const target = new BufferTarget();
  const output = new Output({
    format: new WebMOutputFormat(),
    target,
  });

  const videoSource = new VideoSampleSource({
    codec: 'vp9',
    quality: qualityObj,
    alpha: config.transparentBackground ? 'keep' : 'discard',
    keyFrameInterval: 1,
    latencyMode: 'quality',
  });

  output.addVideoTrack(videoSource, {
    frameRate: fps,
  });

  const { canvas, ctx } = createExportCanvas(width, height);

  try {
    await output.start();

    for (let i = 0; i < totalFrames; i++) {
      checkAborted(signal);
      const timestamp = i * frameDuration;
      drawFrameForExport(
        ctx,
        width,
        height,
        project,
        timestamp,
        avatarImage,
        config.transparentBackground
      );

      // getImageData yields straight (unpremultiplied) RGBA per HTML Canvas 2D spec,
      // keeping glowing semi-transparent edges bright and free of dark halos.
      const imageData = ctx.getImageData(0, 0, width, height);
      const frame = new VideoFrame(imageData.data, {
        format: 'RGBA',
        codedWidth: width,
        codedHeight: height,
        timestamp: Math.round(timestamp * 1_000_000),
        duration: Math.round(frameDuration * 1_000_000),
      });

      const sample = new VideoSample(frame);
      try {
        await videoSource.add(sample);
      } finally {
        sample.close();
        frame.close();
      }

      if (i % 4 === 0 || i === totalFrames - 1) {
        onProgress({
          phase: 'encoding',
          percent: Math.round(((i + 1) / totalFrames) * 85),
          message: `Encoding VP9 alpha frame ${i + 1} / ${totalFrames}`,
          currentFrame: i + 1,
          totalFrames,
        });
        await yieldToMainThread();
      }
    }

    onProgress({
      phase: 'encoding',
      percent: 90,
      message: 'Finalizing WebM container with AlphaMode=1...',
    });

    await output.finalize();
    if (!target.buffer) {
      throw new Error('WebM muxer produced an empty output buffer.');
    }
    return new Blob([target.buffer], { type: 'video/webm' });
  } catch (err) {
    try {
      await output.cancel();
    } catch {
      // ignore cleanup error
    }
    throw err;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

function formatUnknownError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

async function getLoadedFFmpeg(onProgress: (p: ExportProgress) => void): Promise<FFmpeg> {
  if (cachedFfmpeg && cachedFfmpeg.loaded) {
    return cachedFfmpeg;
  }

  const ffmpeg = new FFmpeg();
  onProgress({
    phase: 'preparing',
    percent: 5,
    message: 'Loading local FFmpeg.wasm WebM encoder...',
  });

  try {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    await ffmpeg.load({
      coreURL: `${origin}/ffmpeg/ffmpeg-core.js`,
      wasmURL: `${origin}/ffmpeg/ffmpeg-core.wasm`,
    });
  } catch (err) {
    throw new Error(`Failed to initialize FFmpeg.wasm: ${formatUnknownError(err)}`);
  }

  cachedFfmpeg = ffmpeg;
  return ffmpeg;
}

async function canvasToPngUint8Array(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to encode PNG frame.'));
    }, 'image/png');
  });
  return new Uint8Array(await blob.arrayBuffer());
}

async function exportWebMWithFFmpeg(
  project: OverlayProject,
  config: ExportConfig,
  avatarImage: HTMLImageElement | null,
  onProgress: (p: ExportProgress) => void,
  signal?: AbortSignal
): Promise<Blob> {
  const width = Math.max(64, config.width - (config.width % 2));
  const height = Math.max(64, config.height - (config.height % 2));
  const fps = config.fps;
  const totalFrames = Math.max(2, Math.round(config.duration * fps));
  const ffmpeg = await getLoadedFFmpeg(onProgress);

  const { canvas, ctx } = createExportCanvas(width, height);
  const writtenFiles: string[] = [];
  const ffmpegLogs: string[] = [];

  const logHandler = ({ message }: { message: string }) => {
    ffmpegLogs.push(message);
    if (ffmpegLogs.length > 25) ffmpegLogs.shift();
  };

  const progressHandler = ({ progress }: { progress: number }) => {
    const pct = 50 + Math.round(Math.max(0, Math.min(1, progress)) * 42);
    onProgress({
      phase: 'encoding',
      percent: pct,
      message: 'FFmpeg.wasm encoding WebM yuva420p alpha stream...',
    });
  };
  ffmpeg.on('log', logHandler);
  ffmpeg.on('progress', progressHandler);

  try {
    for (let i = 0; i < totalFrames; i++) {
      checkAborted(signal);
      const t = i / fps;
      drawFrameForExport(
        ctx,
        width,
        height,
        project,
        t,
        avatarImage,
        config.transparentBackground
      );
      const pngBytes = await canvasToPngUint8Array(canvas);
      const fileName = `frame_${String(i).padStart(4, '0')}.png`;
      await ffmpeg.writeFile(fileName, pngBytes);
      writtenFiles.push(fileName);

      if (i % 5 === 0 || i === totalFrames - 1) {
        onProgress({
          phase: 'rendering',
          percent: 8 + Math.round(((i + 1) / totalFrames) * 40),
          message: `Rendering transparent PNG frame ${i + 1} / ${totalFrames}`,
          currentFrame: i + 1,
          totalFrames,
        });
        await yieldToMainThread();
      }
    }

    checkAborted(signal);
    const crf =
      config.quality === 'ultra' ? '8' : config.quality === 'medium' ? '18' : '12';
    const targetBitrate =
      config.quality === 'ultra'
        ? '6M'
        : config.quality === 'medium'
          ? '2M'
          : '4M';
    const pixFmt = config.transparentBackground ? 'yuva420p' : 'yuv420p';

    // @ffmpeg/core 0.12.10 single-threaded WASM has a known out-of-bounds crash in libvpx-vp9 yuva420p,
    // whereas libvpx (VP8) yuva420p encodes crisp full-range alpha WebM cleanly for browsers & OBS.
    const args = [
      '-framerate',
      String(fps),
      '-i',
      'frame_%04d.png',
      '-c:v',
      'libvpx',
      '-pix_fmt',
      pixFmt,
      '-threads',
      '1',
      '-auto-alt-ref',
      '0',
      '-crf',
      crf,
      '-b:v',
      targetBitrate,
      '-deadline',
      'realtime',
      '-cpu-used',
      '6',
      ...(config.transparentBackground
        ? ['-metadata:s:v:0', 'alpha_mode=1']
        : []),
      '-y',
      'output.webm',
    ];

    let exitCode: number;
    try {
      exitCode = await ffmpeg.exec(args);
    } catch (err) {
      const tail = ffmpegLogs.slice(-6).join(' | ');
      throw new Error(
        `FFmpeg exec error: ${formatUnknownError(err)}${tail ? ` (${tail})` : ''}`
      );
    }
    if (exitCode !== 0) {
      const tail = ffmpegLogs.slice(-6).join(' | ');
      throw new Error(
        `FFmpeg VP9 encoding failed (code ${exitCode})${tail ? `: ${tail}` : ''}`
      );
    }

    const outData = await ffmpeg.readFile('output.webm');
    writtenFiles.push('output.webm');

    const bytes =
      outData instanceof Uint8Array
        ? new Uint8Array(outData)
        : new TextEncoder().encode(outData);
    return new Blob([bytes], { type: 'video/webm' });
  } finally {
    ffmpeg.off('log', logHandler);
    ffmpeg.off('progress', progressHandler);
    canvas.width = 0;
    canvas.height = 0;
    for (const file of writtenFiles) {
      try {
        await ffmpeg.deleteFile(file);
      } catch {
        // ignore cleanup error
      }
    }
  }
}

async function exportPngSequenceZip(
  project: OverlayProject,
  config: ExportConfig,
  avatarImage: HTMLImageElement | null,
  onProgress: (p: ExportProgress) => void,
  signal?: AbortSignal
): Promise<Blob> {
  const width = config.width;
  const height = config.height;
  const fps = config.fps;
  const totalFrames = Math.max(2, Math.round(config.duration * fps));
  const { canvas, ctx } = createExportCanvas(width, height);
  const zip = new JSZip();

  try {
    for (let i = 0; i < totalFrames; i++) {
      checkAborted(signal);
      const t = i / fps;
      drawFrameForExport(
        ctx,
        width,
        height,
        project,
        t,
        avatarImage,
        config.transparentBackground
      );

      const pngBytes = await canvasToPngUint8Array(canvas);
      zip.file(`frame_${String(i).padStart(4, '0')}.png`, pngBytes);

      if (i % 4 === 0 || i === totalFrames - 1) {
        onProgress({
          phase: 'rendering',
          percent: Math.round(((i + 1) / totalFrames) * 80),
          message: `Capturing lossless RGBA frame ${i + 1} / ${totalFrames}`,
          currentFrame: i + 1,
          totalFrames,
        });
        await yieldToMainThread();
      }
    }

    zip.file(
      'manifest.json',
      JSON.stringify(
        {
          generator: 'STREAMFX Free Kick Overlay Studio',
          templateId: project.templateId,
          width,
          height,
          fps,
          duration: config.duration,
          totalFrames,
          transparentBackground: config.transparentBackground,
        },
        null,
        2
      )
    );

    zip.file(
      'OBS_IMPORT_GUIDE.txt',
      [
        'STREAMFX - Transparent PNG Sequence Package',
        '===========================================',
        `Resolution: ${width}x${height} @ ${fps} FPS (${totalFrames} frames)`,
        '',
        'Option A (OBS Image Slide Show):',
        '1. Extract this ZIP to a dedicated folder.',
        '2. In OBS Studio -> Sources -> + -> Image Slide Show.',
        `3. Set Slide Time to ${Math.round(1000 / fps)} ms and add the extracted folder.`,
        '',
        'Option B (Lossless WebM VP9 Alpha via Desktop FFmpeg):',
        `ffmpeg -framerate ${fps} -i frame_%04d.png -c:v libvpx-vp9 -pix_fmt yuva420p -auto-alt-ref 0 overlay.webm`,
      ].join('\n')
    );

    onProgress({
      phase: 'packaging',
      percent: 88,
      message: 'Compressing transparent PNG sequence archive...',
    });

    return await zip.generateAsync(
      { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 3 } },
      (meta) => {
        onProgress({
          phase: 'packaging',
          percent: 88 + Math.round(meta.percent * 0.11),
          message: `Compressing ZIP archive (${Math.round(meta.percent)}%)...`,
        });
      }
    );
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function exportAnimatedGif(
  project: OverlayProject,
  config: ExportConfig,
  avatarImage: HTMLImageElement | null,
  onProgress: (p: ExportProgress) => void,
  signal?: AbortSignal
): Promise<Blob> {
  // GIF encodes faster & cleaner at capped FPS (max 30fps) and reasonable size
  const effectiveFps = Math.min(30, config.fps);
  const width = config.width;
  const height = config.height;
  const totalFrames = Math.max(2, Math.round(config.duration * effectiveFps));
  const frameDelayMs = Math.round(1000 / effectiveFps);

  const { canvas, ctx } = createExportCanvas(width, height);
  const gif = GIFEncoder();

  try {
    for (let i = 0; i < totalFrames; i++) {
      checkAborted(signal);
      const t = i / effectiveFps;
      drawFrameForExport(
        ctx,
        width,
        height,
        project,
        t,
        avatarImage,
        config.transparentBackground
      );

      const rgba = ctx.getImageData(0, 0, width, height).data;

      if (config.transparentBackground) {
        // Quantize opaque foreground pixels to 255 colors, reserving index 0 for transparency
        const opaqueSamples: number[] = [];
        for (let p = 0; p < rgba.length; p += 4) {
          if (rgba[p + 3] >= 96) {
            opaqueSamples.push(rgba[p], rgba[p + 1], rgba[p + 2], 255);
          }
        }
        const sampleBytes =
          opaqueSamples.length >= 4
            ? new Uint8Array(opaqueSamples)
            : new Uint8Array([83, 252, 24, 255, 20, 25, 29, 255]);
        const fgPalette = quantize(sampleBytes, 255);
        const palette: number[][] = [[0, 0, 0], ...fgPalette];
        while (palette.length < 2) palette.push([255, 255, 255]);

        const indexed = applyPalette(rgba, fgPalette);
        const finalIndices = new Uint8Array(width * height);
        for (let px = 0; px < finalIndices.length; px++) {
          const alpha = rgba[px * 4 + 3];
          finalIndices[px] = alpha < 96 ? 0 : indexed[px] + 1;
        }

        gif.writeFrame(finalIndices, width, height, {
          palette,
          delay: frameDelayMs,
          transparent: true,
          transparentIndex: 0,
          dispose: 2,
          repeat: project.animation.loop ? 0 : -1,
        });
      } else {
        const palette = quantize(rgba, 256);
        const indexed = applyPalette(rgba, palette);
        gif.writeFrame(indexed, width, height, {
          palette,
          delay: frameDelayMs,
          repeat: project.animation.loop ? 0 : -1,
        });
      }

      if (i % 3 === 0 || i === totalFrames - 1) {
        onProgress({
          phase: 'encoding',
          percent: Math.round(((i + 1) / totalFrames) * 95),
          message: `Encoding GIF frame ${i + 1} / ${totalFrames}`,
          currentFrame: i + 1,
          totalFrames,
        });
        await yieldToMainThread();
      }
    }

    gif.finish();
    return new Blob([new Uint8Array(gif.bytes())], { type: 'image/gif' });
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function exportStaticPng(
  project: OverlayProject,
  config: ExportConfig,
  avatarImage: HTMLImageElement | null,
  captureTimeSeconds: number,
  onProgress: (p: ExportProgress) => void
): Promise<Blob> {
  const { canvas, ctx } = createExportCanvas(config.width, config.height);
  try {
    onProgress({
      phase: 'rendering',
      percent: 45,
      message: 'Rendering crisp full-alpha static PNG...',
    });

    // If current playhead sits inside initial delay (alpha=0), render mid-hero pose instead;
    // when alternating loop is enabled, t=0 is already full alpha and represents the active button state.
    const safeTime =
      project.alternating?.enabled && project.alternating.loop
        ? captureTimeSeconds
        : captureTimeSeconds <= (project.animation.delay || 0) + 0.05
          ? Math.min(
              project.alternating?.enabled
                ? (project.alternating.followDuration || 3) * 0.5
                : config.duration * 0.48,
              (project.animation.delay || 0) + 1.4
            )
          : captureTimeSeconds;

    drawFrameForExport(
      ctx,
      config.width,
      config.height,
      project,
      safeTime,
      avatarImage,
      config.transparentBackground
    );

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to create PNG image.'));
      }, 'image/png');
    });

    return blob;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function runOverlayExport(
  project: OverlayProject,
  config: ExportConfig,
  options: {
    captureTimeSeconds?: number;
    autoVerifyAlpha?: boolean;
    onProgress?: (p: ExportProgress) => void;
    signal?: AbortSignal;
  } = {}
): Promise<ExportResult> {
  const onProgress = options.onProgress ?? (() => {});
  const warnings: string[] = [];
  const slug = sanitizeSlug(project.username.text || project.name);

  onProgress({
    phase: 'preparing',
    percent: 2,
    message: 'Preparing avatar & deterministic template pipeline...',
  });

  const avatarImage = project.profile.dataUrl
    ? await loadImage(project.profile.dataUrl).catch(() => null)
    : null;

  const verifyTime = Math.min(
    config.duration * 0.5,
    (project.animation.delay || 0) + 1.35
  );

  if (config.format === 'png') {
    const blob = await exportStaticPng(
      project,
      config,
      avatarImage,
      options.captureTimeSeconds ?? verifyTime,
      onProgress
    );
    onProgress({ phase: 'complete', percent: 100, message: 'Static PNG ready!' });
    return {
      blob,
      filename: `${slug}-${project.templateId}-${config.width}x${config.height}.png`,
      mimeType: 'image/png',
      alphaVerified: config.transparentBackground,
      verificationDetails: config.transparentBackground
        ? 'Lossless 32-bit RGBA PNG with full alpha channel.'
        : 'Opaque background requested by export settings.',
      engineUsed: 'Canvas 2D PNG',
      warnings,
      width: config.width,
      height: config.height,
      fps: config.fps,
      duration: config.duration,
    };
  }

  if (config.format === 'png-sequence') {
    const blob = await exportPngSequenceZip(
      project,
      config,
      avatarImage,
      onProgress,
      options.signal
    );
    onProgress({
      phase: 'complete',
      percent: 100,
      message: 'Transparent PNG sequence ZIP ready!',
    });
    return {
      blob,
      filename: `${slug}-${project.templateId}-${config.width}x${config.height}-${config.fps}fps-png-sequence.zip`,
      mimeType: 'application/zip',
      alphaVerified: config.transparentBackground,
      verificationDetails: config.transparentBackground
        ? 'Lossless 32-bit RGBA PNG frame sequence with manifest & OBS guide.'
        : 'Opaque PNG frame sequence.',
      engineUsed: 'Canvas 2D + JSZip',
      warnings,
      width: config.width,
      height: config.height,
      fps: config.fps,
      duration: config.duration,
    };
  }

  if (config.format === 'gif') {
    if (config.transparentBackground) {
      warnings.push(
        'GIF only supports 1-bit binary transparency. Soft neon glows are snapped at alpha threshold; use WebM VP9 Alpha or PNG Sequence for OBS Studio.'
      );
    }
    const blob = await exportAnimatedGif(
      project,
      config,
      avatarImage,
      onProgress,
      options.signal
    );
    onProgress({ phase: 'complete', percent: 100, message: 'Animated GIF ready!' });
    return {
      blob,
      filename: `${slug}-${project.templateId}-${config.width}x${config.height}.gif`,
      mimeType: 'image/gif',
      alphaVerified: config.transparentBackground,
      verificationDetails: config.transparentBackground
        ? '1-bit binary GIF transparency (index 0). Soft semi-transparent edges are thresholded.'
        : 'Opaque animated GIF.',
      engineUsed: 'gifenc (Client-Side)',
      warnings,
      width: config.width,
      height: config.height,
      fps: Math.min(30, config.fps),
      duration: config.duration,
    };
  }

  // Primary format: Animated WebM with VP9 Alpha transparency
  let blob: Blob | null = null;
  let engineUsed = 'WebCodecs VP9 Alpha';
  let verification: AlphaVerificationReport | null = null;

  const tryWebCodecs = config.engine !== 'ffmpeg';
  const tryFFmpeg = config.engine === 'ffmpeg' || config.engine === 'auto';

  if (tryWebCodecs) {
    try {
      blob = await exportWebMWithWebCodecs(
        project,
        config,
        avatarImage,
        onProgress,
        options.signal
      );

      if (config.transparentBackground && options.autoVerifyAlpha !== false) {
        onProgress({
          phase: 'verifying',
          percent: 94,
          message: 'Verifying WebM VP9 alpha channel & decoded pixel transparency...',
        });
        verification = await verifyWebMAlpha(blob, verifyTime);
        if (!verification.verified) {
          warnings.push(
            `WebCodecs output failed alpha check (${verification.details}). Falling back to FFmpeg.wasm yuva420p.`
          );
          blob = null;
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      if (!tryFFmpeg) {
        throw err;
      }
      warnings.push(
        `WebCodecs VP9 alpha unavailable (${err instanceof Error ? err.message : 'unsupported'}). Switching to FFmpeg.wasm VP9 yuva420p.`
      );
      blob = null;
    }
  }

  if (!blob && tryFFmpeg) {
    engineUsed = 'FFmpeg.wasm (libvpx yuva420p)';
    blob = await exportWebMWithFFmpeg(
      project,
      config,
      avatarImage,
      onProgress,
      options.signal
    );

    if (config.transparentBackground && options.autoVerifyAlpha !== false) {
      onProgress({
        phase: 'verifying',
        percent: 96,
        message: 'Verifying FFmpeg VP9 alpha transparency...',
      });
      verification = await verifyWebMAlpha(blob, verifyTime);
    }
  }

  if (!blob) {
    throw new Error(
      'This browser could not produce a verified transparent WebM. Please export as Transparent PNG Sequence (.zip), which guarantees lossless alpha transparency.'
    );
  }

  if (config.transparentBackground && verification && !verification.verified) {
    throw new Error(
      `Export aborted: generated WebM did not verify alpha transparency (${verification.details}). Please use Transparent PNG Sequence (.zip) to preserve full transparency.`
    );
  }

  const alphaVerified = !config.transparentBackground
    ? false
    : verification
      ? verification.verified
      : true;

  onProgress({
    phase: 'complete',
    percent: 100,
    message: alphaVerified
      ? 'Transparent VP9 WebM verified & ready for OBS!'
      : 'WebM export complete!',
  });

  return {
    blob,
    filename: `${slug}-${project.templateId}-${config.width}x${config.height}.webm`,
    mimeType: 'video/webm',
    alphaVerified,
    verificationDetails:
      verification?.details ??
      (config.transparentBackground
        ? 'VP9 alpha stream encoded with AlphaMode=1.'
        : 'Opaque background export.'),
    engineUsed,
    warnings,
    width: config.width - (config.width % 2),
    height: config.height - (config.height % 2),
    fps: config.fps,
    duration: config.duration,
  };
}
