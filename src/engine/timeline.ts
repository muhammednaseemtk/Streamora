import type {
  AlternatingConfig,
  AlternatingTransition,
  AnimationConfig,
  OverlayProject,
} from '../types/overlay';

export interface AlternatingTimelineState {
  activeButton: 'follow' | 'subscribe';
  cycleDuration: number;
  cycleTime: number;
  phase: 'follow' | 'to-subscribe' | 'subscribe' | 'to-follow';
  followAlpha: number;
  followOffsetX: number;
  followOffsetY: number;
  followScale: number;
  followGlowBoost: number;
  subscribeAlpha: number;
  subscribeOffsetX: number;
  subscribeOffsetY: number;
  subscribeScale: number;
  subscribeGlowBoost: number;
}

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
  alternating: AlternatingTimelineState | null;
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

export function getAlternatingCycleDuration(alt: AlternatingConfig): number {
  const followDur = clamp(
    Number.isFinite(alt.followDuration) ? alt.followDuration : 3,
    0.5,
    15
  );
  const subDur = clamp(
    Number.isFinite(alt.subscribeDuration) ? alt.subscribeDuration : 3,
    0.5,
    15
  );
  const transDur = clamp(
    Number.isFinite(alt.transitionDuration) ? alt.transitionDuration : 0.5,
    0.15,
    3
  );
  return +(followDur + transDur + subDur + transDur).toFixed(4);
}

export function getEffectiveProjectDuration(
  project: Pick<OverlayProject, 'animation' | 'alternating'>
): number {
  if (project.alternating?.enabled) {
    return getAlternatingCycleDuration(project.alternating);
  }
  return Math.max(2, Math.min(10, project.animation.duration || 5));
}

function evaluateTransitionPair(
  transition: AlternatingTransition,
  progress: number
): {
  outAlpha: number;
  outOffsetX: number;
  outOffsetY: number;
  outScale: number;
  outGlowBoost: number;
  inAlpha: number;
  inOffsetX: number;
  inOffsetY: number;
  inScale: number;
  inGlowBoost: number;
} {
  const p = clamp(progress, 0, 1);

  switch (transition) {
    case 'slide': {
      const split = 0.48;
      if (p < split) {
        const outT = easeInOutCubic(p / split);
        return {
          outAlpha: 1 - outT,
          outOffsetX: 0,
          outOffsetY: -outT * 16,
          outScale: 1,
          outGlowBoost: 0,
          inAlpha: 0,
          inOffsetX: 0,
          inOffsetY: 16,
          inScale: 1,
          inGlowBoost: 0,
        };
      }
      const inT = easeOutCubic((p - split) / (1 - split));
      return {
        outAlpha: 0,
        outOffsetX: 0,
        outOffsetY: -16,
        outScale: 1,
        outGlowBoost: 0,
        inAlpha: inT,
        inOffsetX: 0,
        inOffsetY: (1 - inT) * 16,
        inScale: 1,
        inGlowBoost: 0,
      };
    }

    case 'scale': {
      if (p < 0.5) {
        const outT = easeInOutCubic(p * 2);
        return {
          outAlpha: 1 - outT,
          outOffsetX: 0,
          outOffsetY: 0,
          outScale: 1 - 0.28 * outT,
          outGlowBoost: 0,
          inAlpha: 0,
          inOffsetX: 0,
          inOffsetY: 0,
          inScale: 0.72,
          inGlowBoost: 0,
        };
      }
      const rawIn = (p - 0.5) * 2;
      const inPop = easeOutBack(rawIn);
      return {
        outAlpha: 0,
        outOffsetX: 0,
        outOffsetY: 0,
        outScale: 0.72,
        outGlowBoost: 0,
        inAlpha: clamp(rawIn * 2.4, 0, 1),
        inOffsetX: 0,
        inOffsetY: 0,
        inScale: 0.72 + 0.28 * inPop,
        inGlowBoost: 0,
      };
    }

    case 'crossfade': {
      const eased = easeInOutCubic(p);
      return {
        outAlpha: Math.pow(1 - eased, 1.35),
        outOffsetX: 0,
        outOffsetY: 0,
        outScale: 1,
        outGlowBoost: 0,
        inAlpha: Math.pow(eased, 1.35),
        inOffsetX: 0,
        inOffsetY: 0,
        inScale: 1,
        inGlowBoost: 0,
      };
    }

    case 'glow-reveal': {
      const split = 0.46;
      if (p < split) {
        const outT = easeInOutCubic(p / split);
        return {
          outAlpha: 1 - outT,
          outOffsetX: 0,
          outOffsetY: 0,
          outScale: 1 + 0.04 * outT,
          outGlowBoost: outT * 20,
          inAlpha: 0,
          inOffsetX: 0,
          inOffsetY: 0,
          inScale: 0.94,
          inGlowBoost: 28,
        };
      }
      const inT = easeOutCubic((p - split) / (1 - split));
      return {
        outAlpha: 0,
        outOffsetX: 0,
        outOffsetY: 0,
        outScale: 1,
        outGlowBoost: 0,
        inAlpha: clamp(inT * 1.35, 0, 1),
        inOffsetX: 0,
        inOffsetY: 0,
        inScale: 0.94 + 0.06 * inT,
        inGlowBoost: (1 - inT) * 28,
      };
    }

    case 'fade':
    default: {
      if (p < 0.5) {
        const outT = easeInOutCubic(p * 2);
        return {
          outAlpha: 1 - outT,
          outOffsetX: 0,
          outOffsetY: 0,
          outScale: 1,
          outGlowBoost: 0,
          inAlpha: 0,
          inOffsetX: 0,
          inOffsetY: 0,
          inScale: 1,
          inGlowBoost: 0,
        };
      }
      const inT = easeOutCubic((p - 0.5) * 2);
      return {
        outAlpha: 0,
        outOffsetX: 0,
        outOffsetY: 0,
        outScale: 1,
        outGlowBoost: 0,
        inAlpha: inT,
        inOffsetX: 0,
        inOffsetY: 0,
        inScale: 1,
        inGlowBoost: 0,
      };
    }
  }
}

export function computeAlternatingState(
  alt: AlternatingConfig,
  timeSeconds: number
): AlternatingTimelineState {
  const followDur = clamp(
    Number.isFinite(alt.followDuration) ? alt.followDuration : 3,
    0.5,
    15
  );
  const subDur = clamp(
    Number.isFinite(alt.subscribeDuration) ? alt.subscribeDuration : 3,
    0.5,
    15
  );
  const transDur = clamp(
    Number.isFinite(alt.transitionDuration) ? alt.transitionDuration : 0.5,
    0.15,
    3
  );
  const cycleDuration = +(followDur + transDur + subDur + transDur).toFixed(4);
  const cycleTime = alt.loop
    ? ((timeSeconds % cycleDuration) + cycleDuration) % cycleDuration
    : clamp(timeSeconds, 0, cycleDuration);

  const t1 = followDur;
  const t2 = t1 + transDur;
  const t3 = t2 + subDur;
  const t4 = t3 + transDur;

  if (cycleTime < t1 || (!alt.loop && timeSeconds >= cycleDuration)) {
    return {
      activeButton: 'follow',
      cycleDuration,
      cycleTime,
      phase: 'follow',
      followAlpha: 1,
      followOffsetX: 0,
      followOffsetY: 0,
      followScale: 1,
      followGlowBoost: 0,
      subscribeAlpha: 0,
      subscribeOffsetX: 0,
      subscribeOffsetY: 0,
      subscribeScale: 1,
      subscribeGlowBoost: 0,
    };
  }

  if (cycleTime < t2) {
    const p = (cycleTime - t1) / transDur;
    const fx = evaluateTransitionPair(alt.transition, p);
    return {
      activeButton: fx.inAlpha >= fx.outAlpha ? 'subscribe' : 'follow',
      cycleDuration,
      cycleTime,
      phase: 'to-subscribe',
      followAlpha: fx.outAlpha,
      followOffsetX: fx.outOffsetX,
      followOffsetY: fx.outOffsetY,
      followScale: fx.outScale,
      followGlowBoost: fx.outGlowBoost,
      subscribeAlpha: fx.inAlpha,
      subscribeOffsetX: fx.inOffsetX,
      subscribeOffsetY: fx.inOffsetY,
      subscribeScale: fx.inScale,
      subscribeGlowBoost: fx.inGlowBoost,
    };
  }

  if (cycleTime < t3) {
    return {
      activeButton: 'subscribe',
      cycleDuration,
      cycleTime,
      phase: 'subscribe',
      followAlpha: 0,
      followOffsetX: 0,
      followOffsetY: 0,
      followScale: 1,
      followGlowBoost: 0,
      subscribeAlpha: 1,
      subscribeOffsetX: 0,
      subscribeOffsetY: 0,
      subscribeScale: 1,
      subscribeGlowBoost: 0,
    };
  }

  const p = clamp((cycleTime - t3) / Math.max(0.001, t4 - t3), 0, 1);
  const fx = evaluateTransitionPair(alt.transition, p);
  return {
    activeButton: fx.inAlpha >= fx.outAlpha ? 'follow' : 'subscribe',
    cycleDuration,
    cycleTime,
    phase: 'to-follow',
    followAlpha: fx.inAlpha,
    followOffsetX: fx.inOffsetX,
    followOffsetY: fx.inOffsetY,
    followScale: fx.inScale,
    followGlowBoost: fx.inGlowBoost,
    subscribeAlpha: fx.outAlpha,
    subscribeOffsetX: fx.outOffsetX,
    subscribeOffsetY: fx.outOffsetY,
    subscribeScale: fx.outScale,
    subscribeGlowBoost: fx.outGlowBoost,
  };
}

export function computeTimelineState(
  anim: AnimationConfig,
  timeSeconds: number,
  alternating?: AlternatingConfig
): TimelineState {
  if (alternating?.enabled) {
    const altState = computeAlternatingState(alternating, timeSeconds);
    const speed = Math.max(0.4, Math.min(2.5, anim.speed || 1));
    const cycleDur = altState.cycleDuration;
    const loopPhase = altState.cycleTime / cycleDur;
    const borderTurns = Math.max(1, Math.round(cycleDur * speed * 0.42));
    const lightTurns = Math.max(1, Math.round((cycleDur * speed * 1.65) / (Math.PI * 2)));
    const pulseCycles = Math.max(1, Math.round(cycleDur * speed * 0.9));
    const glowCycles = Math.max(1, Math.round((cycleDur * speed * 2.4) / (Math.PI * 2)));
    const steadyTime = alternating.loop ? altState.cycleTime : Math.max(0, timeSeconds);

    // Keep the entire parent banner container, profile image, username, Kick logo,
    // follower count, background, border, and glow permanently visible in alternating mode.
    return {
      localTime: altState.cycleTime,
      normalizedTime: loopPhase,
      activeTime: steadyTime,
      enterRaw: 1,
      enterEased: 1,
      exitRaw: 0,
      exitEased: 0,
      masterAlpha: 1,
      translateX: 0,
      translateY: 0,
      scale: 1,
      textReveal: 1,
      counterProgress: 1,
      pulse: anim.effects.pulseEffect
        ? alternating.loop
          ? 0.5 + 0.5 * Math.sin(loopPhase * pulseCycles * Math.PI * 2)
          : 0.5 + 0.5 * Math.sin(steadyTime * speed * Math.PI * 1.8)
        : 0,
      lightAngle: alternating.loop
        ? (loopPhase * lightTurns * Math.PI * 2) % (Math.PI * 2)
        : (steadyTime * speed * 1.65) % (Math.PI * 2),
      borderCycle: alternating.loop
        ? (loopPhase * borderTurns) % 1
        : (steadyTime * speed * 0.42) % 1,
      glowStrength: anim.effects.neonGlow
        ? alternating.loop
          ? 0.72 + 0.28 * Math.sin(loopPhase * glowCycles * Math.PI * 2)
          : 0.72 + 0.28 * Math.sin(steadyTime * speed * 2.4)
        : 0,
      alternating: altState,
    };
  }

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
    alternating: null,
  };
}

export function staggerProgress(
  timeline: TimelineState,
  offsetSeconds: number,
  windowSeconds = 0.55
): number {
  if (timeline.alternating) {
    return 1;
  }
  const raw = clamp((timeline.activeTime - offsetSeconds) / windowSeconds, 0, 1);
  return easeOutCubic(raw);
}
