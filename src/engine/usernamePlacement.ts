import type { OverlayProject, TemplateId } from '../types/overlay';
import {
  drawKickBadge,
  drawMaskedText,
  getDisplayUsername,
  getUsernameFont,
} from './canvasPrimitives';
import { KICK_LOGO_ASPECT_RATIO } from './kickLogo';
import { clamp, type TimelineState } from './timeline';

export interface SafeBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface TemplateUsernameLayout {
  safeBounds: SafeBounds;
  centerTargetX: number;
  centerTargetY: number;
  defaultAnchorX: number;
  defaultCenterY: number;
  defaultMaxWidth: number;
  usernameScale: number;
  align: 'left' | 'center';
  hasInlineKickIcon: boolean;
}

export interface BannerStackLayout {
  titleY: number | null;
  userY: number;
  subtitleY: number | null;
  followersY: number | null;
}

export interface UsernamePlacement {
  layout: TemplateUsernameLayout;
  font: string;
  fontPx: number;
  displayText: string;
  iconSize: number;
  iconWidth: number;
  iconGap: number;
  badgeOffset: number;
  groupLeft: number;
  iconX: number;
  iconY: number;
  textDrawX: number;
  drawY: number;
  maxRenderW: number;
  clampedOffsetX: number;
  clampedOffsetY: number;
  minOffsetX: number;
  maxOffsetX: number;
  minOffsetY: number;
  maxOffsetY: number;
  centerOffsetX: number;
  centerOffsetY: number;
}

let cachedMeasureCtx: CanvasRenderingContext2D | null = null;

function getMeasurementContext(): CanvasRenderingContext2D | null {
  if (cachedMeasureCtx) return cachedMeasureCtx;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 4;
  cachedMeasureCtx = canvas.getContext('2d');
  return cachedMeasureCtx;
}

export function computeBannerTextStackLayout(
  project: OverlayProject,
  stackCenterY: number,
  usernameScale: number,
  compact = false
): BannerStackLayout {
  const showTitle = project.details.showTitle && project.details.title.trim().length > 0;
  const showUser = project.username.visible;
  const showSubtitle =
    project.details.showSubtitle && project.details.subtitle.trim().length > 0;
  const showFollowers = project.followers.visible;
  const showSocial =
    project.details.showSocial && project.details.socialUsername.trim().length > 0;

  const userFontPx = Math.round((project.username.fontSize || 42) * usernameScale);
  const userLineH = Math.max(34, userFontPx * 1.12);
  const titleH = showTitle ? 22 : 0;
  const subtitleH = showSubtitle ? 20 : 0;
  const followersH = showFollowers || showSocial ? (compact ? 22 : 26) : 0;

  const totalH = titleH + (showUser ? userLineH : 0) + subtitleH + followersH;
  let cursorY = stackCenterY - totalH / 2;

  let titleY: number | null = null;
  if (showTitle) {
    titleY = cursorY + titleH / 2;
    cursorY += titleH;
  }

  let userY = cursorY + userLineH / 2;
  if (showUser) {
    cursorY += userLineH;
  } else {
    // Hypothetical anchor if username is hidden so panel bounds stay valid
    userY = stackCenterY;
  }

  let subtitleY: number | null = null;
  if (showSubtitle) {
    subtitleY = cursorY + subtitleH / 2;
    cursorY += subtitleH;
  }

  let followersY: number | null = null;
  if (showFollowers || showSocial) {
    followersY = cursorY + followersH / 2;
  }

  return { titleY, userY, subtitleY, followersY };
}

export function getTemplateUsernameLayout(project: OverlayProject): TemplateUsernameLayout {
  const hasAvatar = project.profile.visible;
  const hasBtn = project.followButton.visible;
  const hasTitle = project.details.showTitle && project.details.title.trim().length > 0;
  const id: TemplateId = project.templateId;

  switch (id) {
    case 'kick-classic': {
      const w = 820;
      const h = 152;
      const x = -w / 2;
      const y = -h / 2;
      const btnW = hasBtn ? 164 : 0;
      const textX = hasAvatar ? x + 150 : x + 36;
      const textMaxW = w - (hasAvatar ? 150 : 36) - (btnW ? btnW + 44 : 32);
      const stack = computeBannerTextStackLayout(project, 0, 0.88, false);
      return {
        safeBounds: { left: x + 22, top: y + 14, right: x + w - 18, bottom: y + h - 14 },
        centerTargetX: 0,
        centerTargetY: 0,
        defaultAnchorX: textX,
        defaultCenterY: stack.userY,
        defaultMaxWidth: textMaxW,
        usernameScale: 0.88,
        align: 'left',
        hasInlineKickIcon: true,
      };
    }

    case 'neon-green': {
      const w = 840;
      const h = 158;
      const x = -w / 2;
      const y = -h / 2;
      const btnW = hasBtn ? 168 : 0;
      const textX = hasAvatar ? x + 158 : x + 36;
      const textMaxW = w - (hasAvatar ? 158 : 36) - (btnW ? btnW + 46 : 36);
      const stack = computeBannerTextStackLayout(project, 0, 0.92, false);
      return {
        safeBounds: { left: x + 22, top: y + 16, right: x + w - 22, bottom: y + h - 16 },
        centerTargetX: 0,
        centerTargetY: 0,
        defaultAnchorX: textX,
        defaultCenterY: stack.userY,
        defaultMaxWidth: textMaxW,
        usernameScale: 0.92,
        align: 'left',
        hasInlineKickIcon: true,
      };
    }

    case 'modern-profile': {
      const fullW = 790;
      const h = 144;
      const leftEdge = -fullW / 2;
      const btnW = hasBtn ? 158 : 0;
      const textX = hasAvatar ? leftEdge + 150 : leftEdge + 68;
      const textMaxW = fullW - (hasAvatar ? 150 : 68) - (btnW ? btnW + 46 : 36);
      const stack = computeBannerTextStackLayout(project, 0, 0.88, false);
      return {
        safeBounds: {
          left: leftEdge + 60,
          top: -h / 2 + 18,
          right: leftEdge + fullW - 24,
          bottom: h / 2 - 18,
        },
        centerTargetX: 18,
        centerTargetY: 0,
        defaultAnchorX: textX,
        defaultCenterY: stack.userY,
        defaultMaxWidth: textMaxW,
        usernameScale: 0.88,
        align: 'left',
        hasInlineKickIcon: true,
      };
    }

    case 'gaming-hud': {
      const w = 840;
      const h = 164;
      const x = -w / 2;
      const y = -h / 2;
      const btnW = hasBtn ? 158 : 0;
      const textX = hasAvatar ? x + 148 : x + 32;
      const textMaxW = w - (hasAvatar ? 148 : 32) - (btnW ? btnW + 44 : 32);
      const stack = computeBannerTextStackLayout(project, 6, 0.85, true);
      return {
        safeBounds: { left: x + 22, top: y + 28, right: x + w - 22, bottom: y + h - 22 },
        centerTargetX: 0,
        centerTargetY: 4,
        defaultAnchorX: textX,
        defaultCenterY: stack.userY,
        defaultMaxWidth: textMaxW,
        usernameScale: 0.85,
        align: 'left',
        hasInlineKickIcon: true,
      };
    }

    case 'minimal-notification': {
      const w = 720;
      const h = 122;
      const x = -w / 2;
      const y = -h / 2;
      const btnW = hasBtn ? 140 : 0;
      const textX = hasAvatar ? x + 132 : x + 36;
      const textMaxW = w - (hasAvatar ? 132 : 36) - (btnW ? btnW + 38 : 28);
      const stack = computeBannerTextStackLayout(project, 0, 0.8, true);
      return {
        safeBounds: { left: x + 26, top: y + 10, right: x + w - 18, bottom: y + h - 10 },
        centerTargetX: 0,
        centerTargetY: 0,
        defaultAnchorX: textX,
        defaultCenterY: stack.userY,
        defaultMaxWidth: textMaxW,
        usernameScale: 0.8,
        align: 'left',
        hasInlineKickIcon: true,
      };
    }

    case 'glowing-username': {
      const w = 840;
      const h = 166;
      const x = -w / 2;
      const y = -h / 2;
      const btnW = hasBtn ? 160 : 0;
      const textX = hasAvatar ? x + 162 : x + 40;
      const textMaxW = w - (hasAvatar ? 162 : 40) - (btnW ? btnW + 46 : 36);
      const stack = computeBannerTextStackLayout(project, 0, 1.0, false);
      return {
        safeBounds: { left: x + 22, top: y + 22, right: x + w - 22, bottom: y + h - 22 },
        centerTargetX: 0,
        centerTargetY: 0,
        defaultAnchorX: textX,
        defaultCenterY: stack.userY,
        defaultMaxWidth: textMaxW,
        usernameScale: 1.0,
        align: 'left',
        hasInlineKickIcon: true,
      };
    }

    case 'animated-counter': {
      const w = 780;
      const h = 176;
      const x = -w / 2;
      const y = -h / 2;
      const btnW = hasBtn ? 158 : 0;
      const textX = hasAvatar ? x + 178 : x + 42;
      const maxW = w - (hasAvatar ? 178 : 42) - (btnW ? btnW + 46 : 36);
      return {
        safeBounds: { left: x + 24, top: y + 14, right: x + w - 24, bottom: y + h - 14 },
        centerTargetX: 0,
        centerTargetY: 0,
        defaultAnchorX: textX,
        defaultCenterY: -21,
        defaultMaxWidth: maxW,
        usernameScale: 0.72,
        align: 'left',
        hasInlineKickIcon: true,
      };
    }

    case 'cyberpunk-kick': {
      const w = 830;
      const h = 156;
      const x = -w / 2;
      const y = -h / 2;
      const btnW = hasBtn ? 162 : 0;
      const textX = hasAvatar ? x + 156 : x + 46;
      const maxW = w - (hasAvatar ? 156 : 46) - (btnW ? btnW + 52 : 40);
      return {
        safeBounds: { left: x + 34, top: y + 14, right: x + w - 34, bottom: y + h - 14 },
        centerTargetX: 0,
        centerTargetY: 0,
        defaultAnchorX: textX,
        defaultCenterY: -10,
        defaultMaxWidth: maxW,
        usernameScale: 0.9,
        align: 'left',
        hasInlineKickIcon: true,
      };
    }

    case 'glassmorphism-card': {
      const w = 440;
      const h = 470;
      const x = -w / 2;
      const y = -h / 2;
      let curY = y + 42;
      if (hasTitle) curY += 24;
      if (hasAvatar) curY += 62 + 94;
      else curY += 22;
      return {
        safeBounds: { left: x + 24, top: y + 20, right: x + w - 24, bottom: y + h - 20 },
        centerTargetX: 0,
        centerTargetY: 0,
        defaultAnchorX: 0,
        defaultCenterY: curY,
        defaultMaxWidth: w - 56,
        usernameScale: 0.84,
        align: 'center',
        hasInlineKickIcon: false,
      };
    }

    case 'esports-banner': {
      const w = 880;
      const h = 158;
      const x = -w / 2;
      const y = -h / 2;
      const btnW = hasBtn ? 170 : 0;
      const textX = hasAvatar ? x + 178 : x + 52;
      const maxW = w - (hasAvatar ? 178 : 52) - (btnW ? btnW + 58 : 42);
      return {
        safeBounds: { left: x + 34, top: y + 14, right: x + w - 34, bottom: y + h - 14 },
        centerTargetX: 0,
        centerTargetY: 0,
        defaultAnchorX: textX,
        defaultCenterY: -9,
        defaultMaxWidth: maxW,
        usernameScale: 0.94,
        align: 'left',
        hasInlineKickIcon: true,
      };
    }

    case 'follow-button': {
      const w = 780;
      const h = 152;
      const x = -w / 2;
      const y = -h / 2;
      const btnW = 190;
      const textX = hasAvatar ? x + 152 : x + 36;
      const maxW = w - (hasAvatar ? 152 : 36) - (btnW + 50);
      return {
        safeBounds: { left: x + 22, top: y + 14, right: x + w - 22, bottom: y + h - 14 },
        centerTargetX: 0,
        centerTargetY: 0,
        defaultAnchorX: textX,
        defaultCenterY: -10,
        defaultMaxWidth: maxW,
        usernameScale: 0.88,
        align: 'left',
        hasInlineKickIcon: true,
      };
    }

    case 'identity-reveal': {
      const w = 520;
      const h = 440;
      const x = -w / 2;
      const y = -h / 2;
      let curY = y + 156;
      if (hasTitle) curY += 28;
      return {
        safeBounds: { left: x + 26, top: y + 52, right: x + w - 26, bottom: y + h - 20 },
        centerTargetX: 0,
        centerTargetY: 18,
        defaultAnchorX: 0,
        defaultCenterY: curY,
        defaultMaxWidth: w - 64,
        usernameScale: 0.92,
        align: 'center',
        hasInlineKickIcon: false,
      };
    }
  }
}

export function resolveUsernamePlacement(
  project: OverlayProject,
  ctx?: CanvasRenderingContext2D | null
): UsernamePlacement {
  const layout = getTemplateUsernameLayout(project);
  const font = getUsernameFont(project, layout.usernameScale);
  const fontPx = Math.round((project.username.fontSize || 42) * layout.usernameScale);
  const displayText = getDisplayUsername(project);

  const iconSize = Math.round(clamp(fontPx * 0.68, 16, 40));
  const iconWidth = iconSize * KICK_LOGO_ASPECT_RATIO;
  const iconGap = Math.round(iconSize * 0.36);
  const showInlineIcon = layout.hasInlineKickIcon && project.details.showKickBadge;
  const badgeOffset = showInlineIcon ? iconWidth + iconGap : 0;

  const measureCtx = ctx ?? getMeasurementContext();
  let rawTextW = displayText.length * fontPx * 0.58;
  let ascent = fontPx * 0.42;
  let descent = fontPx * 0.42;

  if (measureCtx) {
    measureCtx.save();
    measureCtx.font = font;
    measureCtx.textAlign = layout.align;
    measureCtx.textBaseline = 'middle';
    const metrics = measureCtx.measureText(displayText);
    rawTextW = metrics.width;
    if (
      Number.isFinite(metrics.actualBoundingBoxAscent) &&
      Number.isFinite(metrics.actualBoundingBoxDescent) &&
      metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent > 0
    ) {
      ascent = metrics.actualBoundingBoxAscent;
      descent = metrics.actualBoundingBoxDescent;
    }
    measureCtx.restore();
  }

  const textOpticalShiftY = (ascent - descent) / 2;
  const topExtent = Math.max(ascent, textOpticalShiftY + iconSize / 2, fontPx * 0.44);
  const bottomExtent = Math.max(descent, -textOpticalShiftY + iconSize / 2, fontPx * 0.44);

  const bannerInnerW = Math.max(60, layout.safeBounds.right - layout.safeBounds.left);
  const effectiveTextW = Math.min(rawTextW, Math.max(40, bannerInnerW - badgeOffset));
  const groupW = badgeOffset + effectiveTextW;

  const defaultGroupLeft =
    layout.align === 'center'
      ? layout.defaultAnchorX - groupW / 2
      : layout.defaultAnchorX;

  const minGroupLeft = layout.safeBounds.left;
  const maxGroupLeft = Math.max(layout.safeBounds.left, layout.safeBounds.right - groupW);
  const minCenterY = layout.safeBounds.top + topExtent;
  const maxCenterY = Math.max(minCenterY, layout.safeBounds.bottom - bottomExtent);

  const minOffsetX = Math.min(0, Math.ceil(minGroupLeft - defaultGroupLeft));
  const maxOffsetX = Math.max(0, Math.floor(maxGroupLeft - defaultGroupLeft));
  const minOffsetY = Math.min(0, Math.ceil(minCenterY - layout.defaultCenterY));
  const maxOffsetY = Math.max(0, Math.floor(maxCenterY - layout.defaultCenterY));

  const rawOffsetX = Number.isFinite(project.username.offsetX) ? project.username.offsetX : 0;
  const rawOffsetY = Number.isFinite(project.username.offsetY) ? project.username.offsetY : 0;

  const clampedOffsetX = clamp(Math.round(rawOffsetX), minOffsetX, maxOffsetX);
  const clampedOffsetY = clamp(Math.round(rawOffsetY), minOffsetY, maxOffsetY);

  const isDefaultX = clampedOffsetX === 0;
  const groupLeft = isDefaultX
    ? defaultGroupLeft
    : clamp(defaultGroupLeft + clampedOffsetX, minGroupLeft, maxGroupLeft);

  const drawY =
    clampedOffsetY === 0
      ? layout.defaultCenterY
      : clamp(layout.defaultCenterY + clampedOffsetY, minCenterY, maxCenterY);

  let textDrawX: number;
  let maxRenderW: number;
  if (layout.align === 'center') {
    textDrawX = isDefaultX ? layout.defaultAnchorX : groupLeft + groupW / 2;
    maxRenderW = isDefaultX
      ? Math.max(40, layout.defaultMaxWidth)
      : Math.max(
          40,
          2 * Math.min(textDrawX - layout.safeBounds.left, layout.safeBounds.right - textDrawX)
        );
  } else {
    textDrawX = groupLeft + badgeOffset;
    maxRenderW = isDefaultX
      ? Math.max(40, layout.defaultMaxWidth - badgeOffset)
      : Math.max(40, layout.safeBounds.right - textDrawX);
  }

  const iconX = groupLeft;
  const iconY = drawY - textOpticalShiftY - iconSize / 2;

  const centerGroupLeft = layout.centerTargetX - groupW / 2;
  const centerOffsetX = clamp(
    Math.round(centerGroupLeft - defaultGroupLeft),
    minOffsetX,
    maxOffsetX
  );
  const centerOffsetY = clamp(
    Math.round(layout.centerTargetY - layout.defaultCenterY),
    minOffsetY,
    maxOffsetY
  );

  return {
    layout,
    font,
    fontPx,
    displayText,
    iconSize,
    iconWidth,
    iconGap,
    badgeOffset,
    groupLeft,
    iconX,
    iconY,
    textDrawX,
    drawY,
    maxRenderW,
    clampedOffsetX,
    clampedOffsetY,
    minOffsetX,
    maxOffsetX,
    minOffsetY,
    maxOffsetY,
    centerOffsetX,
    centerOffsetY,
  };
}

export function drawUsernameElement(
  ctx: CanvasRenderingContext2D,
  project: OverlayProject,
  timeline: TimelineState,
  accent: string,
  options?: {
    glow?: { color: string; blur: number };
    jitterX?: number;
    defaultMaxWidthOverride?: number;
  }
): void {
  if (!project.username.visible) return;
  const p = resolveUsernamePlacement(project, ctx);
  const jx = options?.jitterX ?? 0;
  const effectiveMaxRenderW =
    options?.defaultMaxWidthOverride !== undefined &&
    p.clampedOffsetX === 0 &&
    p.layout.align === 'left'
      ? Math.max(40, options.defaultMaxWidthOverride - p.badgeOffset)
      : p.maxRenderW;

  if (p.layout.hasInlineKickIcon && project.details.showKickBadge) {
    drawKickBadge(ctx, p.iconX + jx, p.iconY, p.iconSize, accent);
  }

  drawMaskedText(
    ctx,
    p.displayText,
    p.textDrawX + jx,
    p.drawY,
    effectiveMaxRenderW,
    timeline.textReveal,
    p.font,
    '#FFFFFF',
    p.layout.align,
    options?.glow
  );
}
