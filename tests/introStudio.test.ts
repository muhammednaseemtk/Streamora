import { describe, expect, it } from 'vitest';
import {
  INTRO_PRESETS,
  INTRO_TEMPLATES,
  applyIntroPreset,
  applyIntroTemplate,
  createDefaultIntroProject,
} from '../src/data/introTemplates';
import {
  computeElementFrameState,
  getTrack,
  resolveSfxStartTime,
} from '../src/engine/intro/introTimeline';
import { normalizeIntroProject } from '../src/utils/introStorage';

describe('Intro Video Creator Studio', () => {
  it('provides at least 12 distinct original gaming intro templates', () => {
    expect(INTRO_TEMPLATES.length).toBeGreaterThanOrEqual(12);
    const ids = new Set(INTRO_TEMPLATES.map((t) => t.id));
    expect(ids.size).toBe(INTRO_TEMPLATES.length);
  });

  it('provides 3 ready-to-use editable presets', () => {
    expect(INTRO_PRESETS.length).toBe(3);
    const base = createDefaultIntroProject();

    const p1 = applyIntroPreset(base, 'preset-neon-zoom');
    expect(p1.texts.subtitle.text).toBe('WELCOME TO MY CHANNEL');
    expect(p1.logo.glowEnabled).toBe(true);

    const p2 = applyIntroPreset(base, 'preset-dark-glitch');
    expect(p2.effects.glitchEffect).toBe(true);
    expect(p2.effects.rgbSplit).toBe(true);

    const p3 = applyIntroPreset(base, 'preset-minimal-transparent');
    expect(p3.background.mode).toBe('transparent');
    expect(p3.logo.outlineEnabled).toBe(true);
  });

  it('switches cleanly between all 12 templates', () => {
    let project = createDefaultIntroProject();
    for (const tpl of INTRO_TEMPLATES) {
      project = applyIntroTemplate(project, tpl.id);
      expect(project.templateId).toBe(tpl.id);
      expect(project.background.mode).toBe(tpl.defaultBackgroundMode);
    }
  });

  it('creates 8 timeline tracks and respects visibility & timing', () => {
    const project = createDefaultIntroProject();
    expect(project.timeline.length).toBe(8);

    const logoTrack = getTrack(project, 'logo')!;
    expect(logoTrack).toBeDefined();

    // Before clip startTime -> not visible
    const before = computeElementFrameState(
      project.logo.animation,
      logoTrack,
      0,
      project.duration
    );
    expect(before.visible).toBe(false);

    // During clip -> visible
    const mid = computeElementFrameState(
      project.logo.animation,
      logoTrack,
      logoTrack.startTime + 0.5,
      project.duration
    );
    expect(mid.visible).toBe(true);
    expect(mid.opacity).toBeGreaterThan(0);

    // Hidden track -> not visible
    const hidden = computeElementFrameState(
      project.logo.animation,
      { ...logoTrack, visible: false },
      logoTrack.startTime + 0.5,
      project.duration
    );
    expect(hidden.visible).toBe(false);
  });

  it('synchronizes SFX start times to animation events', () => {
    const project = createDefaultIntroProject();
    const logoTrack = getTrack(project, 'logo')!;
    const titleTrack = getTrack(project, 'mainTitle')!;

    expect(
      resolveSfxStartTime(
        { ...project.audio.sfx[0], syncEvent: 'logo-reveal' },
        project
      )
    ).toBeCloseTo(logoTrack.startTime, 5);

    expect(
      resolveSfxStartTime(
        { ...project.audio.sfx[0], syncEvent: 'title-reveal' },
        project
      )
    ).toBeCloseTo(titleTrack.startTime, 5);

    expect(
      resolveSfxStartTime(
        { ...project.audio.sfx[0], syncEvent: 'intro-start' },
        project
      )
    ).toBe(0);
  });

  it('normalizes saved intro projects safely', () => {
    const base = createDefaultIntroProject();
    const normalized = normalizeIntroProject(base);
    expect(normalized.id).toBe(base.id);
    expect(normalized.timeline.length).toBe(8);
  });
});
