import {
  AudioBufferSource,
  BufferTarget,
  canEncodeAudio,
  canEncodeVideo,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  QUALITY_MEDIUM,
  QUALITY_VERY_HIGH,
  VideoSample,
  VideoSampleSource,
  WebMOutputFormat,
} from 'mediabunny';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import JSZip from 'jszip';
import type {
  IntroExportConfig,
  IntroProject,
} from '../../types/intro';
import { loadImage } from '../../utils/imageUtils';
import { getMediaBlob } from '../../utils/introMediaDb';
import { verifyWebMAlpha } from '../exportEngine';
import {
  audioBufferToWavBytes,
  mixIntroAudioToBuffer,
} from './introAudioEngine';
import { renderIntroFrame, type IntroRenderAssets } from './introRenderer';

export interface IntroExportProgress {
  phase: 'preparing' | 'rendering' | 'encoding' | 'verifying' | 'packaging' | 'complete';
  percent: number;
  message: string;
  currentFrame?: number;
  totalFrames?: number;
}

export interface IntroExportResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  alphaVerified: boolean;
  hasAudio: boolean;
  verificationDetails: string;
  engineUsed: string;
  warnings: string[];
  width: number;
  height: number;
  fps: number;
  duration: number;
}

let cachedIntroFfmpeg: FFmpeg | null = null;

function sanitizeSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'streamora-intro'
  );
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function checkAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Export was cancelled by user.', 'AbortError');
  }
}

async function getLoadedFfmpeg(
  onProgress: (p: IntroExportProgress) => void
): Promise<FFmpeg> {
  if (cachedIntroFfmpeg && cachedIntroFfmpeg.loaded) {
    return cachedIntroFfmpeg;
  }
  const ffmpeg = new FFmpeg();
  onProgress({
    phase: 'preparing',
    percent: 5,
    message: 'Loading local FFmpeg.wasm encoder...',
  });
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  await ffmpeg.load({
    coreURL: `${origin}/ffmpeg/ffmpeg-core.js`,
    wasmURL: `${origin}/ffmpeg/ffmpeg-core.wasm`,
  });
  cachedIntroFfmpeg = ffmpeg;
  return ffmpeg;
}

async function loadRenderAssets(
  project: IntroProject
): Promise<{ assets: IntroRenderAssets; cleanup: () => void }> {
  const urlsToRevoke: string[] = [];

  const loadOptImg = async (
    dataUrl: string | null,
    mediaId: string | null
  ): Promise<HTMLImageElement | null> => {
    if (dataUrl) {
      try {
        return await loadImage(dataUrl);
      } catch {
        // fallback to IndexedDB
      }
    }
    if (mediaId) {
      const rec = await getMediaBlob(mediaId);
      if (rec) {
        const url = URL.createObjectURL(rec.blob);
        urlsToRevoke.push(url);
        return await loadImage(url);
      }
    }
    return null;
  };

  const [logoImage, profileImage, bgImage] = await Promise.all([
    loadOptImg(project.logo.dataUrl, project.logo.mediaId),
    loadOptImg(project.branding.profileDataUrl, project.branding.profileMediaId),
    loadOptImg(project.background.imageDataUrl, project.background.imageMediaId),
  ]);

  let bgVideo: HTMLVideoElement | null = null;
  if (project.background.mode === 'video' && project.background.videoMediaId) {
    const rec = await getMediaBlob(project.background.videoMediaId);
    if (rec) {
      const url = URL.createObjectURL(rec.blob);
      urlsToRevoke.push(url);
      bgVideo = document.createElement('video');
      bgVideo.src = url;
      bgVideo.muted = true;
      bgVideo.playsInline = true;
      bgVideo.preload = 'auto';
      await new Promise<void>((resolve) => {
        if (!bgVideo) return resolve();
        const done = () => resolve();
        bgVideo.onloadeddata = done;
        bgVideo.onerror = done;
        setTimeout(done, 2500);
      });
    }
  }

  return {
    assets: { logoImage, profileImage, bgImage, bgVideo },
    cleanup: () => {
      for (const u of urlsToRevoke) {
        URL.revokeObjectURL(u);
      }
      if (bgVideo) {
        bgVideo.src = '';
      }
    },
  };
}

async function seekVideoTo(
  video: HTMLVideoElement | null,
  timeSeconds: number
): Promise<void> {
  if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return;
  const target = timeSeconds % video.duration;
  if (Math.abs(video.currentTime - target) < 0.01) return;
  await new Promise<void>((resolve) => {
    const onSeeked = () => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    };
    video.addEventListener('seeked', onSeeked);
    video.currentTime = target;
    setTimeout(() => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    }, 200);
  });
}

function createCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', {
    alpha: true,
    willReadFrequently: true,
  });
  if (!ctx) throw new Error('Could not initialize 2D canvas for export.');
  return { canvas, ctx };
}

async function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('PNG frame encoding failed.'))),
      'image/png'
    );
  });
  return new Uint8Array(await blob.arrayBuffer());
}

function getMediabunnyQuality(q: IntroExportConfig['quality']) {
  if (q === 'ultra') return QUALITY_VERY_HIGH;
  if (q === 'standard') return QUALITY_MEDIUM;
  return QUALITY_HIGH;
}

async function exportWithMediabunny(
  project: IntroProject,
  config: IntroExportConfig,
  assets: IntroRenderAssets,
  audioBuffer: AudioBuffer | null,
  onProgress: (p: IntroExportProgress) => void,
  signal?: AbortSignal
): Promise<{ blob: Blob; hasAudio: boolean; engineUsed: string }> {
  const isMp4 = config.format === 'mp4';
  const keepAlpha = config.format === 'webm-alpha';
  const width = Math.max(64, config.width - (config.width % 2));
  const height = Math.max(64, config.height - (config.height % 2));
  const fps = config.fps;
  const duration = Math.max(1, config.duration);
  const totalFrames = Math.max(2, Math.round(duration * fps));
  const frameDuration = 1 / fps;
  const qualityObj = getMediabunnyQuality(config.quality);

  const videoCodec = isMp4 ? 'avc' : 'vp9';
  const audioCodec = isMp4 ? 'aac' : 'opus';

  const canVideo = await canEncodeVideo(videoCodec, {
    width,
    height,
    quality: qualityObj,
    alpha: keepAlpha ? 'keep' : 'discard',
  });
  if (!canVideo) {
    throw new Error(`WebCodecs ${videoCodec.toUpperCase()} encoder is unavailable.`);
  }

  let canAudio = false;
  if (audioBuffer) {
    try {
      canAudio = await canEncodeAudio(audioCodec, {
        numberOfChannels: 2,
        sampleRate: audioBuffer.sampleRate,
      });
    } catch {
      canAudio = false;
    }
  }

  const target = new BufferTarget();
  const output = new Output({
    format: isMp4 ? new Mp4OutputFormat() : new WebMOutputFormat(),
    target,
  });

  const videoSource = new VideoSampleSource({
    codec: videoCodec,
    bitrate: config.bitrateKbps * 1000,
    alpha: keepAlpha ? 'keep' : 'discard',
    keyFrameInterval: 1,
    latencyMode: 'quality',
  });
  output.addVideoTrack(videoSource, { frameRate: fps });

  let audioSource: AudioBufferSource | null = null;
  if (audioBuffer && canAudio) {
    audioSource = new AudioBufferSource({
      codec: audioCodec,
      bitrate: 192_000,
    });
    output.addAudioTrack(audioSource);
  }

  const { canvas, ctx } = createCanvas(width, height);

  try {
    await output.start();

    for (let i = 0; i < totalFrames; i++) {
      checkAborted(signal);
      const t = i * frameDuration;
      if (assets.bgVideo && project.background.mode === 'video') {
        await seekVideoTo(assets.bgVideo, t);
      }

      renderIntroFrame(ctx, width, height, project, t, assets);

      if (!keepAlpha && project.background.mode === 'transparent') {
        // Composite solid dark backdrop when exporting non-alpha MP4/WebM
        ctx.save();
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#090B0D';
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      const imageData = ctx.getImageData(0, 0, width, height);
      const frame = new VideoFrame(imageData.data, {
        format: 'RGBA',
        codedWidth: width,
        codedHeight: height,
        timestamp: Math.round(t * 1_000_000),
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
          percent: 10 + Math.round(((i + 1) / totalFrames) * 78),
          message: `Encoding ${isMp4 ? 'H.264 MP4' : keepAlpha ? 'VP9 Alpha WebM' : 'VP9 WebM'} frame ${i + 1} / ${totalFrames}`,
          currentFrame: i + 1,
          totalFrames,
        });
        await yieldToMainThread();
      }
    }

    if (audioSource && audioBuffer) {
      onProgress({
        phase: 'encoding',
        percent: 90,
        message: 'Muxing mixed audio track...',
      });
      await audioSource.add(audioBuffer);
    }

    onProgress({
      phase: 'packaging',
      percent: 94,
      message: `Finalizing ${isMp4 ? 'MP4' : 'WebM'} container...`,
    });
    await output.finalize();

    if (!target.buffer) {
      throw new Error('Muxer produced an empty buffer.');
    }

    return {
      blob: new Blob([target.buffer], {
        type: isMp4 ? 'video/mp4' : 'video/webm',
      }),
      hasAudio: Boolean(audioSource && audioBuffer),
      engineUsed: `WebCodecs (${videoCodec.toUpperCase()}${audioSource ? ` + ${audioCodec.toUpperCase()}` : ''})`,
    };
  } catch (err) {
    try {
      await output.cancel();
    } catch {
      // ignore
    }
    throw err;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function exportWithFfmpeg(
  project: IntroProject,
  config: IntroExportConfig,
  assets: IntroRenderAssets,
  audioBuffer: AudioBuffer | null,
  onProgress: (p: IntroExportProgress) => void,
  signal?: AbortSignal
): Promise<{ blob: Blob; hasAudio: boolean; engineUsed: string; actualFormat: 'mp4' | 'webm' }> {
  const isMp4 = config.format === 'mp4';
  const keepAlpha = config.format === 'webm-alpha';
  const width = Math.max(64, config.width - (config.width % 2));
  const height = Math.max(64, config.height - (config.height % 2));
  const fps = config.fps;
  const duration = Math.max(1, config.duration);
  const totalFrames = Math.max(2, Math.round(duration * fps));
  const ffmpeg = await getLoadedFfmpeg(onProgress);
  const { canvas, ctx } = createCanvas(width, height);
  const writtenFiles: string[] = [];

  const progressHandler = ({ progress }: { progress: number }) => {
    const pct = 52 + Math.round(Math.max(0, Math.min(1, progress)) * 40);
    onProgress({
      phase: 'encoding',
      percent: pct,
      message: `FFmpeg.wasm encoding ${isMp4 ? 'MP4' : 'WebM'} stream...`,
    });
  };
  ffmpeg.on('progress', progressHandler);

  try {
    for (let i = 0; i < totalFrames; i++) {
      checkAborted(signal);
      const t = i / fps;
      if (assets.bgVideo && project.background.mode === 'video') {
        await seekVideoTo(assets.bgVideo, t);
      }
      renderIntroFrame(ctx, width, height, project, t, assets);

      if (!keepAlpha && project.background.mode === 'transparent') {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#090B0D';
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      const pngBytes = await canvasToPngBytes(canvas);
      const name = `intro_f_${String(i).padStart(4, '0')}.png`;
      await ffmpeg.writeFile(name, pngBytes);
      writtenFiles.push(name);

      if (i % 4 === 0 || i === totalFrames - 1) {
        onProgress({
          phase: 'rendering',
          percent: 8 + Math.round(((i + 1) / totalFrames) * 42),
          message: `Rendering frame ${i + 1} / ${totalFrames}`,
          currentFrame: i + 1,
          totalFrames,
        });
        await yieldToMainThread();
      }
    }

    let hasAudio = false;
    if (audioBuffer) {
      const wavBytes = audioBufferToWavBytes(audioBuffer);
      await ffmpeg.writeFile('intro_audio.wav', wavBytes);
      writtenFiles.push('intro_audio.wav');
      hasAudio = true;
    }

    const bitrate = `${config.bitrateKbps}k`;
    let outName = isMp4 ? 'intro_out.mp4' : 'intro_out.webm';
    let actualFormat: 'mp4' | 'webm' = isMp4 ? 'mp4' : 'webm';
    let engineUsed = 'FFmpeg.wasm';

    if (isMp4) {
      const args = [
        '-framerate',
        String(fps),
        '-i',
        'intro_f_%04d.png',
        ...(hasAudio ? ['-i', 'intro_audio.wav'] : []),
        '-c:v',
        'mpeg4',
        '-q:v',
        config.quality === 'ultra' ? '2' : config.quality === 'high' ? '4' : '7',
        '-pix_fmt',
        'yuv420p',
        ...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k', '-shortest'] : []),
        '-y',
        outName,
      ];
      const code = await ffmpeg.exec(args);
      if (code !== 0) {
        throw new Error(`FFmpeg MP4 encoding failed with exit code ${code}.`);
      }
      engineUsed = 'FFmpeg.wasm (MPEG-4 MP4)';
    } else {
      const args = [
        '-framerate',
        String(fps),
        '-i',
        'intro_f_%04d.png',
        ...(hasAudio ? ['-i', 'intro_audio.wav'] : []),
        '-c:v',
        'libvpx',
        '-pix_fmt',
        keepAlpha ? 'yuva420p' : 'yuv420p',
        '-auto-alt-ref',
        '0',
        '-b:v',
        bitrate,
        '-deadline',
        'realtime',
        '-cpu-used',
        '6',
        ...(keepAlpha ? ['-metadata:s:v:0', 'alpha_mode=1'] : []),
        ...(hasAudio ? ['-c:a', 'libvorbis', '-b:a', '160k', '-shortest'] : []),
        '-y',
        outName,
      ];
      const code = await ffmpeg.exec(args);
      if (code !== 0) {
        throw new Error(`FFmpeg WebM encoding failed with exit code ${code}.`);
      }
      engineUsed = keepAlpha
        ? 'FFmpeg.wasm (VP8 yuva420p Alpha)'
        : 'FFmpeg.wasm (VP8 WebM)';
    }

    writtenFiles.push(outName);
    const outData = await ffmpeg.readFile(outName);
    const bytes =
      outData instanceof Uint8Array
        ? new Uint8Array(outData)
        : new TextEncoder().encode(outData);

    return {
      blob: new Blob([bytes], {
        type: actualFormat === 'mp4' ? 'video/mp4' : 'video/webm',
      }),
      hasAudio,
      engineUsed,
      actualFormat,
    };
  } finally {
    ffmpeg.off('progress', progressHandler);
    canvas.width = 0;
    canvas.height = 0;
    for (const f of writtenFiles) {
      try {
        await ffmpeg.deleteFile(f);
      } catch {
        // ignore
      }
    }
  }
}

async function exportPngSequenceZip(
  project: IntroProject,
  config: IntroExportConfig,
  assets: IntroRenderAssets,
  audioBuffer: AudioBuffer | null,
  onProgress: (p: IntroExportProgress) => void,
  signal?: AbortSignal
): Promise<{ blob: Blob; hasAudio: boolean }> {
  const width = config.width;
  const height = config.height;
  const fps = config.fps;
  const duration = Math.max(1, config.duration);
  const totalFrames = Math.max(2, Math.round(duration * fps));
  const { canvas, ctx } = createCanvas(width, height);
  const zip = new JSZip();

  try {
    for (let i = 0; i < totalFrames; i++) {
      checkAborted(signal);
      const t = i / fps;
      if (assets.bgVideo && project.background.mode === 'video') {
        await seekVideoTo(assets.bgVideo, t);
      }
      renderIntroFrame(ctx, width, height, project, t, assets);

      const pngBytes = await canvasToPngBytes(canvas);
      zip.file(`frame_${String(i).padStart(4, '0')}.png`, pngBytes);

      if (i % 4 === 0 || i === totalFrames - 1) {
        onProgress({
          phase: 'rendering',
          percent: 5 + Math.round(((i + 1) / totalFrames) * 80),
          message: `Capturing PNG frame ${i + 1} / ${totalFrames}`,
          currentFrame: i + 1,
          totalFrames,
        });
        await yieldToMainThread();
      }
    }

    let hasAudio = false;
    if (audioBuffer) {
      zip.file('audio_mix.wav', audioBufferToWavBytes(audioBuffer));
      hasAudio = true;
    }

    zip.file(
      'manifest.json',
      JSON.stringify(
        {
          generator: 'Streamora Intro Video Creator',
          templateId: project.templateId,
          width,
          height,
          fps,
          duration,
          totalFrames,
          transparentBackground: project.background.mode === 'transparent',
          hasAudio,
        },
        null,
        2
      )
    );

    onProgress({
      phase: 'packaging',
      percent: 90,
      message: 'Compressing PNG sequence archive...',
    });

    const blob = await zip.generateAsync({ type: 'blob' });
    return { blob, hasAudio };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function runIntroExport(
  project: IntroProject,
  config: IntroExportConfig,
  onProgress: (p: IntroExportProgress) => void,
  signal?: AbortSignal
): Promise<IntroExportResult> {
  const warnings: string[] = [];
  const slug = sanitizeSlug(project.name);
  const width = config.width;
  const height = config.height;
  const fps = config.fps;
  const duration = Math.max(1, config.duration);

  if (config.format === 'mp4' && project.background.mode === 'transparent') {
    warnings.push(
      'Standard MP4 (H.264) does not support an alpha channel. Transparent areas were composited onto #090B0D. Use Transparent WebM or PNG Sequence for alpha.'
    );
  }

  if (config.format === 'webm-alpha' && project.background.mode !== 'transparent') {
    warnings.push(
      'Background mode is currently non-transparent. Switch Background to "Transparent" for alpha-channel exports.'
    );
  }

  onProgress({
    phase: 'preparing',
    percent: 2,
    message: 'Loading branding assets & mixing audio...',
  });

  const { assets, cleanup } = await loadRenderAssets(project);

  try {
    let audioBuffer: AudioBuffer | null = null;
    if (config.includeAudio) {
      try {
        audioBuffer = await mixIntroAudioToBuffer(project, duration, 48000);
      } catch {
        warnings.push('Audio mixing skipped due to unsupported audio buffer.');
      }
    }

    if (config.format === 'png-sequence') {
      const { blob, hasAudio } = await exportPngSequenceZip(
        project,
        config,
        assets,
        audioBuffer,
        onProgress,
        signal
      );
      onProgress({
        phase: 'complete',
        percent: 100,
        message: 'PNG Sequence ZIP ready for download.',
      });
      return {
        blob,
        filename: `${slug}-${width}x${height}-${fps}fps-png-seq.zip`,
        mimeType: 'application/zip',
        alphaVerified: project.background.mode === 'transparent',
        hasAudio,
        verificationDetails: 'Lossless 32-bit RGBA PNG frames packaged in ZIP.',
        engineUsed: 'Canvas2D + JSZip',
        warnings,
        width,
        height,
        fps,
        duration,
      };
    }

    // Try WebCodecs/Mediabunny first, then fallback to FFmpeg.wasm
    let resultBlob: Blob;
    let hasAudio = false;
    let engineUsed = '';
    const ext = config.format === 'mp4' ? 'mp4' : 'webm';

    try {
      const res = await exportWithMediabunny(
        project,
        config,
        assets,
        audioBuffer,
        onProgress,
        signal
      );
      resultBlob = res.blob;
      hasAudio = res.hasAudio;
      engineUsed = res.engineUsed;
    } catch (mbErr) {
      if ((mbErr as Error)?.name === 'AbortError') throw mbErr;
      warnings.push(
        `Hardware WebCodecs encoder unavailable (${(mbErr as Error)?.message || 'fallback'}); using local FFmpeg.wasm.`
      );
      const ffRes = await exportWithFfmpeg(
        project,
        config,
        assets,
        audioBuffer,
        onProgress,
        signal
      );
      resultBlob = ffRes.blob;
      hasAudio = ffRes.hasAudio;
      engineUsed = ffRes.engineUsed;
    }

    let alphaVerified = false;
    let verificationDetails = 'Opaque video stream.';
    if (config.format === 'webm-alpha') {
      onProgress({
        phase: 'verifying',
        percent: 97,
        message: 'Verifying WebM alpha channel...',
      });
      const report = await verifyWebMAlpha(
        resultBlob,
        Math.min(0.8, duration * 0.25)
      );
      alphaVerified = report.verified;
      verificationDetails = report.details;
      if (!report.verified && project.background.mode === 'transparent') {
        warnings.push(`Alpha verification note: ${report.details}`);
      }
    }

    onProgress({
      phase: 'complete',
      percent: 100,
      message: 'Intro video export complete!',
    });

    return {
      blob: resultBlob,
      filename: `${slug}-${width}x${height}-${fps}fps.${ext}`,
      mimeType: ext === 'mp4' ? 'video/mp4' : 'video/webm',
      alphaVerified,
      hasAudio,
      verificationDetails,
      engineUsed,
      warnings,
      width,
      height,
      fps,
      duration,
    };
  } finally {
    cleanup();
  }
}
