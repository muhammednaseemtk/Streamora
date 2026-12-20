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
import type { AiIntroProject, AiSceneAudioSfx } from '../../types/aiIntro';
import type { BuiltinSfxPreset, IntroExportConfig } from '../../types/intro';
import { loadImage } from '../../utils/imageUtils';
import { getMediaBlob } from '../../utils/introMediaDb';
import { verifyWebMAlpha } from '../exportEngine';
import {
  audioBufferToWavBytes,
  createBuiltinSfxBuffer,
  createCinematicElectronicMusicBuffer,
} from './introAudioEngine';
import type {
  IntroExportProgress,
  IntroExportResult,
} from './introExportEngine';
import {
  computeSceneTimeline,
  renderAiIntroFrame,
  type AiSceneRenderAssets,
} from './aiSceneRenderer';

let cachedAiFfmpeg: FFmpeg | null = null;

function mapSfxToPreset(sfx: AiSceneAudioSfx): BuiltinSfxPreset | null {
  switch (sfx) {
    case 'bass-impact':
    case 'explosion':
      return 'impact';
    case 'electric-zap':
      return 'glitch-zap';
    case 'whoosh':
      return 'whoosh';
    case 'neon-hum':
      return 'neon-hum';
    case 'energy-rise':
      return 'energy-rise';
    case 'none':
    default:
      return null;
  }
}

export async function mixAiIntroAudioToBuffer(
  project: AiIntroProject,
  durationSeconds: number,
  sampleRate = 48000
): Promise<AudioBuffer | null> {
  if (project.audio.masterMuted) return null;

  const { slots } = computeSceneTimeline(project.scenes);
  const hasMusic = project.audio.musicVolume > 0;
  const hasSceneSfx = slots.some((s) => s.scene.audioSfx !== 'none');

  if (!hasMusic && !hasSceneSfx) return null;

  const totalSamples = Math.max(1, Math.ceil(durationSeconds * sampleRate));
  const offline = new OfflineAudioContext(2, totalSamples, sampleRate);
  let hasSource = false;

  if (hasMusic) {
    try {
      let buf: AudioBuffer | null = null;
      if (project.audio.musicMediaId) {
        const rec = await getMediaBlob(project.audio.musicMediaId);
        if (rec) {
          const arr = await rec.blob.arrayBuffer();
          buf = await offline.decodeAudioData(arr.slice(0));
        }
      } else {
        buf = createCinematicElectronicMusicBuffer(offline, durationSeconds);
      }

      if (buf) {
        hasSource = true;
        const src = offline.createBufferSource();
        src.buffer = buf;
        src.loop = buf.duration < durationSeconds;

        const gain = offline.createGain();
        const vol = Math.max(0, Math.min(1, project.audio.musicVolume));
        const fadeIn = Math.max(0.01, project.audio.fadeIn);
        const fadeOut = Math.max(0.01, project.audio.fadeOut);

        gain.gain.setValueAtTime(0.0001, 0);
        gain.gain.linearRampToValueAtTime(vol, Math.min(durationSeconds, fadeIn));
        gain.gain.setValueAtTime(
          vol,
          Math.max(fadeIn, durationSeconds - fadeOut)
        );
        gain.gain.linearRampToValueAtTime(0.0001, durationSeconds);

        src.connect(gain);
        gain.connect(offline.destination);
        src.start(0, 0, durationSeconds);
      }
    } catch {
      // ignore invalid audio
    }
  }

  for (const slot of slots) {
    const preset = mapSfxToPreset(slot.scene.audioSfx);
    if (!preset) continue;
    if (slot.startTime >= durationSeconds) continue;
    hasSource = true;

    const sfxDur = Math.min(1.4, slot.scene.duration);
    const buf = createBuiltinSfxBuffer(offline, preset, sfxDur);
    const src = offline.createBufferSource();
    src.buffer = buf;
    const gain = offline.createGain();
    gain.gain.value = Math.max(0, Math.min(1, project.audio.sfxVolume));
    src.connect(gain);
    gain.connect(offline.destination);
    src.start(slot.startTime);
  }

  if (!hasSource) return null;
  return offline.startRendering();
}

async function loadAiRenderAssets(
  project: AiIntroProject
): Promise<{ assets: AiSceneRenderAssets; cleanup: () => void }> {
  const urls: string[] = [];
  const loadOpt = async (
    dataUrl: string | null,
    mediaId: string | null
  ): Promise<HTMLImageElement | null> => {
    if (dataUrl) {
      try {
        return await loadImage(dataUrl);
      } catch {
        // fallback
      }
    }
    if (mediaId) {
      const rec = await getMediaBlob(mediaId);
      if (rec) {
        const u = URL.createObjectURL(rec.blob);
        urls.push(u);
        return await loadImage(u);
      }
    }
    return null;
  };

  const [logoImage, profileImage] = await Promise.all([
    loadOpt(project.branding.logoDataUrl, project.branding.logoMediaId),
    loadOpt(project.branding.profileDataUrl, project.branding.profileMediaId),
  ]);

  return {
    assets: { logoImage, profileImage },
    cleanup: () => urls.forEach((u) => URL.revokeObjectURL(u)),
  };
}

function yieldMain(): Promise<void> {
  return new Promise((r) => setTimeout(r, 0));
}

function checkAbort(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException('Export cancelled by user.', 'AbortError');
  }
}

function sanitizeSlug(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'ai-intro'
  );
}

export async function runAiIntroExport(
  project: AiIntroProject,
  config: IntroExportConfig,
  onProgress: (p: IntroExportProgress) => void,
  signal?: AbortSignal
): Promise<IntroExportResult> {
  const warnings: string[] = [];
  const slug = sanitizeSlug(project.name);
  const { totalDuration } = computeSceneTimeline(project.scenes);
  const duration = Math.max(1, config.duration || totalDuration);
  const width = Math.max(64, config.width - (config.width % 2));
  const height = Math.max(64, config.height - (config.height % 2));
  const fps = config.fps;
  const totalFrames = Math.max(2, Math.round(duration * fps));
  const frameDur = 1 / fps;

  const hasAnyTransparentScene = project.scenes.some(
    (s) => s.background === 'transparent'
  );

  if (config.format === 'mp4' && hasAnyTransparentScene) {
    warnings.push(
      'Standard MP4 (H.264) does not support alpha transparency. Transparent scenes were composited onto #090B0D.'
    );
  }

  onProgress({
    phase: 'preparing',
    percent: 2,
    message: 'Loading channel branding & mixing scene audio...',
  });

  const { assets, cleanup } = await loadAiRenderAssets(project);

  try {
    let audioBuffer: AudioBuffer | null = null;
    if (config.includeAudio) {
      try {
        audioBuffer = await mixAiIntroAudioToBuffer(project, duration, 48000);
      } catch {
        warnings.push('Audio mixing skipped.');
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', {
      alpha: true,
      willReadFrequently: true,
    });
    if (!ctx) throw new Error('Canvas 2D unavailable.');

    const drawFrame = (t: number, keepAlpha: boolean) => {
      renderAiIntroFrame(ctx, width, height, project, t, assets);
      if (!keepAlpha) {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#090B0D';
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    };

    try {
      if (config.format === 'png-sequence') {
        const zip = new JSZip();
        for (let i = 0; i < totalFrames; i++) {
          checkAbort(signal);
          drawFrame(i * frameDur, true);
          const blob = await new Promise<Blob>((res, rej) =>
            canvas.toBlob((b) => (b ? res(b) : rej(new Error('PNG error'))), 'image/png')
          );
          zip.file(
            `frame_${String(i).padStart(4, '0')}.png`,
            new Uint8Array(await blob.arrayBuffer())
          );
          if (i % 4 === 0 || i === totalFrames - 1) {
            onProgress({
              phase: 'rendering',
              percent: 5 + Math.round(((i + 1) / totalFrames) * 80),
              message: `Capturing PNG frame ${i + 1} / ${totalFrames}`,
            });
            await yieldMain();
          }
        }
        if (audioBuffer) {
          zip.file('audio_mix.wav', audioBufferToWavBytes(audioBuffer));
        }
        zip.file(
          'manifest.json',
          JSON.stringify(
            {
              generator: 'Streamora AI Intro Generator',
              prompt: project.prompt,
              scenes: project.scenes.length,
              width,
              height,
              fps,
              duration,
            },
            null,
            2
          )
        );
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        onProgress({ phase: 'complete', percent: 100, message: 'Export complete!' });
        return {
          blob: zipBlob,
          filename: `${slug}-${width}x${height}-${fps}fps-png-seq.zip`,
          mimeType: 'application/zip',
          alphaVerified: hasAnyTransparentScene,
          hasAudio: Boolean(audioBuffer),
          verificationDetails: 'Lossless 32-bit RGBA PNG sequence.',
          engineUsed: 'Canvas2D + JSZip',
          warnings,
          width,
          height,
          fps,
          duration,
        };
      }

      const isMp4 = config.format === 'mp4';
      const keepAlpha = config.format === 'webm-alpha';
      const vCodec = isMp4 ? 'avc' : 'vp9';
      const aCodec = isMp4 ? 'aac' : 'opus';
      const qObj =
        config.quality === 'ultra'
          ? QUALITY_VERY_HIGH
          : config.quality === 'standard'
            ? QUALITY_MEDIUM
            : QUALITY_HIGH;

      let resultBlob: Blob;
      let hasAudio = false;
      let engineUsed = '';

      try {
        const canV = await canEncodeVideo(vCodec, {
          width,
          height,
          quality: qObj,
          alpha: keepAlpha ? 'keep' : 'discard',
        });
        if (!canV) throw new Error(`WebCodecs ${vCodec} unavailable`);

        let canA = false;
        if (audioBuffer) {
          try {
            canA = await canEncodeAudio(aCodec, {
              numberOfChannels: 2,
              sampleRate: audioBuffer.sampleRate,
            });
          } catch {
            canA = false;
          }
        }

        const target = new BufferTarget();
        const output = new Output({
          format: isMp4 ? new Mp4OutputFormat() : new WebMOutputFormat(),
          target,
        });
        const vSource = new VideoSampleSource({
          codec: vCodec,
          bitrate: config.bitrateKbps * 1000,
          alpha: keepAlpha ? 'keep' : 'discard',
          keyFrameInterval: 1,
          latencyMode: 'quality',
        });
        output.addVideoTrack(vSource, { frameRate: fps });

        let aSource: AudioBufferSource | null = null;
        if (audioBuffer && canA) {
          aSource = new AudioBufferSource({ codec: aCodec, bitrate: 192_000 });
          output.addAudioTrack(aSource);
        }

        await output.start();
        for (let i = 0; i < totalFrames; i++) {
          checkAbort(signal);
          const t = i * frameDur;
          drawFrame(t, keepAlpha);
          const imgData = ctx.getImageData(0, 0, width, height);
          const frame = new VideoFrame(imgData.data, {
            format: 'RGBA',
            codedWidth: width,
            codedHeight: height,
            timestamp: Math.round(t * 1_000_000),
            duration: Math.round(frameDur * 1_000_000),
          });
          const sample = new VideoSample(frame);
          try {
            await vSource.add(sample);
          } finally {
            sample.close();
            frame.close();
          }
          if (i % 4 === 0 || i === totalFrames - 1) {
            onProgress({
              phase: 'encoding',
              percent: 8 + Math.round(((i + 1) / totalFrames) * 80),
              message: `Encoding ${isMp4 ? 'MP4' : 'WebM'} frame ${i + 1} / ${totalFrames}`,
            });
            await yieldMain();
          }
        }
        if (aSource && audioBuffer) {
          await aSource.add(audioBuffer);
          hasAudio = true;
        }
        await output.finalize();
        if (!target.buffer) throw new Error('Empty output buffer');
        resultBlob = new Blob([target.buffer], {
          type: isMp4 ? 'video/mp4' : 'video/webm',
        });
        engineUsed = `WebCodecs (${vCodec.toUpperCase()}${hasAudio ? ` + ${aCodec.toUpperCase()}` : ''})`;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') throw err;
        // FFmpeg.wasm fallback
        if (!cachedAiFfmpeg || !cachedAiFfmpeg.loaded) {
          const ff = new FFmpeg();
          const origin = typeof window !== 'undefined' ? window.location.origin : '';
          await ff.load({
            coreURL: `${origin}/ffmpeg/ffmpeg-core.js`,
            wasmURL: `${origin}/ffmpeg/ffmpeg-core.wasm`,
          });
          cachedAiFfmpeg = ff;
        }
        const ff = cachedAiFfmpeg;
        const files: string[] = [];
        try {
          for (let i = 0; i < totalFrames; i++) {
            checkAbort(signal);
            drawFrame(i * frameDur, keepAlpha);
            const blob = await new Promise<Blob>((res, rej) =>
              canvas.toBlob((b) => (b ? res(b) : rej(new Error('PNG error'))), 'image/png')
            );
            const fn = `ai_f_${String(i).padStart(4, '0')}.png`;
            await ff.writeFile(fn, new Uint8Array(await blob.arrayBuffer()));
            files.push(fn);
          }
          if (audioBuffer) {
            await ff.writeFile('ai_aud.wav', audioBufferToWavBytes(audioBuffer));
            files.push('ai_aud.wav');
            hasAudio = true;
          }
          const outName = isMp4 ? 'ai_out.mp4' : 'ai_out.webm';
          const args = isMp4
            ? [
                '-framerate',
                String(fps),
                '-i',
                'ai_f_%04d.png',
                ...(hasAudio ? ['-i', 'ai_aud.wav'] : []),
                '-c:v',
                'mpeg4',
                '-q:v',
                '4',
                '-pix_fmt',
                'yuv420p',
                ...(hasAudio ? ['-c:a', 'aac', '-shortest'] : []),
                '-y',
                outName,
              ]
            : [
                '-framerate',
                String(fps),
                '-i',
                'ai_f_%04d.png',
                ...(hasAudio ? ['-i', 'ai_aud.wav'] : []),
                '-c:v',
                'libvpx',
                '-pix_fmt',
                keepAlpha ? 'yuva420p' : 'yuv420p',
                '-auto-alt-ref',
                '0',
                '-b:v',
                `${config.bitrateKbps}k`,
                ...(keepAlpha ? ['-metadata:s:v:0', 'alpha_mode=1'] : []),
                ...(hasAudio ? ['-c:a', 'libvorbis', '-shortest'] : []),
                '-y',
                outName,
              ];
          const code = await ff.exec(args);
          if (code !== 0) throw new Error(`FFmpeg failed (${code})`);
          files.push(outName);
          const raw = await ff.readFile(outName);
          const bytes =
            raw instanceof Uint8Array
              ? new Uint8Array(raw)
              : new TextEncoder().encode(raw);
          resultBlob = new Blob([bytes], {
            type: isMp4 ? 'video/mp4' : 'video/webm',
          });
          engineUsed = isMp4 ? 'FFmpeg.wasm (MPEG-4 MP4)' : 'FFmpeg.wasm (VP8 WebM)';
        } finally {
          for (const f of files) {
            try {
              await ff.deleteFile(f);
            } catch {
              // ignore
            }
          }
        }
      }

      let alphaVerified = false;
      let verificationDetails = 'Opaque video stream.';
      if (keepAlpha) {
        onProgress({
          phase: 'verifying',
          percent: 96,
          message: 'Verifying WebM alpha channel...',
        });
        const rep = await verifyWebMAlpha(resultBlob, Math.min(0.8, duration * 0.25));
        alphaVerified = rep.verified;
        verificationDetails = rep.details;
      }

      onProgress({ phase: 'complete', percent: 100, message: 'Export complete!' });
      const ext = isMp4 ? 'mp4' : 'webm';
      return {
        blob: resultBlob,
        filename: `${slug}-${width}x${height}-${fps}fps.${ext}`,
        mimeType: isMp4 ? 'video/mp4' : 'video/webm',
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
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    cleanup();
  }
}
