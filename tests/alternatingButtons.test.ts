import { describe, expect, it } from 'vitest';
import { createDefaultProject } from '../src/data/templates';
import { computeCtaGroupLayout } from '../src/engine/canvasPrimitives';
import {
  computeAlternatingState,
  computeTimelineState,
  getAlternatingCycleDuration,
  getEffectiveProjectDuration,
  staggerProgress,
} from '../src/engine/timeline';
import { normalizeProject } from '../src/utils/storage';
import type { AlternatingConfig, AlternatingTransition, OverlayProject } from '../src/types/overlay';

function createMockMeasureCtx(): CanvasRenderingContext2D {
  return {
    save: () => {},
    restore: () => {},
    font: '',
    measureText: (text: string) => ({ width: text.length * 12 } as TextMetrics),
  } as unknown as CanvasRenderingContext2D;
}

describe('Alternating Configuration Defaults & Normalization', () => {
  it('initializes alternating settings with exact required defaults', () => {
    const project = createDefaultProject();
    expect(project.alternating.enabled).toBe(false);
    expect(project.alternating.followDuration).toBe(3);
    expect(project.alternating.subscribeDuration).toBe(3);
    expect(project.alternating.transitionDuration).toBe(0.5);
    expect(project.alternating.loop).toBe(true);
    expect(getAlternatingCycleDuration(project.alternating)).toBe(7);
  });

  it('backfills alternating settings for legacy saved designs', () => {
    const legacy = createDefaultProject() as unknown as Record<string, unknown>;
    delete legacy.alternating;
    const normalized = normalizeProject(legacy as unknown as OverlayProject);
    expect(normalized.alternating.enabled).toBe(false);
    expect(normalized.alternating.followDuration).toBe(3);
    expect(normalized.alternating.subscribeDuration).toBe(3);
    expect(normalized.alternating.transitionDuration).toBe(0.5);
    expect(normalized.alternating.loop).toBe(true);
  });
});

describe('Alternating Timeline & Loop Behaviour', () => {
  const alt: AlternatingConfig = {
    enabled: true,
    followDuration: 3,
    subscribeDuration: 3,
    transitionDuration: 0.5,
    transition: 'fade',
    loop: true,
  };

  it('follows FOLLOW -> SUBSCRIBE -> FOLLOW sequence and loops continuously', () => {
    // 0.0 - 3.0s: FOLLOW
    const sFollow = computeAlternatingState(alt, 1.5);
    expect(sFollow.activeButton).toBe('follow');
    expect(sFollow.followAlpha).toBe(1);
    expect(sFollow.subscribeAlpha).toBe(0);

    // 3.5 - 6.5s: SUBSCRIBE
    const sSub = computeAlternatingState(alt, 5.0);
    expect(sSub.activeButton).toBe('subscribe');
    expect(sSub.followAlpha).toBe(0);
    expect(sSub.subscribeAlpha).toBe(1);

    // Loop 2: 7.0 + 1.5 = 8.5s -> FOLLOW, 7.0 + 5.0 = 12.0s -> SUBSCRIBE
    const sLoopFollow = computeAlternatingState(alt, 8.5);
    expect(sLoopFollow.activeButton).toBe('follow');
    expect(sLoopFollow.followAlpha).toBe(1);

    const sLoopSub = computeAlternatingState(alt, 12.0);
    expect(sLoopSub.activeButton).toBe('subscribe');
    expect(sLoopSub.subscribeAlpha).toBe(1);
  });

  it('stops on FOLLOW after completing one cycle when loop=false', () => {
    const noLoop: AlternatingConfig = { ...alt, loop: false };
    const midSub = computeAlternatingState(noLoop, 5.0);
    expect(midSub.activeButton).toBe('subscribe');

    const afterEnd = computeAlternatingState(noLoop, 12.0);
    expect(afterEnd.activeButton).toBe('follow');
    expect(afterEnd.followAlpha).toBe(1);
    expect(afterEnd.subscribeAlpha).toBe(0);
  });

  it('supports all 5 transition effects while keeping only one button prominent', () => {
    const styles: AlternatingTransition[] = [
      'fade',
      'slide',
      'scale',
      'crossfade',
      'glow-reveal',
    ];
    for (const transition of styles) {
      const cfg: AlternatingConfig = { ...alt, transition };
      const early = computeAlternatingState(cfg, 3.08);
      const late = computeAlternatingState(cfg, 3.42);
      expect(early.followAlpha).toBeGreaterThan(early.subscribeAlpha);
      expect(late.subscribeAlpha).toBeGreaterThan(late.followAlpha);
    }
  });

  it('keeps parent banner and staggered sub-elements permanently visible across 35s for loop=true and loop=false', () => {
    const timestamps = [
      0, 0.05, 0.2, 1.5, 3.25, 5.0, 6.75, 6.99,
      7.0, 7.05, 10.25, 12.0,
      14.0, 17.5, 19.0,
      21.0, 24.5, 26.0,
      28.0, 31.5, 33.0, 35.0,
    ];

    for (const loop of [true, false]) {
      const project = createDefaultProject();
      project.animation = {
        ...project.animation,
        entrance: 'slide-left',
        exit: 'fade-out',
        delay: 0.4,
      };
      project.alternating = { ...alt, loop };
      expect(getEffectiveProjectDuration(project)).toBe(7);

      for (const t of timestamps) {
        const state = computeTimelineState(project.animation, t, project.alternating);
        expect(state.alternating).not.toBeNull();
        expect(state.masterAlpha).toBe(1);
        expect(state.enterRaw).toBe(1);
        expect(state.enterEased).toBe(1);
        expect(state.exitRaw).toBe(0);
        expect(state.exitEased).toBe(0);
        expect(state.translateX).toBe(0);
        expect(state.translateY).toBe(0);
        expect(state.scale).toBe(1);
        expect(state.textReveal).toBe(1);
        expect(state.counterProgress).toBe(1);
        expect(staggerProgress(state, 0.2, 0.5)).toBe(1);
        expect(staggerProgress(state, 0.3, 0.5)).toBe(1);
        expect(staggerProgress(state, 0.4, 0.5)).toBe(1);
      }
    }
  });

  it('preserves normal parent entrance and stagger behavior when alternating is disabled', () => {
    const project = createDefaultProject();
    project.alternating = { ...alt, enabled: false };
    const atZero = computeTimelineState(project.animation, 0, project.alternating);
    expect(atZero.alternating).toBeNull();
    expect(atZero.masterAlpha).toBe(0);
    expect(staggerProgress(atZero, 0.2, 0.5)).toBe(0);
  });
});

describe('Single-Slot CTA Layout During Alternating Mode', () => {
  it('places FOLLOW and SUBSCRIBE in the single CTA slot instead of side-by-side', () => {
    const ctx = createMockMeasureCtx();
    const project = createDefaultProject('kick-classic');
    project.alternating.enabled = true;

    const layout = computeCtaGroupLayout(ctx, project, {
      anchorX: 384,
      centerY: 0,
      followW: 164,
      followH: 52,
      align: 'right',
    });

    expect(layout.followRect).toEqual({ x: 220, y: -26, w: 164, h: 52 });
    expect(layout.subscribeRect).not.toBeNull();
    expect(layout.subscribeRect!.x + layout.subscribeRect!.w).toBe(384);
  });
});
