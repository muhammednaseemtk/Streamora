import type {
  IntroElementAnimation,
  IntroProject,
  IntroSfxClip,
  TimelineTrackConfig,
  TimelineTrackId,
} from '../../types/intro';

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeOutExpo(t: number): number {
  const x = clamp01(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function easeInCubic(t: number): number {
  const x = clamp01(t);
  return x * x * x;
}

export function getTrack(
  project: IntroProject,
  id: TimelineTrackId
): TimelineTrackConfig | undefined {
  return project.timeline.find((t) => t.id === id);
}

export interface ElementFrameState {
  visible: boolean;
  opacity: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  rotationDeg: number;
  glitchIntensity: number;
  rgbSplitPx: number;
  smokeBlurPx: number;
  typingProgress: number;
  energyBurstProgress: number;
  localTime: number;
  clipDuration: number;
}

export function computeElementFrameState(
  anim: IntroElementAnimation,
  track: TimelineTrackConfig | undefined,
  globalTime: number,
  projectDuration: number
): ElementFrameState {
  const startTime = track ? track.startTime : 0;
  const clipDuration = track ? Math.max(0.2, track.duration) : projectDuration;
  const isTrackVisible = track ? track.visible : true;

  if (!isTrackVisible) {
    return {
      visible: false,
      opacity: 0,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      rotationDeg: 0,
      glitchIntensity: 0,
      rgbSplitPx: 0,
      smokeBlurPx: 0,
      typingProgress: 1,
      energyBurstProgress: 0,
      localTime: 0,
      clipDuration,
    };
  }

  const rawLocal = globalTime - startTime - (anim.delay || 0);
  if (rawLocal < 0 || globalTime > startTime + clipDuration) {
    return {
      visible: false,
      opacity: 0,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      rotationDeg: 0,
      glitchIntensity: 0,
      rgbSplitPx: 0,
      smokeBlurPx: 0,
      typingProgress: 0,
      energyBurstProgress: 0,
      localTime: rawLocal,
      clipDuration,
    };
  }

  const speed = Math.max(0.25, anim.speed || 1);
  const transDur = Math.max(0.15, (anim.duration || 0.8) / speed);
  const cycleDur = Math.max(0.5, clipDuration - (anim.delay || 0));

  let localTime = rawLocal;
  if (anim.loop && cycleDur > transDur * 2.2) {
    const loopLen = Math.max(1.5, transDur * 3);
    localTime = rawLocal % loopLen;
  }

  const enterP =
    anim.entrance === 'none' ? 1 : clamp01(localTime / transDur);
  const timeRemaining = startTime + clipDuration - globalTime;
  const exitDur = Math.min(transDur * 0.85, cycleDur * 0.35);
  const exitP =
    anim.exit === 'none' ? 0 : clamp01(1 - timeRemaining / Math.max(0.1, exitDur));

  let opacity = 1;
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let rotationDeg = 0;
  let glitchIntensity = 0;
  let rgbSplitPx = 0;
  let smokeBlurPx = 0;
  let typingProgress = 1;
  let energyBurstProgress = 0;

  // Entrance phase
  const eCubic = easeOutCubic(enterP);
  const eBack = easeOutBack(enterP);
  const eExpo = easeOutExpo(enterP);

  switch (anim.entrance) {
    case 'fade-in':
      opacity *= eCubic;
      scale *= 0.96 + 0.04 * eCubic;
      break;
    case 'zoom-reveal':
      opacity *= clamp01(enterP * 1.8);
      scale *= 0.35 + 0.65 * eBack;
      break;
    case 'slide-up':
      opacity *= clamp01(enterP * 1.6);
      offsetY += (1 - eExpo) * 70;
      break;
    case 'slide-left':
      opacity *= clamp01(enterP * 1.6);
      offsetX += (1 - eExpo) * -140;
      break;
    case 'slide-right':
      opacity *= clamp01(enterP * 1.6);
      offsetX += (1 - eExpo) * 140;
      break;
    case 'logo-rotation':
      opacity *= clamp01(enterP * 1.8);
      scale *= 0.4 + 0.6 * eBack;
      rotationDeg += (1 - eExpo) * -220;
      break;
    case 'glitch':
      opacity *= enterP < 0.15 ? 0.3 : 1;
      glitchIntensity = enterP < 1 ? (1 - enterP) * 1.0 : 0;
      rgbSplitPx = enterP < 1 ? (1 - enterP) * 14 : 0;
      break;
    case 'rgb-split':
      opacity *= eCubic;
      rgbSplitPx = (1 - eCubic) * 20;
      scale *= 0.92 + 0.08 * eCubic;
      break;
    case 'smoke-reveal':
      opacity *= eCubic;
      smokeBlurPx = (1 - eCubic) * 22;
      scale *= 1.12 - 0.12 * eCubic;
      break;
    case 'energy-burst':
      opacity *= clamp01(enterP * 2);
      scale *= 0.5 + 0.5 * eBack;
      energyBurstProgress = enterP;
      break;
    case 'text-typing':
      opacity *= clamp01(enterP * 4);
      typingProgress = eCubic;
      break;
    case 'cinematic-camera':
      opacity *= eCubic;
      scale *= 1.25 - 0.25 * eCubic;
      break;
    case 'none':
    default:
      break;
  }

  // Exit phase
  if (exitP > 0 && anim.exit !== 'none') {
    const ex = easeInCubic(exitP);
    switch (anim.exit) {
      case 'fade-out':
        opacity *= 1 - ex;
        break;
      case 'zoom-out':
        opacity *= 1 - ex;
        scale *= 1 + ex * 0.45;
        break;
      case 'slide-down':
        opacity *= 1 - ex;
        offsetY += ex * 80;
        break;
      case 'glitch-out':
        opacity *= 1 - ex;
        glitchIntensity = Math.max(glitchIntensity, exitP);
        rgbSplitPx = Math.max(rgbSplitPx, exitP * 18);
        break;
      case 'smoke-out':
        opacity *= 1 - ex;
        smokeBlurPx = Math.max(smokeBlurPx, ex * 24);
        scale *= 1 + ex * 0.15;
        break;
    }
  }

  return {
    visible: opacity > 0.005,
    opacity: clamp01(opacity),
    scale,
    offsetX,
    offsetY,
    rotationDeg,
    glitchIntensity,
    rgbSplitPx,
    smokeBlurPx,
    typingProgress,
    energyBurstProgress,
    localTime,
    clipDuration,
  };
}

export function resolveSfxStartTime(
  sfx: IntroSfxClip,
  project: IntroProject
): number {
  const logoTrack = getTrack(project, 'logo');
  const titleTrack = getTrack(project, 'mainTitle');
  const effectsTrack = getTrack(project, 'effects');

  switch (sfx.syncEvent) {
    case 'intro-start':
      return 0;
    case 'logo-reveal':
      return logoTrack ? logoTrack.startTime : 0.2;
    case 'title-reveal':
      return titleTrack ? titleTrack.startTime : 0.7;
    case 'energy-burst':
      return effectsTrack ? effectsTrack.startTime + 0.15 : 0.3;
    case 'outro':
      return Math.max(0, project.duration - Math.min(1.2, sfx.duration));
    case 'manual':
    default:
      return Math.max(0, sfx.startTime);
  }
}
