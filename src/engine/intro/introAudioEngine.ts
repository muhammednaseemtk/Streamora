import type { BuiltinSfxPreset, IntroProject } from '../../types/intro';
import { getMediaBlob } from '../../utils/introMediaDb';
import { getTrack, resolveSfxStartTime } from './introTimeline';

export function createBuiltinSfxBuffer(
  ctx: BaseAudioContext,
  preset: BuiltinSfxPreset,
  durationSeconds = 1.2
): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const dur = Math.max(0.25, Math.min(4, durationSeconds));
  const length = Math.floor(sampleRate * dur);
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const p = t / dur;
    let sample = 0;

    if (preset === 'whoosh') {
      const env = Math.sin(Math.PI * p) * Math.pow(1 - p, 0.5);
      const noise = (Math.random() * 2 - 1) * 0.45;
      const sweep = Math.sin(2 * Math.PI * (120 + 480 * Math.sin(Math.PI * p)) * t) * 0.35;
      sample = (noise + sweep) * env;
    } else if (preset === 'impact') {
      const env = Math.exp(-t * 5.2);
      const freq = 135 * Math.exp(-t * 6) + 38;
      const sub = Math.sin(2 * Math.PI * freq * t) * 0.85;
      const click = t < 0.03 ? (Math.random() * 2 - 1) * (1 - t / 0.03) * 0.4 : 0;
      sample = (sub + click) * env;
    } else if (preset === 'neon-hum') {
      const env = Math.min(1, t / 0.15) * Math.min(1, (dur - t) / 0.25);
      const base = Math.sin(2 * Math.PI * 110 * t) * 0.35;
      const harm = Math.sin(2 * Math.PI * 220 * t) * 0.18;
      const shimmer = Math.sin(2 * Math.PI * 880 * t) * 0.06 * (0.5 + 0.5 * Math.sin(t * 14));
      sample = (base + harm + shimmer) * env;
    } else if (preset === 'glitch-zap') {
      const env = Math.exp(-t * 7);
      const step = Math.floor(t * 45);
      const freq = 220 + ((step * 173) % 900);
      const sq = Math.sin(2 * Math.PI * freq * t) > 0 ? 0.5 : -0.5;
      sample = (sq + (Math.random() * 2 - 1) * 0.25) * env;
    } else if (preset === 'energy-rise') {
      const env = Math.pow(p, 1.4) * (1 - Math.pow(p, 8));
      const freq = 90 + Math.pow(p, 2) * 950;
      sample =
        (Math.sin(2 * Math.PI * freq * t) * 0.55 +
          Math.sin(2 * Math.PI * freq * 1.5 * t) * 0.25) *
        env;
    }

    left[i] = Math.max(-1, Math.min(1, sample));
    right[i] = Math.max(-1, Math.min(1, sample));
  }

  return buffer;
}

export function createCinematicElectronicMusicBuffer(
  ctx: BaseAudioContext,
  durationSeconds = 15
): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const dur = Math.max(1, durationSeconds);
  const length = Math.floor(sampleRate * dur);
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  // Dark D-minor cinematic electronic progression (D2 -> Bb1 -> C2 -> A1)
  const bassNotes = [73.42, 58.27, 65.41, 55.0];
  const arpNotes = [293.66, 349.23, 440.0, 523.25, 440.0, 349.23];

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const bar = Math.floor(t / 3.75) % bassNotes.length;
    const bassFreq = bassNotes[bar];

    // Deep sub-bass pulse (eighth-note pump)
    const beatPhase = (t * 2) % 1;
    const sidechain = 0.35 + 0.65 * Math.pow(beatPhase, 0.45);
    const subBass =
      (Math.sin(2 * Math.PI * bassFreq * t) * 0.45 +
        Math.sin(2 * Math.PI * bassFreq * 2 * t) * 0.15) *
      sidechain;

    // Wide atmospheric synth pad
    const padL =
      Math.sin(2 * Math.PI * (bassFreq * 4) * t) * 0.14 +
      Math.sin(2 * Math.PI * (bassFreq * 6.01) * t) * 0.08;
    const padR =
      Math.sin(2 * Math.PI * (bassFreq * 3.99) * t) * 0.14 +
      Math.sin(2 * Math.PI * (bassFreq * 5.99) * t) * 0.08;

    // Futuristic 16th-note arpeggio
    const arpStep = Math.floor(t * 4) % arpNotes.length;
    const arpEnv = Math.exp(-((t * 4) % 1) * 4.5);
    const arp = Math.sin(2 * Math.PI * arpNotes[arpStep] * t) * 0.12 * arpEnv;

    left[i] = Math.max(-1, Math.min(1, subBass + padL + arp));
    right[i] = Math.max(-1, Math.min(1, subBass + padR + arp));
  }

  return buffer;
}

async function decodeMediaAudio(
  ctx: BaseAudioContext,
  mediaId: string | null
): Promise<AudioBuffer | null> {
  if (!mediaId) return null;
  const record = await getMediaBlob(mediaId);
  if (!record) return null;
  const arr = await record.blob.arrayBuffer();
  return ctx.decodeAudioData(arr.slice(0));
}

export async function mixIntroAudioToBuffer(
  project: IntroProject,
  durationSeconds: number,
  sampleRate = 48000
): Promise<AudioBuffer | null> {
  if (project.audio.masterMuted) return null;

  const musicTrack = getTrack(project, 'music');
  const sfxTrack = getTrack(project, 'sfx');

  const hasMusic =
    project.audio.music.enabled &&
    !project.audio.music.muted &&
    !(musicTrack?.muted) &&
    (musicTrack ? musicTrack.visible : true) &&
    Boolean(project.audio.music.mediaId);

  const activeSfx =
    sfxTrack && (!sfxTrack.visible || sfxTrack.muted)
      ? []
      : project.audio.sfx.filter((s) => !s.muted);

  if (!hasMusic && activeSfx.length === 0) {
    return null;
  }

  const totalSamples = Math.max(1, Math.ceil(durationSeconds * sampleRate));
  const offline = new OfflineAudioContext(2, totalSamples, sampleRate);

  let hasAnySource = false;

  if (hasMusic && project.audio.music.mediaId) {
    try {
      const musicBuf = await decodeMediaAudio(
        offline,
        project.audio.music.mediaId
      );
      if (musicBuf) {
        hasAnySource = true;
        const src = offline.createBufferSource();
        src.buffer = musicBuf;
        src.loop = musicBuf.duration < durationSeconds;

        const gain = offline.createGain();
        const start = musicTrack ? musicTrack.startTime : project.audio.music.startTime;
        const dur = musicTrack ? musicTrack.duration : project.audio.music.duration;
        const end = Math.min(durationSeconds, start + dur);
        const vol = Math.max(0, Math.min(1, project.audio.music.volume));
        const fadeIn = Math.max(0.01, project.audio.music.fadeIn);
        const fadeOut = Math.max(0.01, project.audio.music.fadeOut);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(vol, Math.min(end, start + fadeIn));
        gain.gain.setValueAtTime(vol, Math.max(start + fadeIn, end - fadeOut));
        gain.gain.linearRampToValueAtTime(0.0001, end);

        src.connect(gain);
        gain.connect(offline.destination);
        src.start(start, 0, Math.max(0.05, end - start));
      }
    } catch {
      // ignore unparseable music file
    }
  }

  for (const clip of activeSfx) {
    try {
      const buf =
        clip.builtinPreset !== 'custom'
          ? createBuiltinSfxBuffer(offline, clip.builtinPreset, clip.duration)
          : await decodeMediaAudio(offline, clip.mediaId);

      if (!buf) continue;
      hasAnySource = true;

      const src = offline.createBufferSource();
      src.buffer = buf;

      const gain = offline.createGain();
      const start = resolveSfxStartTime(clip, project);
      const end = Math.min(durationSeconds, start + clip.duration);
      if (end <= start) continue;

      const vol = Math.max(0, Math.min(1, clip.volume));
      const fadeIn = Math.max(0.005, clip.fadeIn);
      const fadeOut = Math.max(0.005, clip.fadeOut);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(vol, Math.min(end, start + fadeIn));
      gain.gain.setValueAtTime(vol, Math.max(start + fadeIn, end - fadeOut));
      gain.gain.linearRampToValueAtTime(0.0001, end);

      src.connect(gain);
      gain.connect(offline.destination);
      src.start(start, 0, Math.max(0.05, end - start));
    } catch {
      // ignore individual SFX failure
    }
  }

  if (!hasAnySource) return null;
  return offline.startRendering();
}

export function audioBufferToWavBytes(buffer: AudioBuffer): Uint8Array {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const dataSize = length * numChannels * bytesPerSample;
  const ab = new ArrayBuffer(44 + dataSize);
  const view = new DataView(ab);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const ch0 = buffer.getChannelData(0);
  const ch1 = numChannels > 1 ? buffer.getChannelData(1) : ch0;

  let offset = 44;
  for (let i = 0; i < length; i++) {
    const s0 = Math.max(-1, Math.min(1, ch0[i]));
    view.setInt16(offset, s0 < 0 ? s0 * 0x8000 : s0 * 0x7fff, true);
    offset += 2;
    if (numChannels > 1) {
      const s1 = Math.max(-1, Math.min(1, ch1[i]));
      view.setInt16(offset, s1 < 0 ? s1 * 0x8000 : s1 * 0x7fff, true);
      offset += 2;
    }
  }

  return new Uint8Array(ab);
}

export class IntroLiveAudioController {
  private ctx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public stop(): void {
    if (this.activeSource) {
      try {
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // ignore
      }
      this.activeSource = null;
    }
  }

  public async previewSfx(
    preset: BuiltinSfxPreset,
    mediaId: string | null,
    volume = 0.8
  ): Promise<void> {
    this.stop();
    const ctx = this.ensureContext();
    const buf =
      preset !== 'custom'
        ? createBuiltinSfxBuffer(ctx, preset, 1.1)
        : await decodeMediaAudio(ctx, mediaId);
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.value = Math.max(0, Math.min(1, volume));
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    this.activeSource = src;
  }

  public async playMixedFrom(
    project: IntroProject,
    offsetSeconds: number
  ): Promise<void> {
    this.stop();
    if (project.audio.masterMuted) return;
    const mixed = await mixIntroAudioToBuffer(project, project.duration, 44100);
    if (!mixed) return;
    const ctx = this.ensureContext();
    const src = ctx.createBufferSource();
    src.buffer = mixed;
    src.connect(ctx.destination);
    const safeOffset = Math.max(0, Math.min(mixed.duration - 0.05, offsetSeconds));
    src.start(0, safeOffset);
    this.activeSource = src;
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
