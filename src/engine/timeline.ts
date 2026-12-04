import type { AnimationConfig } from '../types/overlay';

export interface TimelineState {
  localTime: number;
  normalizedTime: number;
  activeTime: number;
  enterRaw: number;
  enterEased: number;
  exitRaw: number;
  exitEased: number;
  masterAlpha: number;
  translateX: number;
  translateY: number;
  scale: number;
  textReveal: number;
  counterProgress: number;
  pulse: number;
  lightAngle: number;
  borderCycle: number;
  glowStrength: number;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function easeOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

export function easeOutBack(t: number): number {
  const x = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutExpo(t: number): number {
  const x = clamp(t, 0, 1);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function computeTimelineState(
  anim: AnimationConfig,
  timeSeconds: number
): TimelineState {
  const duration = Math.max(2, Math.min(10, anim.duration || 5));
  const speed = Math.max(0.4, Math.min(2.5, anim.speed || 1));
  const maxDelay = Math.max(0, duration * 0.35);
  const delay = clamp(anim.delay || 0, 0, maxDelay);

  let localTime: number;
  if (anim.loop) {
    localTime = ((timeSeconds % duration) + duration) % duration;
  } else {
    localTime = clamp(timeSeconds, 0, duration);
  }

  const normalizedTime = clamp(localTime / duration, 0, 1);
  const entranceDuration = clamp(0.85 / speed, 0.28, (duration - delay) * 0.5);
  const exitDuration =
    anim.exit === 'none'
      ? 0
      : clamp(0.65 / speed, 0.25, (duration - delay) * 0.38);

  const exitStart = duration - exitDuration;
  const activeTime = Math.max(0, localTime - delay);

  const enterRaw =
    localTime < delay
      ? 0
      : clamp((localTime - delay) / entranceDuration, 0, 1);

  const exitRaw =
    anim.exit === 'none' || localTime < exitStart || exitDuration <= 0
      ? 0
      : clamp((localTime - exitStart) / exitDuration, 0, 1);

  const enterEased = easeOutCubic(enterRaw);
  const exitEased = easeInOutCubic(exitRaw);

  let masterAlpha = localTime < delay ? 0 : 1;
  let translateX = 0;
  let translateY = 0;
  let scale = 1;
  let textReveal = anim.effects.textReveal ? easeOutCubic(clamp((enterRaw - 0.15) / 0.85, 0, 1)) : 1;

  // Entrance transforms
  switch (anim.entrance) {
    case 'slide-left': {
      translateX -= (1 - enterEased) * 140;
      masterAlpha *= clamp(enterRaw * 2.2, 0, 1);
      break;
    }
    case 'slide-right': {
      translateX += (1 - enterEased) * 140;
      masterAlpha *= clamp(enterRaw * 2.2, 0, 1);
      break;
    }
    case 'fade-in': {
      masterAlpha *= enterEased;
      translateY += (1 - enterEased) * 14;
      break;
    }
    case 'scale-reveal': {
      const pop = easeOutBack(enterRaw);
      scale *= 0.72 + 0.28 * pop;
      masterAlpha *= clamp(enterRaw * 2.4, 0, 1);
      break;
    }
    case 'smooth-zoom': {
      const zoom = easeOutExpo(enterRaw);
      scale *= 1.18 - 0.18 * zoom;
      masterAlpha *= easeOutCubic(enterRaw);
      break;
    }
    case 'text-reveal': {
      masterAlpha *= clamp(enterRaw * 2.6, 0, 1);
      textReveal = easeOutCubic(clamp(enterRaw * 1.05, 0, 1));
      break;
    }
  }

  // Exit transforms
  if (anim.exit !== 'none' && exitRaw > 0) {
    switch (anim.exit) {
      case 'fade-out':
        masterAlpha *= 1 - exitEased;
        translateY -= exitEased * 10;
        break;
      case 'slide-left':
        translateX -= exitEased * 150;
        masterAlpha *= 1 - Math.pow(exitEased, 1.4);
        break;
      case 'slide-right':
        translateX += exitEased * 150;
        masterAlpha *= 1 - Math.pow(exitEased, 1.4);
        break;
      case 'scale-out':
        scale *= 1 - exitEased * 0.24;
        masterAlpha *= 1 - exitEased;
        break;
    }
  }

  const activeSpan = Math.max(0.5, exitStart - delay);
  const countWindow = Math.min(2.1 / speed, activeSpan * 0.72);
  const counterProgress = anim.effects.counterAnimation
    ? easeOutCubic(clamp(activeTime / Math.max(0.25, countWindow), 0, 1))
    : 1;

  const pulse = anim.effects.pulseEffect
    ? 0.5 + 0.5 * Math.sin(activeTime * speed * Math.PI * 1.8)
    : 0;

  const lightAngle = (activeTime * speed * 1.65) % (Math.PI * 2);
  const borderCycle = (activeTime * speed * 0.42) % 1;
  const glowStrength = anim.effects.neonGlow
    ? 0.72 + 0.28 * Math.sin(activeTime * speed * 2.4)
    : 0;

  return {
    localTime,
    normalizedTime,
    activeTime,
    enterRaw,
    enterEased,
    exitRaw,
    exitEased,
    masterAlpha: clamp(masterAlpha, 0, 1),
    translateX,
    translateY,
    scale,
    textReveal: clamp(textReveal, 0, 1),
    counterProgress,
    pulse,
    lightAngle,
    borderCycle,
    glowStrength,
  };
}

export function staggerProgress(
  timeline: TimelineState,
  offsetSeconds: number,
  windowSeconds = 0.55
): number {
  const raw = clamp((timeline.activeTime - offsetSeconds) / windowSeconds, 0, 1);
  return easeOutCubic(raw);
}
