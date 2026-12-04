import type {
  ButtonShape,
  OverlayProject,
} from '../types/overlay';
import type { TimelineState } from './timeline';
import { formatFollowerNumber } from '../utils/imageUtils';

export interface RenderMetrics {
  /** Uniform scale from 1280x720 design coordinates into target canvas */
  unitScale: number;
  centerX: number;
  centerY: number;
}

export function computeRenderMetrics(
  canvasW: number,
  canvasH: number,
  project: OverlayProject,
  preferCompactSquare = false
): RenderMetrics {
  const aspect = canvasW / Math.max(1, canvasH);
  // Fit generously in both 16:9 (1920x1080, 1280x720) and 1:1 (1080x1080)
  const refW = preferCompactSquare && aspect < 1.25 ? 760 : aspect < 1.2 ? 960 : 1280;
  const refH = preferCompactSquare && aspect < 1.25 ? 760 : aspect < 1.2 ? 960 : 720;
  const baseScale = Math.min(canvasW / refW, canvasH / refH);
  const unitScale = baseScale * (project.appearance.scale || 1);

  const centerX = canvasW * (0.5 + (project.appearance.positionX || 0) * 0.6);
  const centerY = canvasH * (0.5 + (project.appearance.positionY || 0) * 0.6);

  return { unitScale, centerX, centerY };
}

export function hexToRgba(hex: string, alpha: number): string {
  const cleaned = hex.replace('#', '').trim();
  let r = 83;
  let g = 252;
  let b = 24;
  if (cleaned.length === 3) {
    r = parseInt(cleaned[0] + cleaned[0], 16);
    g = parseInt(cleaned[1] + cleaned[1], 16);
    b = parseInt(cleaned[2] + cleaned[2], 16);
  } else if (cleaned.length >= 6) {
    r = parseInt(cleaned.slice(0, 2), 16);
    g = parseInt(cleaned.slice(2, 4), 16);
    b = parseInt(cleaned.slice(4, 6), 16);
  }
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(83, 252, 24, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | [number, number, number, number]
): void {
  const radii = Array.isArray(r) ? r : [r, r, r, r];
  const [tl, tr, br, bl] = radii.map((v) => Math.max(0, Math.min(v, Math.min(w, h) / 2)));
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

export function drawChamferedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number
): void {
  const c = Math.max(0, Math.min(cut, Math.min(w, h) * 0.4));
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

export function drawSkewedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  skewPx: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + skewPx, y);
  ctx.lineTo(x + w + skewPx, y);
  ctx.lineTo(x + w - skewPx, y + h);
  ctx.lineTo(x - skewPx, y + h);
  ctx.closePath();
}

export function getDisplayUsername(project: OverlayProject): string {
  const raw = project.username.text.trim() || 'Streamer';
  return project.username.uppercase ? raw.toUpperCase() : raw;
}

export function getDisplayFollowerText(
  project: OverlayProject,
  timeline: TimelineState,
  bonusDelta = 0
): string {
  const target = Math.max(0, project.followers.count + bonusDelta);
  const current =
    project.followers.animateCountUp && project.animation.effects.counterAnimation
      ? Math.round(target * timeline.counterProgress)
      : target;
  const formatted = formatFollowerNumber(current, project.followers.commaFormat);
  const label = project.followers.label.trim();
  return label ? `${formatted} ${label}` : formatted;
}

export function drawAvatar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  project: OverlayProject,
  avatarImage: HTMLImageElement | null,
  accent: string,
  timeline: TimelineState,
  options?: {
    ringWidth?: number;
    drawRotatingHalo?: boolean;
    squareRadius?: number;
  }
): void {
  if (!project.profile.visible) return;
  const half = size / 2;
  const ringWidth = options?.ringWidth ?? 3.5;
  const isCircle = project.profile.cropShape === 'circle';
  const cornerRadius = isCircle ? half : options?.squareRadius ?? size * 0.16;

  ctx.save();

  // Optional rotating light halo around avatar
  if ((options?.drawRotatingHalo || project.animation.effects.rotatingLight) && ringWidth > 0) {
    ctx.save();
    ctx.beginPath();
    if (isCircle) {
      ctx.arc(cx, cy, half + ringWidth * 1.4, 0, Math.PI * 2);
    } else {
      drawRoundedRectPath(
        ctx,
        cx - half - ringWidth * 1.4,
        cy - half - ringWidth * 1.4,
        size + ringWidth * 2.8,
        size + ringWidth * 2.8,
        cornerRadius + 4
      );
    }
    const grad = ctx.createConicGradient(timeline.lightAngle, cx, cy);
    grad.addColorStop(0, hexToRgba(accent, 0.95));
    grad.addColorStop(0.25, hexToRgba(accent, 0.08));
    grad.addColorStop(0.5, hexToRgba('#FFFFFF', 0.6));
    grad.addColorStop(0.75, hexToRgba(accent, 0.08));
    grad.addColorStop(1, hexToRgba(accent, 0.95));
    ctx.lineWidth = ringWidth * 1.35;
    ctx.strokeStyle = grad;
    if (project.animation.effects.neonGlow) {
      ctx.shadowColor = hexToRgba(accent, 0.75);
      ctx.shadowBlur = 16 * timeline.glowStrength;
    }
    ctx.stroke();
    ctx.restore();
  }

  // Clip path for avatar image
  ctx.save();
  if (isCircle) {
    ctx.beginPath();
    ctx.arc(cx, cy, half, 0, Math.PI * 2);
    ctx.closePath();
  } else {
    drawRoundedRectPath(ctx, cx - half, cy - half, size, size, cornerRadius);
  }
  ctx.clip();

  if (avatarImage && avatarImage.complete && avatarImage.naturalWidth > 0) {
    // Subtle dark glass backing only if transparent PNG sits on empty area
    ctx.fillStyle = 'rgba(14, 19, 23, 0.35)';
    ctx.fillRect(cx - half, cy - half, size, size);

    const imgW = avatarImage.naturalWidth;
    const imgH = avatarImage.naturalHeight;
    const coverScale = Math.max(size / imgW, size / imgH);
    const zoom = Math.max(0.5, Math.min(3.5, project.profile.zoom || 1));
    const drawW = imgW * coverScale * zoom;
    const drawH = imgH * coverScale * zoom;
    const panX = ((project.profile.offsetX || 0) / 100) * half;
    const panY = ((project.profile.offsetY || 0) / 100) * half;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(avatarImage, cx - drawW / 2 + panX, cy - drawH / 2 + panY, drawW, drawH);
  } else {
    // Sleek original monogram emblem fallback
    const bg = ctx.createLinearGradient(cx - half, cy - half, cx + half, cy + half);
    bg.addColorStop(0, '#182229');
    bg.addColorStop(1, '#0C1115');
    ctx.fillStyle = bg;
    ctx.fillRect(cx - half, cy - half, size, size);

    // Subtle geometric accent arc
    ctx.strokeStyle = hexToRgba(accent, 0.35);
    ctx.lineWidth = Math.max(2, size * 0.04);
    ctx.beginPath();
    ctx.arc(cx, cy, half * 0.72, -0.6, Math.PI * 1.1);
    ctx.stroke();

    const name = (project.username.text.trim() || 'SFX').replace(/[^a-zA-Z0-9]/g, '');
    const initials = (name.slice(0, 2) || 'KX').toUpperCase();
    ctx.fillStyle = accent;
    ctx.font = `800 ${Math.round(size * 0.36)}px "Chakra Petch", "Space Grotesk", "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, cx, cy + size * 0.02);
  }
  ctx.restore();

  // Crisp outer rim stroke
  if (ringWidth > 0) {
    ctx.save();
    if (isCircle) {
      ctx.beginPath();
      ctx.arc(cx, cy, half, 0, Math.PI * 2);
    } else {
      drawRoundedRectPath(ctx, cx - half, cy - half, size, size, cornerRadius);
    }
    ctx.lineWidth = ringWidth;
    ctx.strokeStyle = accent;
    if (project.animation.effects.neonGlow) {
      ctx.shadowColor = hexToRgba(accent, 0.8);
      ctx.shadowBlur = 12 * timeline.glowStrength;
    }
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function drawKickBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  accent: string
): void {
  ctx.save();
  drawRoundedRectPath(ctx, x, y, size, size, size * 0.22);
  ctx.fillStyle = accent;
  ctx.fill();

  // Crisp blocky K glyph
  const p = size * 0.22;
  const w = size - p * 2;
  const h = size - p * 2;
  ctx.fillStyle = '#090B0D';
  ctx.beginPath();
  ctx.rect(x + p, y + p, w * 0.3, h);
  ctx.rect(x + p + w * 0.36, y + p + h * 0.34, w * 0.28, h * 0.32);
  ctx.rect(x + p + w * 0.64, y + p, w * 0.36, h * 0.34);
  ctx.rect(x + p + w * 0.64, y + p + h * 0.66, w * 0.36, h * 0.34);
  ctx.fill();
  ctx.restore();
}

export function drawFollowButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  project: OverlayProject,
  timeline: TimelineState,
  accent: string,
  options?: {
    pressScale?: number;
    rippleProgress?: number;
  }
): void {
  if (!project.followButton.visible) return;
  const label = (project.followButton.text.trim() || 'FOLLOW').toUpperCase();
  const shape: ButtonShape = project.followButton.shape;
  const radius = shape === 'pill' ? h / 2 : shape === 'rounded' ? 10 : 3;

  const pulseScale =
    project.followButton.pulse && project.animation.effects.pulseEffect
      ? 1 + 0.045 * timeline.pulse
      : project.followButton.pulse
        ? 1 + 0.03 * Math.sin(timeline.activeTime * 4)
        : 1;

  const totalScale = pulseScale * (options?.pressScale ?? 1);
  const cx = x + w / 2;
  const cy = y + h / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(totalScale, totalScale);
  ctx.translate(-cx, -cy);

  // Shockwave ripple if triggered (used by interactive templates)
  if (options?.rippleProgress && options.rippleProgress > 0 && options.rippleProgress < 1) {
    const rp = options.rippleProgress;
    const expand = rp * 26;
    ctx.save();
    drawRoundedRectPath(ctx, x - expand, y - expand * 0.6, w + expand * 2, h + expand * 1.2, radius + expand * 0.5);
    ctx.strokeStyle = hexToRgba(accent, (1 - rp) * 0.85);
    ctx.lineWidth = 3 * (1 - rp) + 1;
    ctx.stroke();
    ctx.restore();
  }

  // Button glow
  if (project.followButton.glow) {
    ctx.save();
    drawRoundedRectPath(ctx, x, y, w, h, radius);
    ctx.shadowColor = hexToRgba(accent, 0.78);
    ctx.shadowBlur = project.animation.effects.neonGlow ? 20 + 8 * timeline.pulse : 14;
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.restore();
  }

  // Button gradient surface
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, accent);
  grad.addColorStop(1, '#3FD60E');
  ctx.fillStyle = grad;
  ctx.fill();

  // Specular highlight sheen sweep
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();
  const sheenPhase = (timeline.activeTime * 0.55) % 1.8;
  if (sheenPhase < 1) {
    const sx = x - w * 0.4 + sheenPhase * w * 1.8;
    const sheen = ctx.createLinearGradient(sx, y, sx + w * 0.32, y + h);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.42)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();

  // Button text
  ctx.fillStyle = '#080B0D';
  const fontSize = Math.max(13, Math.min(22, Math.round(h * 0.42)));
  ctx.font = `800 ${fontSize}px "Chakra Petch", "Space Grotesk", "Inter", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 1, w - 20);

  ctx.restore();
}

export function drawAnimatedBorderBeam(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  accent: string,
  timeline: TimelineState,
  lineWidth = 2.5
): void {
  if (!timeline || w <= 0 || h <= 0) return;
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const angle = timeline.borderCycle * Math.PI * 2;
  const grad = ctx.createConicGradient(angle, cx, cy);
  grad.addColorStop(0, hexToRgba(accent, 0.14));
  grad.addColorStop(0.18, hexToRgba(accent, 0.95));
  grad.addColorStop(0.26, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.35, hexToRgba(accent, 0.25));
  grad.addColorStop(0.68, hexToRgba(accent, 0.12));
  grad.addColorStop(0.84, hexToRgba(accent, 0.72));
  grad.addColorStop(1, hexToRgba(accent, 0.14));

  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = grad;
  ctx.stroke();
  ctx.restore();
}

export function drawMaskedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  revealProgress: number,
  font: string,
  color: string,
  align: CanvasTextAlign = 'left',
  glow?: { color: string; blur: number }
): void {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';

  const metrics = ctx.measureText(text);
  const measuredW = Math.min(maxWidth, metrics.width + 18);

  if (revealProgress < 0.999) {
    const clipX =
      align === 'center'
        ? x - measuredW / 2
        : align === 'right'
          ? x - measuredW
          : x - 6;
    ctx.beginPath();
    ctx.rect(clipX, y - 60, measuredW * Math.max(0.01, revealProgress) + 12, 120);
    ctx.clip();
  }

  if (glow && glow.blur > 0) {
    ctx.shadowColor = glow.color;
    ctx.shadowBlur = glow.blur;
  }

  ctx.fillStyle = color;
  ctx.fillText(text, x, y, maxWidth);
  ctx.restore();
}

export function getUsernameFont(project: OverlayProject, scaleFactor = 1): string {
  const weight = project.username.bold ? '800' : '600';
  const px = Math.round((project.username.fontSize || 42) * scaleFactor);
  return `${weight} ${px}px "Space Grotesk", "Chakra Petch", "Inter", sans-serif`;
}
