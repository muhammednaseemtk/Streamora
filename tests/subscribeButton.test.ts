import { describe, expect, it } from 'vitest';
import { createDefaultProject } from '../src/data/templates';
import { computeCtaGroupLayout } from '../src/engine/canvasPrimitives';
import { normalizeProject } from '../src/utils/storage';
import type { OverlayProject } from '../src/types/overlay';

function createMockMeasureCtx(): CanvasRenderingContext2D {
  return {
    save: () => {},
    restore: () => {},
    font: '',
    measureText: (text: string) => ({ width: text.length * 12 } as TextMetrics),
  } as unknown as CanvasRenderingContext2D;
}

describe('Subscribe Button Defaults & Normalization', () => {
  it('defaults to disabled with SUBSCRIBE label and clean defaults', () => {
    const project = createDefaultProject();
    expect(project.subscribeButton.enabled).toBe(false);
    expect(project.subscribeButton.text).toBe('SUBSCRIBE');
    expect(project.subscribeButton.backgroundColor).toBe('#FFFFFF');
    expect(project.subscribeButton.textColor).toBe('#080B0D');
    expect(project.subscribeButton.size).toBe(1);
    expect(project.subscribeButton.borderRadius).toBe(26);
    expect(project.subscribeButton.glow).toBe(true);
    expect(project.subscribeButton.spacing).toBe(12);
    expect(project.subscribeButton.animation).toBe('slide-in');
  });

  it('backfills subscribeButton for legacy saved designs', () => {
    const legacy = createDefaultProject() as unknown as Record<string, unknown>;
    delete legacy.subscribeButton;

    const normalized = normalizeProject(legacy as unknown as OverlayProject);
    expect(normalized.subscribeButton.enabled).toBe(false);
    expect(normalized.subscribeButton.text).toBe('SUBSCRIBE');
  });
});

describe('CTA Group Layout & Horizontal Alignment', () => {
  it('keeps FOLLOW button coordinates identical when Subscribe is disabled', () => {
    const ctx = createMockMeasureCtx();
    const project = createDefaultProject('kick-classic');
    const layout = computeCtaGroupLayout(ctx, project, {
      anchorX: 384,
      centerY: 0,
      followW: 164,
      followH: 52,
      align: 'right',
    });

    expect(layout.subscribeRect).toBeNull();
    expect(layout.followRect).toEqual({ x: 220, y: -26, w: 164, h: 52 });
    expect(layout.totalWidth).toBe(164);
  });

  it('positions SUBSCRIBE immediately after FOLLOW with exact spacing and horizontal alignment', () => {
    const ctx = createMockMeasureCtx();
    const base = createDefaultProject('kick-classic');
    const project: OverlayProject = {
      ...base,
      subscribeButton: {
        ...base.subscribeButton,
        enabled: true,
        spacing: 18,
        size: 1.2,
      },
    };

    const layout = computeCtaGroupLayout(ctx, project, {
      anchorX: 384,
      centerY: 0,
      followW: 164,
      followH: 52,
      align: 'right',
    });

    expect(layout.followRect).not.toBeNull();
    expect(layout.subscribeRect).not.toBeNull();
    const f = layout.followRect!;
    const s = layout.subscribeRect!;

    expect(f.w).toBe(164);
    expect(f.h).toBe(52);
    expect(s.x).toBe(f.x + f.w + 18);
    expect(s.x + s.w).toBe(384);
    expect(f.y + f.h / 2).toBeCloseTo(s.y + s.h / 2, 5);
  });

  it('keeps FOLLOW and SUBSCRIBE inside narrow centered cards when enabled', () => {
    const ctx = createMockMeasureCtx();
    const base = createDefaultProject('glassmorphism-card');
    const project: OverlayProject = {
      ...base,
      subscribeButton: {
        ...base.subscribeButton,
        enabled: true,
        text: 'SUBSCRIBE',
        spacing: 12,
      },
    };

    const layout = computeCtaGroupLayout(ctx, project, {
      anchorX: 0,
      centerY: 184,
      followW: 240,
      followH: 50,
      align: 'center',
      maxGroupWidth: 392,
    });

    const f = layout.followRect!;
    const s = layout.subscribeRect!;
    expect(s.x).toBeGreaterThanOrEqual(f.x + f.w);
    expect(f.x).toBeGreaterThanOrEqual(-196);
    expect(s.x + s.w).toBeLessThanOrEqual(196);
    expect(f.y + f.h / 2).toBeCloseTo(s.y + s.h / 2, 5);
  });
});
