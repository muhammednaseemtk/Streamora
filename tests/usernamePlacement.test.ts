import { describe, expect, it } from 'vitest';
import { createDefaultProject, TEMPLATES } from '../src/data/templates';
import {
  KICK_BRAND_GREEN,
  KICK_LOGO_ASPECT_RATIO,
  KICK_LOGO_SVG,
  KICK_LOGO_SVG_PATH,
} from '../src/engine/kickLogo';
import { resolveUsernamePlacement } from '../src/engine/usernamePlacement';
import { normalizeProject } from '../src/utils/storage';
import type { OverlayProject } from '../src/types/overlay';

describe('Official Kick Logo SVG Specification', () => {
  it('uses the official Kick green color, aspect ratio, and vector SVG path', () => {
    expect(KICK_BRAND_GREEN).toBe('#53FC18');
    expect(KICK_LOGO_ASPECT_RATIO).toBeCloseTo(8 / 9, 5);
    expect(KICK_LOGO_SVG_PATH).toBe(
      'M1.333 0h8v5.333H12V2.667h2.667V0h8v8H20v2.667h-2.667v2.666H20V16h2.667v8h-8v-2.667H12v-2.666H9.333V24h-8Z'
    );
    expect(KICK_LOGO_SVG).toContain('viewBox="0 0 24 24"');
    expect(KICK_LOGO_SVG).toContain('fill="#53FC18"');
    expect(KICK_LOGO_SVG).toContain(KICK_LOGO_SVG_PATH);
  });
});

describe('Username Position Defaults and Persistence Normalization', () => {
  it('initializes offsetX and offsetY to 0 in default project', () => {
    const project = createDefaultProject();
    expect(project.username.offsetX).toBe(0);
    expect(project.username.offsetY).toBe(0);
  });

  it('backfills missing username offsetX/offsetY for legacy saved designs', () => {
    const legacy = createDefaultProject() as unknown as Record<string, unknown>;
    const legacyUsername = { ...(legacy.username as Record<string, unknown>) };
    delete legacyUsername.offsetX;
    delete legacyUsername.offsetY;
    legacy.username = legacyUsername;

    const normalized = normalizeProject(legacy as unknown as OverlayProject);
    expect(normalized.username.offsetX).toBe(0);
    expect(normalized.username.offsetY).toBe(0);
  });
});

describe('Username Placement Bounds and Clamping', () => {
  it('clamps extreme offsets strictly inside banner safe boundaries across all templates', () => {
    for (const tpl of TEMPLATES) {
      const base = createDefaultProject(tpl.id);

      const farLeft = resolveUsernamePlacement({
        ...base,
        username: { ...base.username, offsetX: -5000, offsetY: -5000 },
      });
      expect(farLeft.clampedOffsetX).toBe(farLeft.minOffsetX);
      expect(farLeft.clampedOffsetY).toBe(farLeft.minOffsetY);
      expect(farLeft.groupLeft).toBeGreaterThanOrEqual(farLeft.layout.safeBounds.left);
      expect(farLeft.drawY).toBeGreaterThan(farLeft.layout.safeBounds.top);
      expect(farLeft.drawY).toBeLessThan(farLeft.layout.safeBounds.bottom);

      const farRight = resolveUsernamePlacement({
        ...base,
        username: { ...base.username, offsetX: 5000, offsetY: 5000 },
      });
      expect(farRight.clampedOffsetX).toBe(farRight.maxOffsetX);
      expect(farRight.clampedOffsetY).toBe(farRight.maxOffsetY);
      expect(farRight.groupLeft).toBeGreaterThanOrEqual(farRight.layout.safeBounds.left);
      expect(farRight.drawY).toBeGreaterThan(farRight.layout.safeBounds.top);
      expect(farRight.drawY).toBeLessThan(farRight.layout.safeBounds.bottom);
    }
  });

  it('computes centered horizontal and vertical offsets within safe bounds', () => {
    const project = createDefaultProject('kick-classic');
    const placement = resolveUsernamePlacement(project);

    expect(placement.centerOffsetX).toBeGreaterThan(0);
    expect(placement.centerOffsetX).toBeGreaterThanOrEqual(placement.minOffsetX);
    expect(placement.centerOffsetX).toBeLessThanOrEqual(placement.maxOffsetX);
    expect(placement.centerOffsetY).toBeGreaterThanOrEqual(placement.minOffsetY);
    expect(placement.centerOffsetY).toBeLessThanOrEqual(placement.maxOffsetY);

    const centered = resolveUsernamePlacement({
      ...project,
      username: {
        ...project.username,
        offsetX: placement.centerOffsetX,
        offsetY: placement.centerOffsetY,
      },
    });
    expect(Math.abs(centered.drawY)).toBeLessThanOrEqual(0.5);
    expect(centered.clampedOffsetX).toBe(placement.centerOffsetX);
  });

  it('preserves font size, weight, uppercase, and Kick icon alignment when repositioned', () => {
    const project = createDefaultProject('kick-classic');
    const styled: OverlayProject = {
      ...project,
      username: {
        ...project.username,
        fontSize: 54,
        bold: false,
        uppercase: true,
        offsetX: 48,
        offsetY: 12,
      },
    };
    const p = resolveUsernamePlacement(styled);
    expect(p.font).toContain('600');
    expect(p.font).toContain('48px');
    expect(p.displayText).toBe('DARKKING00716');
    expect(p.badgeOffset).toBeGreaterThan(0);
    expect(p.textDrawX).toBeCloseTo(p.iconX + p.badgeOffset, 5);
  });
});
