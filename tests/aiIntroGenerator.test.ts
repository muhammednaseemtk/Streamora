import { describe, expect, it } from 'vitest';
import {
  EXAMPLE_INTRO_PROMPTS,
  createDefaultAiIntroProject,
  extractChannelNameFromPrompt,
  extractEndingTextFromPrompt,
  generateScenesFromPrompt,
  regenerateSingleScene,
  scaleSceneDurations,
} from '../src/engine/intro/aiPromptParser';
import { computeSceneTimeline } from '../src/engine/intro/aiSceneRenderer';

describe('AI Prompt-Based Intro Generator', () => {
  it('extracts channel name and ending text accurately without misspelling', () => {
    const prompt = EXAMPLE_INTRO_PROMPTS[0].prompt;
    expect(extractChannelNameFromPrompt(prompt)).toBe('DARKKINGGAMING');
    expect(extractEndingTextFromPrompt(prompt)).toBe('STREAM STARTING SOON');
  });

  it('generates 4 structured scenes scaled to requested total duration', () => {
    const base = createDefaultAiIntroProject();
    const { scenes, resolvedBranding, resolvedStyle } =
      generateScenesFromPrompt(
        'Create a cyberpunk intro for my channel NEONVORTEX. End with LIVE NOW.',
        10,
        {
          ...base.branding,
          channelName: '',
          username: '',
          customTitle: '',
          endingText: '',
        },
        base.style
      );

    expect(scenes.length).toBe(4);
    expect(resolvedBranding.channelName).toBe('NEONVORTEX');
    expect(resolvedBranding.endingText).toBe('LIVE NOW');
    expect(resolvedStyle.visualStyle).toBe('cyberpunk');

    const { totalDuration } = computeSceneTimeline(scenes);
    expect(totalDuration).toBeCloseTo(10, 1);
  });

  it('scales scene durations cleanly to 5s, 15s, and 30s', () => {
    const base = createDefaultAiIntroProject();
    for (const target of [5, 15, 30]) {
      const scaled = scaleSceneDurations(base.scenes, target);
      const { totalDuration } = computeSceneTimeline(scaled);
      expect(totalDuration).toBeCloseTo(target, 1);
    }
  });

  it('regenerates an individual scene without altering its id or duration', () => {
    const base = createDefaultAiIntroProject();
    const orig = base.scenes[1];
    const regen = regenerateSingleScene(
      orig,
      1,
      base.prompt,
      base.branding,
      base.style
    );
    expect(regen.id).toBe(orig.id);
    expect(regen.duration).toBe(orig.duration);
    expect(regen.camera).not.toBe(orig.camera);
  });
});
