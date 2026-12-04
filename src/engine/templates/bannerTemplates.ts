import type { OverlayProject } from '../../types/overlay';
import {
  drawAnimatedBorderBeam,
  drawAvatar,
  drawChamferedRectPath,
  drawFollowButton,
  drawKickBadge,
  drawMaskedText,
  drawRoundedRectPath,
  getDisplayFollowerText,
  getDisplayUsername,
  getUsernameFont,
  hexToRgba,
} from '../canvasPrimitives';
import { staggerProgress, type TimelineState } from '../timeline';

export interface TemplateDrawArgs {
  ctx: CanvasRenderingContext2D;
  project: OverlayProject;
  timeline: TimelineState;
  avatarImage: HTMLImageElement | null;
  accent: string;
  opacity: number;
}

/**
 * Shared vertical text stack helper for horizontal banner templates.
 */
function drawBannerTextStack(
  ctx: CanvasRenderingContext2D,
  x: number,
  centerY: number,
  maxWidth: number,
  project: OverlayProject,
  timeline: TimelineState,
  accent: string,
  options?: {
    usernameScale?: number;
    glowUser?: boolean;
    compact?: boolean;
  }
): void {
  const showTitle = project.details.showTitle && project.details.title.trim().length > 0;
  const showUser = project.username.visible;
  const showFollowers = project.followers.visible;
  const showSubtitle = project.details.showSubtitle && project.details.subtitle.trim().length > 0;
  const showSocial = project.details.showSocial && project.details.socialUsername.trim().length > 0;

  const userFontPx = Math.round((project.username.fontSize || 42) * (options?.usernameScale ?? 0.9));
  const lines: Array<{ height: number; draw: (y: number) => void }> = [];

  if (showTitle) {
    lines.push({
      height: 22,
      draw: (y) => {
        const p = staggerProgress(timeline, 0.06, 0.45);
        ctx.save();
        ctx.globalAlpha *= p;
        ctx.font = '700 13px "Chakra Petch", "Space Grotesk", "Inter", sans-serif';
        ctx.fillStyle = accent;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(project.details.title.toUpperCase(), x, y, maxWidth);
        ctx.restore();
      },
    });
  }

  if (showUser) {
    lines.push({
      height: Math.max(34, userFontPx * 1.12),
      draw: (y) => {
        const badgeOffset = project.details.showKickBadge ? 34 : 0;
        if (project.details.showKickBadge) {
          drawKickBadge(ctx, x, y - 13, 25, accent);
        }
        const font = getUsernameFont(project, options?.usernameScale ?? 0.9);
        drawMaskedText(
          ctx,
          getDisplayUsername(project),
          x + badgeOffset,
          y,
          maxWidth - badgeOffset,
          timeline.textReveal,
          font,
          '#FFFFFF',
          'left',
          options?.glowUser && project.animation.effects.neonGlow
            ? { color: hexToRgba(accent, 0.7), blur: 16 * timeline.glowStrength }
            : undefined
        );
      },
    });
  }

  if (showSubtitle) {
    lines.push({
      height: 20,
      draw: (y) => {
        const p = staggerProgress(timeline, 0.14, 0.45);
        ctx.save();
        ctx.globalAlpha *= p;
        ctx.font = '500 14px "Inter", sans-serif';
        ctx.fillStyle = '#A6B3BE';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(project.details.subtitle, x, y, maxWidth);
        ctx.restore();
      },
    });
  }

  if (showFollowers || showSocial) {
    lines.push({
      height: options?.compact ? 22 : 26,
      draw: (y) => {
        const p = staggerProgress(timeline, 0.2, 0.5);
        ctx.save();
        ctx.globalAlpha *= p;
        let curX = x;
        if (showFollowers) {
          const text = getDisplayFollowerText(project, timeline);
          ctx.font = '700 16px "JetBrains Mono", "Space Grotesk", monospace';
          ctx.fillStyle = '#E6F0EA';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, curX, y, maxWidth);
          curX += Math.min(maxWidth * 0.65, ctx.measureText(text).width) + 14;
        }
        if (showSocial && curX < x + maxWidth - 40) {
          ctx.font = '600 13px "Inter", sans-serif';
          ctx.fillStyle = hexToRgba(accent, 0.9);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(project.details.socialUsername, curX, y, x + maxWidth - curX);
        }
        ctx.restore();
      },
    });
  }

  const totalH = lines.reduce((sum, l) => sum + l.height, 0);
  let cursorY = centerY - totalH / 2;
  for (const line of lines) {
    line.draw(cursorY + line.height / 2);
    cursorY += line.height;
  }
}

/** 1. Kick Classic Follow Banner */
export function drawKickClassic({
  ctx,
  project,
  timeline,
  avatarImage,
  accent,
  opacity,
}: TemplateDrawArgs): void {
  const w = 820;
  const h = 152;
  const x = -w / 2;
  const y = -h / 2;

  ctx.save();
  // Ambient drop glow
  if (project.animation.effects.neonGlow) {
    ctx.save();
    drawChamferedRectPath(ctx, x, y, w, h, 20);
    ctx.shadowColor = hexToRgba(accent, 0.42);
    ctx.shadowBlur = 28 * timeline.glowStrength;
    ctx.fillStyle = `rgba(14, 18, 22, ${opacity})`;
    ctx.fill();
    ctx.restore();
  }

  // Main obsidian card
  drawChamferedRectPath(ctx, x, y, w, h, 20);
  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, `rgba(22, 28, 33, ${opacity})`);
  bg.addColorStop(0.55, `rgba(15, 19, 23, ${opacity})`);
  bg.addColorStop(1, `rgba(11, 14, 17, ${opacity})`);
  ctx.fillStyle = bg;
  ctx.fill();

  // Left Kick energy strip
  ctx.save();
  drawChamferedRectPath(ctx, x, y, w, h, 20);
  ctx.clip();
  ctx.fillStyle = accent;
  ctx.fillRect(x, y, 8, h);

  // Subtle top highlight line
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(x + 8, y, w - 8, 1.5);
  ctx.restore();

  // Animated border beam or crisp static border
  if (project.animation.effects.borderAnimation) {
    drawAnimatedBorderBeam(ctx, x, y, w, h, 18, accent, timeline, 2.2);
  } else {
    drawChamferedRectPath(ctx, x, y, w, h, 20);
    ctx.strokeStyle = hexToRgba(accent, 0.48);
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const avatarSize = 100;
  const hasAvatar = project.profile.visible;
  if (hasAvatar) {
    drawAvatar(ctx, x + 78, 0, avatarSize, project, avatarImage, accent, timeline, {
      ringWidth: 3.5,
    });
  }

  const btnW = project.followButton.visible ? 164 : 0;
  const textX = hasAvatar ? x + 150 : x + 36;
  const textMaxW = w - (hasAvatar ? 150 : 36) - (btnW ? btnW + 44 : 32);

  drawBannerTextStack(ctx, textX, 0, textMaxW, project, timeline, accent, {
    usernameScale: 0.88,
    glowUser: true,
  });

  if (project.followButton.visible) {
    drawFollowButton(ctx, x + w - btnW - 26, -26, btnW, 52, project, timeline, accent);
  }

  ctx.restore();
}

/** 2. Neon Green Follow Banner */
export function drawNeonGreen({
  ctx,
  project,
  timeline,
  avatarImage,
  accent,
  opacity,
}: TemplateDrawArgs): void {
  const w = 840;
  const h = 158;
  const x = -w / 2;
  const y = -h / 2;
  const r = 24;

  ctx.save();
  // Outer neon aura
  if (project.animation.effects.neonGlow) {
    ctx.save();
    drawRoundedRectPath(ctx, x, y, w, h, r);
    ctx.shadowColor = hexToRgba(accent, 0.72);
    ctx.shadowBlur = 34 * timeline.glowStrength;
    ctx.strokeStyle = hexToRgba(accent, 0.8);
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  drawRoundedRectPath(ctx, x, y, w, h, r);
  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, `rgba(11, 16, 14, ${opacity})`);
  bg.addColorStop(1, `rgba(16, 26, 20, ${opacity})`);
  ctx.fillStyle = bg;
  ctx.fill();

  // Inner radial glow wash
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, r);
  ctx.clip();
  const spotX = x + w * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(timeline.lightAngle)));
  const rad = ctx.createRadialGradient(spotX, 0, 10, spotX, 0, 320);
  rad.addColorStop(0, hexToRgba(accent, 0.22));
  rad.addColorStop(1, hexToRgba(accent, 0));
  ctx.fillStyle = rad;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  // Double neon stroke
  if (project.animation.effects.borderAnimation) {
    drawAnimatedBorderBeam(ctx, x, y, w, h, r, accent, timeline, 3);
  } else {
    drawRoundedRectPath(ctx, x, y, w, h, r);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.8;
    ctx.stroke();
  }

  drawRoundedRectPath(ctx, x + 7, y + 7, w - 14, h - 14, r - 5);
  ctx.strokeStyle = hexToRgba(accent, 0.28);
  ctx.lineWidth = 1;
  ctx.stroke();

  const hasAvatar = project.profile.visible;
  if (hasAvatar) {
    drawAvatar(ctx, x + 82, 0, 104, project, avatarImage, accent, timeline, {
      ringWidth: 4,
      drawRotatingHalo: true,
    });
  }

  const btnW = project.followButton.visible ? 168 : 0;
  const textX = hasAvatar ? x + 158 : x + 36;
  const textMaxW = w - (hasAvatar ? 158 : 36) - (btnW ? btnW + 46 : 36);

  drawBannerTextStack(ctx, textX, 0, textMaxW, project, timeline, accent, {
    usernameScale: 0.92,
    glowUser: true,
  });

  if (project.followButton.visible) {
    drawFollowButton(ctx, x + w - btnW - 28, -27, btnW, 54, project, timeline, accent);
  }
  ctx.restore();
}

/** 3. Modern Profile Reveal */
export function drawModernProfile({
  ctx,
  project,
  timeline,
  avatarImage,
  accent,
  opacity,
}: TemplateDrawArgs): void {
  const drawerProgress = staggerProgress(timeline, 0.14, 0.6);
  const fullW = 790;
  const h = 144;
  const avatarSize = 114;
  const drawerW = 140 + (fullW - 140) * drawerProgress;
  const leftEdge = -fullW / 2;

  ctx.save();

  // Concentric expanding ripple behind avatar during reveal
  if (timeline.enterRaw > 0 && timeline.enterRaw < 0.95) {
    ctx.save();
    const ringR = avatarSize * (0.55 + timeline.enterRaw * 0.48);
    ctx.beginPath();
    ctx.arc(leftEdge + 72, 0, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = hexToRgba(accent, (1 - timeline.enterRaw) * 0.7);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // Sliding nameplate drawer
  ctx.save();
  drawRoundedRectPath(ctx, leftEdge + 36, -h / 2 + 6, drawerW - 36, h - 12, h / 2);
  ctx.fillStyle = `rgba(18, 23, 28, ${opacity})`;
  if (project.animation.effects.neonGlow) {
    ctx.shadowColor = hexToRgba(accent, 0.35);
    ctx.shadowBlur = 22 * timeline.glowStrength;
  }
  ctx.fill();
  ctx.restore();

  if (project.animation.effects.borderAnimation) {
    drawAnimatedBorderBeam(ctx, leftEdge + 36, -h / 2 + 6, drawerW - 36, h - 12, (h - 12) / 2, accent, timeline, 2);
  } else {
    drawRoundedRectPath(ctx, leftEdge + 36, -h / 2 + 6, drawerW - 36, h - 12, (h - 12) / 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Clip text & CTA inside drawer expansion
  ctx.save();
  drawRoundedRectPath(ctx, leftEdge + 36, -h / 2 + 6, drawerW - 36, h - 12, (h - 12) / 2);
  ctx.clip();
  ctx.globalAlpha *= drawerProgress;

  const btnW = project.followButton.visible ? 158 : 0;
  const textX = project.profile.visible ? leftEdge + 150 : leftEdge + 68;
  const textMaxW = fullW - (project.profile.visible ? 150 : 68) - (btnW ? btnW + 46 : 36);

  drawBannerTextStack(ctx, textX, 0, textMaxW, project, timeline, accent, {
    usernameScale: 0.88,
  });

  if (project.followButton.visible) {
    drawFollowButton(ctx, leftEdge + fullW - btnW - 22, -25, btnW, 50, project, timeline, accent);
  }
  ctx.restore();

  // Avatar sits in front of the drawer
  if (project.profile.visible) {
    drawAvatar(ctx, leftEdge + 72, 0, avatarSize, project, avatarImage, accent, timeline, {
      ringWidth: 4,
      drawRotatingHalo: true,
    });
  }

  ctx.restore();
}

/** 4. Gaming HUD Follow Animation */
export function drawGamingHud({
  ctx,
  project,
  timeline,
  avatarImage,
  accent,
  opacity,
}: TemplateDrawArgs): void {
  const w = 840;
  const h = 164;
  const x = -w / 2;
  const y = -h / 2;

  ctx.save();
  // Chamfered tactical plate
  drawChamferedRectPath(ctx, x, y, w, h, 18);
  ctx.fillStyle = `rgba(11, 15, 19, ${opacity})`;
  if (project.animation.effects.neonGlow) {
    ctx.shadowColor = hexToRgba(accent, 0.35);
    ctx.shadowBlur = 24 * timeline.glowStrength;
  }
  ctx.fill();

  // Scanline & telemetry grid texture inside HUD
  ctx.save();
  drawChamferedRectPath(ctx, x, y, w, h, 18);
  ctx.clip();

  ctx.strokeStyle = hexToRgba(accent, 0.06);
  ctx.lineWidth = 1;
  for (let gx = x; gx < x + w; gx += 28) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }
  // Sweeping scanner beam
  const scanX = x + ((timeline.activeTime * 220) % (w + 180)) - 90;
  const scanGrad = ctx.createLinearGradient(scanX - 50, 0, scanX + 50, 0);
  scanGrad.addColorStop(0, hexToRgba(accent, 0));
  scanGrad.addColorStop(0.5, hexToRgba(accent, 0.14));
  scanGrad.addColorStop(1, hexToRgba(accent, 0));
  ctx.fillStyle = scanGrad;
  ctx.fillRect(scanX - 50, y, 100, h);

  // Top telemetry header bar
  ctx.fillStyle = hexToRgba(accent, 0.14);
  ctx.fillRect(x, y, w, 24);
  ctx.font = '700 10px "JetBrains Mono", monospace';
  ctx.fillStyle = accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SYS // KICK STREAM HUD [ALPHA-CLEAN]', x + 22, y + 12);
  ctx.textAlign = 'right';
  ctx.fillText('LIVE LINK ACTIVE', x + w - 22, y + 12);
  ctx.restore();

  // Corner reticle brackets
  const bLen = 20;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  const corners = [
    [x, y + bLen, x, y, x + bLen, y],
    [x + w - bLen, y, x + w, y, x + w, y + bLen],
    [x, y + h - bLen, x, y + h, x + bLen, y + h],
    [x + w - bLen, y + h, x + w, y + h, x + w, y + h - bLen],
  ];
  for (const [x1, y1, x2, y2, x3, y3] of corners) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();
  }

  if (project.animation.effects.borderAnimation) {
    drawAnimatedBorderBeam(ctx, x, y, w, h, 10, accent, timeline, 1.8);
  }

  const hasAvatar = project.profile.visible;
  if (hasAvatar) {
    drawAvatar(ctx, x + 78, 10, 96, project, avatarImage, accent, timeline, {
      ringWidth: 3,
      squareRadius: 12,
    });
  }

  const btnW = project.followButton.visible ? 158 : 0;
  const textX = hasAvatar ? x + 148 : x + 32;
  const textMaxW = w - (hasAvatar ? 148 : 32) - (btnW ? btnW + 44 : 32);

  drawBannerTextStack(ctx, textX, 6, textMaxW, project, timeline, accent, {
    usernameScale: 0.85,
    compact: true,
    glowUser: true,
  });

  // Bottom segmented XP progress bar
  const segCount = 14;
  const barX = textX;
  const barY = y + h - 16;
  const barW = Math.min(340, textMaxW);
  const segGap = 4;
  const segW = (barW - segGap * (segCount - 1)) / segCount;
  const filledSegs = Math.round(segCount * (0.45 + 0.55 * timeline.counterProgress));
  for (let i = 0; i < segCount; i++) {
    ctx.fillStyle = i < filledSegs ? accent : 'rgba(255,255,255,0.12)';
    ctx.fillRect(barX + i * (segW + segGap), barY, segW, 5);
  }

  if (project.followButton.visible) {
    drawFollowButton(ctx, x + w - btnW - 24, -14, btnW, 48, project, timeline, accent);
  }
  ctx.restore();
}

/** 5. Minimal Follow Notification */
export function drawMinimalNotification({
  ctx,
  project,
  timeline,
  avatarImage,
  accent,
  opacity,
}: TemplateDrawArgs): void {
  const w = 720;
  const h = 122;
  const x = -w / 2;
  const y = -h / 2;

  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, 16);
  ctx.fillStyle = `rgba(19, 24, 28, ${opacity})`;
  if (project.animation.effects.neonGlow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 24;
  }
  ctx.fill();

  // Crisp subtle border
  drawRoundedRectPath(ctx, x, y, w, h, 16);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Animated vertical accent indicator
  const barH = (h - 32) * staggerProgress(timeline, 0.04, 0.45);
  drawRoundedRectPath(ctx, x + 14, -barH / 2, 4, barH, 2);
  ctx.fillStyle = accent;
  ctx.fill();

  const hasAvatar = project.profile.visible;
  if (hasAvatar) {
    drawAvatar(ctx, x + 74, 0, 74, project, avatarImage, accent, timeline, {
      ringWidth: 2,
    });
  }

  const btnW = project.followButton.visible ? 140 : 0;
  const textX = hasAvatar ? x + 132 : x + 36;
  const textMaxW = w - (hasAvatar ? 132 : 36) - (btnW ? btnW + 38 : 28);

  drawBannerTextStack(ctx, textX, 0, textMaxW, project, timeline, accent, {
    usernameScale: 0.8,
    compact: true,
  });

  if (project.followButton.visible) {
    drawFollowButton(ctx, x + w - btnW - 22, -21, btnW, 42, project, timeline, accent);
  }
  ctx.restore();
}

/** 6. Glowing Username Reveal */
export function drawGlowingUsername({
  ctx,
  project,
  timeline,
  avatarImage,
  accent,
  opacity,
}: TemplateDrawArgs): void {
  const w = 840;
  const h = 166;
  const x = -w / 2;
  const y = -h / 2;

  ctx.save();
  // Floating sleek dark plate with open glowing aesthetic
  drawRoundedRectPath(ctx, x, y + 14, w, h - 28, 22);
  const bg = ctx.createLinearGradient(x, 0, x + w, 0);
  bg.addColorStop(0, `rgba(14, 19, 23, ${opacity * 0.96})`);
  bg.addColorStop(0.75, `rgba(18, 24, 29, ${opacity * 0.88})`);
  bg.addColorStop(1, `rgba(14, 19, 23, ${opacity * 0.68})`);
  ctx.fillStyle = bg;
  ctx.fill();

  // Horizontal laser light flare under username
  const flareW = w * 0.68 * timeline.textReveal;
  if (flareW > 6) {
    ctx.save();
    const flareGrad = ctx.createLinearGradient(x + 150, 0, x + 150 + flareW, 0);
    flareGrad.addColorStop(0, hexToRgba(accent, 0));
    flareGrad.addColorStop(0.4, hexToRgba(accent, 0.9));
    flareGrad.addColorStop(0.8, '#FFFFFF');
    flareGrad.addColorStop(1, hexToRgba(accent, 0));
    ctx.fillStyle = flareGrad;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 18;
    ctx.fillRect(x + 150, 18, flareW, 3);
    ctx.restore();
  }

  if (project.animation.effects.borderAnimation) {
    drawAnimatedBorderBeam(ctx, x, y + 14, w, h - 28, 22, accent, timeline, 2);
  } else {
    drawRoundedRectPath(ctx, x, y + 14, w, h - 28, 22);
    ctx.strokeStyle = hexToRgba(accent, 0.35);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  const hasAvatar = project.profile.visible;
  if (hasAvatar) {
    drawAvatar(ctx, x + 84, 0, 110, project, avatarImage, accent, timeline, {
      ringWidth: 3.5,
      drawRotatingHalo: true,
    });
  }

  const btnW = project.followButton.visible ? 160 : 0;
  const textX = hasAvatar ? x + 162 : x + 40;
  const textMaxW = w - (hasAvatar ? 162 : 40) - (btnW ? btnW + 46 : 36);

  drawBannerTextStack(ctx, textX, 0, textMaxW, project, timeline, accent, {
    usernameScale: 1.0,
    glowUser: true,
  });

  if (project.followButton.visible) {
    drawFollowButton(ctx, x + w - btnW - 26, -24, btnW, 48, project, timeline, accent);
  }
  ctx.restore();
}
