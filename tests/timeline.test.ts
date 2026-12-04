import { describe, expect, it } from 'vitest';
import { computeTimelineState } from '../src/engine/timeline';
import { createDefaultProject, TEMPLATES } from '../src/data/templates';
import { formatFollowerNumber } from '../src/utils/imageUtils';
import type { AnimationConfig } from '../src/types/overlay';

const BASE_ANIM: AnimationConfig = {
  entrance: 'slide-left',
  exit: 'fade-out',
  effects: {
    neonGlow: true,
    borderAnimation: true,
    textReveal: true,
    pulseEffect: true,
    rotatingLight: true,
    counterAnimation: true,
  },
  duration: 5,
  speed: 1,
  delay: 0.5,
  loop: true,
};

describe('Template Library Metadata', () => {
  it('provides at least 12 distinct original templates', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(12);
    const ids = new Set(TEMPLATES.map((t) => t.id));
    expect(ids.size).toBe(TEMPLATES.length);
  });

  it('creates valid default project with Kick defaults', () => {
    const proj = createDefaultProject();
    expect(proj.username.text).toBe('darkking00716');
    expect(proj.followers.count).toBe(12450);
    expect(proj.followButton.text).toBe('FOLLOW');
    expect(proj.appearance.accentColor).toBe('#53FC18');
  });
});

describe('Follower Formatting', () => {
  it('formats follower counts with commas when enabled', () => {
    expect(formatFollowerNumber(12450, true)).toBe('12,450');
    expect(formatFollowerNumber(12450, false)).toBe('12450');
    expect(formatFollowerNumber(-10, true)).toBe('0');
  });
});

describe('Deterministic Animation Timeline', () => {
  it('respects start delay with masterAlpha=0 before delay elapses', () => {
    const stateAtStart = computeTimelineState(BASE_ANIM, 0.1);
    expect(stateAtStart.masterAlpha).toBe(0);
    expect(stateAtStart.enterRaw).toBe(0);
  });

  it('reaches full visibility mid-animation and drives count-up', () => {
    const mid = computeTimelineState(BASE_ANIM, 2.5);
    expect(mid.masterAlpha).toBe(1);
    expect(mid.enterEased).toBe(1);
    expect(mid.counterProgress).toBeGreaterThan(0.8);
  });

  it('applies exit animation near end of duration', () => {
    const nearEnd = computeTimelineState(BASE_ANIM, 4.95);
    expect(nearEnd.exitRaw).toBeGreaterThan(0.5);
    expect(nearEnd.masterAlpha).toBeLessThan(0.5);
  });

  it('loops seamlessly when loop=true and clamps when loop=false', () => {
    const looped = computeTimelineState({ ...BASE_ANIM, loop: true }, 7.5);
    const mid = computeTimelineState({ ...BASE_ANIM, loop: true }, 2.5);
    expect(looped.localTime).toBeCloseTo(mid.localTime, 5);
    expect(looped.masterAlpha).toBeCloseTo(mid.masterAlpha, 5);

    const clamped = computeTimelineState(
      { ...BASE_ANIM, loop: false, exit: 'none' },
      9
    );
    expect(clamped.localTime).toBe(5);
    expect(clamped.masterAlpha).toBe(1);
  });

  it('produces distinct transforms for slide-left, slide-right, and scale-reveal', () => {
    const left = computeTimelineState({ ...BASE_ANIM, entrance: 'slide-left', delay: 0 }, 0.2);
    const right = computeTimelineState({ ...BASE_ANIM, entrance: 'slide-right', delay: 0 }, 0.2);
    const scale = computeTimelineState({ ...BASE_ANIM, entrance: 'scale-reveal', delay: 0 }, 0.2);

    expect(left.translateX).toBeLessThan(0);
    expect(right.translateX).toBeGreaterThan(0);
    expect(scale.scale).toBeLessThan(1);
  });
});
