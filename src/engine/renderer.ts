import type { OverlayProject, TemplateId } from '../types/overlay';
import { computeRenderMetrics } from './canvasPrimitives';
import { computeTimelineState } from './timeline';
import {
  drawGamingHud,
  drawGlowingUsername,
  drawKickClassic,
  drawMinimalNotification,
  drawModernProfile,
  drawNeonGreen,
  type TemplateDrawArgs,
} from './templates/bannerTemplates';
import {
  drawAnimatedCounter,
  drawCyberpunkKick,
  drawEsportsBanner,
  drawFollowButtonShowcase,
  drawGlassmorphismCard,
  drawIdentityReveal,
} from './templates/cardAndRevealTemplates';

type TemplateDrawer = (args: TemplateDrawArgs) => void;

const TEMPLATE_DRAWERS: Record<TemplateId, TemplateDrawer> = {
  'kick-classic': drawKickClassic,
  'neon-green': drawNeonGreen,
  'modern-profile': drawModernProfile,
  'gaming-hud': drawGamingHud,
  'minimal-notification': drawMinimalNotification,
  'glowing-username': drawGlowingUsername,
  'animated-counter': drawAnimatedCounter,
  'cyberpunk-kick': drawCyberpunkKick,
  'glassmorphism-card': drawGlassmorphismCard,
  'esports-banner': drawEsportsBanner,
  'follow-button': drawFollowButtonShowcase,
  'identity-reveal': drawIdentityReveal,
};

const COMPACT_CARD_TEMPLATES = new Set<TemplateId>([
  'glassmorphism-card',
  'identity-reveal',
]);

/**
 * Deterministic single source of truth for BOTH Live Preview and Export Engine.
 * Always clears the canvas to full RGBA(0, 0, 0, 0) transparency before drawing.
 */
export function renderOverlayFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: OverlayProject,
  timeSeconds: number,
  avatarImage: HTMLImageElement | null
): void {
  // CRITICAL: clear to pure transparent alpha=0 (never fill background!)
  ctx.clearRect(0, 0, width, height);

  const timeline = computeTimelineState(
    project.animation,
    timeSeconds,
    project.alternating
  );
  if (timeline.masterAlpha <= 0.002) {
    return;
  }

  const isCompactCard = COMPACT_CARD_TEMPLATES.has(project.templateId);
  const metrics = computeRenderMetrics(width, height, project, isCompactCard);
  const accent = project.appearance.accentColor || '#53FC18';
  const opacity = Math.max(0.4, Math.min(1, project.appearance.cardOpacity ?? 0.94));

  const draw = TEMPLATE_DRAWERS[project.templateId] ?? drawKickClassic;

  ctx.save();
  ctx.globalAlpha = timeline.masterAlpha;
  ctx.translate(
    metrics.centerX + timeline.translateX * metrics.unitScale,
    metrics.centerY + timeline.translateY * metrics.unitScale
  );
  ctx.scale(metrics.unitScale * timeline.scale, metrics.unitScale * timeline.scale);

  draw({
    ctx,
    project,
    timeline,
    avatarImage,
    accent,
    opacity,
  });

  ctx.restore();
}
