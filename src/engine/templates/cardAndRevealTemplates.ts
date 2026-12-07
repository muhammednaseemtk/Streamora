import {
  drawAnimatedBorderBeam,
  drawAvatar,
  drawChamferedRectPath,
  drawCtaButtons,
  drawKickBadge,
  drawRoundedRectPath,
  drawSkewedRectPath,
  getDisplayFollowerText,
  hexToRgba,
} from '../canvasPrimitives';
import { clamp, easeOutBack, easeOutCubic, staggerProgress } from '../timeline';
import { drawUsernameElement } from '../usernamePlacement';
import type { TemplateDrawArgs } from './bannerTemplates';

/** 7. Animated Follower Counter */
export function drawAnimatedCounter({
  ctx,
  project,
  timeline,
  avatarImage,
  accent,
  opacity,
}: TemplateDrawArgs): void {
  const w = 780;
  const h = 176;
  const x = -w / 2;
  const y = -h / 2;

  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, 26);
  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, `rgba(17, 23, 27, ${opacity})`);
  bg.addColorStop(1, `rgba(11, 14, 17, ${opacity})`);
  ctx.fillStyle = bg;
  if (project.animation.effects.neonGlow) {
    ctx.shadowColor = hexToRgba(accent, 0.36);
    ctx.shadowBlur = 26 * timeline.glowStrength;
  }
  ctx.fill();

  if (project.animation.effects.borderAnimation) {
    drawAnimatedBorderBeam(ctx, x, y, w, h, 26, accent, timeline, 2.4);
  } else {
    drawRoundedRectPath(ctx, x, y, w, h, 26);
    ctx.strokeStyle = hexToRgba(accent, 0.45);
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const avatarCx = x + 92;
  const hasAvatar = project.profile.visible;
  if (hasAvatar) {
    // Outer milestone progress arc around avatar
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarCx, 0, 62, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * timeline.counterProgress);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    if (project.animation.effects.neonGlow) {
      ctx.shadowColor = accent;
      ctx.shadowBlur = 12;
    }
    ctx.stroke();
    ctx.restore();

    drawAvatar(ctx, avatarCx, 0, 96, project, avatarImage, accent, timeline, {
      ringWidth: 2.5,
    });
  }

  const cta = drawCtaButtons(ctx, project, timeline, accent, {
    anchorX: x + w - 26,
    centerY: 0,
    followW: 158,
    followH: 50,
    align: 'right',
  });
  const textX = hasAvatar ? x + 178 : x + 42;
  const maxW = Math.max(
    120,
    w - (hasAvatar ? 178 : 42) - (cta.totalWidth ? cta.totalWidth + 46 : 36)
  );

  // Username + title row
  if (project.details.showTitle && project.details.title.trim()) {
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(project.details.title.toUpperCase(), textX, -48, maxW);
  }

  // Prominent rising follower counter
  if (project.followers.visible) {
    const counterText = getDisplayFollowerText(project, timeline);
    ctx.save();
    ctx.font = '800 34px "JetBrains Mono", "Space Grotesk", monospace';
    ctx.fillStyle = accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (project.animation.effects.neonGlow) {
      ctx.shadowColor = hexToRgba(accent, 0.55);
      ctx.shadowBlur = 14;
    }
    ctx.fillText(counterText, textX, 20, maxW);
    ctx.restore();
  }

  // Subtitle / social strip
  if (project.details.showSubtitle || project.details.showSocial) {
    const metaParts = [
      project.details.showSubtitle ? project.details.subtitle : '',
      project.details.showSocial ? project.details.socialUsername : '',
    ].filter(Boolean);
    if (metaParts.length > 0) {
      ctx.font = '500 13px "Inter", sans-serif';
      ctx.fillStyle = '#9BA8B4';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(metaParts.join('  •  '), textX, 54, maxW);
    }
  }

  drawUsernameElement(ctx, project, timeline, accent, {
    defaultMaxWidthOverride: project.subscribeButton?.enabled ? maxW : undefined,
  });

  ctx.restore();
}

/** 8. Cyberpunk Kick Banner */
export function drawCyberpunkKick({
  ctx,
  project,
  timeline,
  avatarImage,
  accent,
  opacity,
}: TemplateDrawArgs): void {
  const w = 830;
  const h = 156;
  const x = -w / 2;
  const y = -h / 2;
  const cyberCyan = '#00F0FF';

  // Micro chromatic jitter during early reveal
  const glitchActive = timeline.enterRaw > 0.05 && timeline.enterRaw < 0.75;
  const jitter = glitchActive ? Math.sin(timeline.activeTime * 55) * 4 * (1 - timeline.enterRaw) : 0;

  ctx.save();
  // Cyan chromatic shadow slice
  if (glitchActive || project.animation.effects.neonGlow) {
    ctx.save();
    drawSkewedRectPath(ctx, x + 5 + jitter, y + 3, w, h, 18);
    ctx.strokeStyle = hexToRgba(cyberCyan, 0.55);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Skewed dark cyber frame
  drawSkewedRectPath(ctx, x, y, w, h, 18);
  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, `rgba(14, 17, 23, ${opacity})`);
  bg.addColorStop(0.65, `rgba(18, 22, 28, ${opacity})`);
  bg.addColorStop(1, `rgba(11, 13, 18, ${opacity})`);
  ctx.fillStyle = bg;
  ctx.fill();

  // Hazard stripe corner clip
  ctx.save();
  drawSkewedRectPath(ctx, x, y, w, h, 18);
  ctx.clip();
  ctx.fillStyle = hexToRgba(accent, 0.16);
  for (let i = -30; i < 120; i += 18) {
    ctx.beginPath();
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i + 8, y);
    ctx.lineTo(x + i - 16, y + 26);
    ctx.lineTo(x + i - 24, y + 26);
    ctx.closePath();
    ctx.fill();
  }
  // Bottom cyber accent rail
  ctx.fillStyle = accent;
  ctx.fillRect(x - 20, y + h - 5, w * 0.55, 5);
  ctx.fillStyle = cyberCyan;
  ctx.fillRect(x - 20 + w * 0.57, y + h - 5, w * 0.25, 5);
  ctx.restore();

  drawSkewedRectPath(ctx, x, y, w, h, 18);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.4;
  if (project.animation.effects.neonGlow) {
    ctx.shadowColor = hexToRgba(accent, 0.7);
    ctx.shadowBlur = 18 * timeline.glowStrength;
  }
  ctx.stroke();

  const hasAvatar = project.profile.visible;
  if (hasAvatar) {
    drawAvatar(ctx, x + 84, 0, 102, project, avatarImage, accent, timeline, {
      ringWidth: 3.5,
      squareRadius: 8,
    });
  }

  const cta = drawCtaButtons(ctx, project, timeline, accent, {
    anchorX: x + w - 34,
    centerY: 0,
    followW: 162,
    followH: 50,
    align: 'right',
  });
  const textX = hasAvatar ? x + 156 + jitter * 0.5 : x + 46;
  const maxW = Math.max(
    120,
    w - (hasAvatar ? 156 : 46) - (cta.totalWidth ? cta.totalWidth + 52 : 40)
  );

  if (project.details.showTitle && project.details.title.trim()) {
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillStyle = cyberCyan;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`> ${project.details.title.toUpperCase()}`, textX, -42, maxW);
  }

  if (project.details.showSubtitle && project.details.subtitle.trim()) {
    ctx.font = '500 13px "Inter", sans-serif';
    ctx.fillStyle = '#AAB8C5';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(project.details.subtitle, textX, 22, maxW);
  }

  if (project.followers.visible || project.details.showSocial) {
    const parts: string[] = [];
    if (project.followers.visible) parts.push(getDisplayFollowerText(project, timeline));
    if (project.details.showSocial && project.details.socialUsername.trim()) {
      parts.push(project.details.socialUsername);
    }
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.fillStyle = accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(parts.join('  //  '), textX, 46, maxW);
  }

  drawUsernameElement(ctx, project, timeline, accent, {
    glow: { color: hexToRgba(accent, 0.65), blur: 14 },
    jitterX: hasAvatar ? jitter * 0.5 : 0,
    defaultMaxWidthOverride: project.subscribeButton?.enabled ? maxW : undefined,
  });

  ctx.restore();
}

/** 9. Glassmorphism Profile Card */
export function drawGlassmorphismCard({
  ctx,
  project,
  timeline,
  avatarImage,
  accent,
  opacity,
}: TemplateDrawArgs): void {
  const w = 440;
  const h = 470;
  const x = -w / 2;
  const y = -h / 2;
  const r = 30;

  ctx.save();
  // Soft ambient halo behind glass card
  if (project.animation.effects.neonGlow) {
    ctx.save();
    drawRoundedRectPath(ctx, x, y, w, h, r);
    ctx.shadowColor = hexToRgba(accent, 0.34);
    ctx.shadowBlur = 32 * timeline.glowStrength;
    ctx.fillStyle = `rgba(18, 24, 29, ${opacity * 0.78})`;
    ctx.fill();
    ctx.restore();
  }

  // Frosted dark glass body
  drawRoundedRectPath(ctx, x, y, w, h, r);
  const glass = ctx.createLinearGradient(x, y, x + w, y + h);
  glass.addColorStop(0, `rgba(34, 42, 49, ${opacity * 0.82})`);
  glass.addColorStop(0.5, `rgba(20, 25, 29, ${opacity * 0.86})`);
  glass.addColorStop(1, `rgba(12, 16, 20, ${opacity * 0.92})`);
  ctx.fillStyle = glass;
  ctx.fill();

  // Diagonal specular glass sheen
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, r);
  ctx.clip();
  const sweep = -w + ((timeline.activeTime * 190) % (w * 3.2));
  const sheen = ctx.createLinearGradient(x + sweep, y, x + sweep + 140, y + h);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.09)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);

  // Subtle top accent glow orb inside card
  const orb = ctx.createRadialGradient(0, y + 30, 8, 0, y + 30, 210);
  orb.addColorStop(0, hexToRgba(accent, 0.24));
  orb.addColorStop(1, hexToRgba(accent, 0));
  ctx.fillStyle = orb;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  if (project.animation.effects.borderAnimation) {
    drawAnimatedBorderBeam(ctx, x, y, w, h, r, accent, timeline, 2);
  } else {
    drawRoundedRectPath(ctx, x, y, w, h, r);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  let curY = y + 42;
  if (project.details.showTitle && project.details.title.trim()) {
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(project.details.title.toUpperCase(), 0, curY, w - 48);
    curY += 24;
  }

  if (project.profile.visible) {
    const avatarCenterY = curY + 62;
    drawAvatar(ctx, 0, avatarCenterY, 122, project, avatarImage, accent, timeline, {
      ringWidth: 3.5,
      drawRotatingHalo: true,
    });
    if (project.details.showKickBadge) {
      drawKickBadge(ctx, 34, avatarCenterY + 32, 28, accent, { shadow: true });
    }
    curY = avatarCenterY + 94;
  } else {
    curY += 22;
  }

  if (project.username.visible) {
    curY += 36;
  }

  if (project.details.showSubtitle && project.details.subtitle.trim()) {
    ctx.font = '500 14px "Inter", sans-serif';
    ctx.fillStyle = '#A4B1BC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(project.details.subtitle, 0, curY, w - 56);
    curY += 28;
  }

  if (project.followers.visible) {
    drawRoundedRectPath(ctx, -135, curY - 14, 270, 36, 18);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
    ctx.strokeStyle = hexToRgba(accent, 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillStyle = '#F2F6FA';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getDisplayFollowerText(project, timeline), 0, curY + 4, 240);
    curY += 42;
  }

  if (project.details.showSocial && project.details.socialUsername.trim()) {
    ctx.font = '600 13px "Inter", sans-serif';
    ctx.fillStyle = hexToRgba(accent, 0.9);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(project.details.socialUsername, 0, curY, w - 60);
  }

  drawCtaButtons(ctx, project, timeline, accent, {
    anchorX: 0,
    centerY: y + h - 51,
    followW: 240,
    followH: 50,
    align: 'center',
    maxGroupWidth: w - 48,
  });

  drawUsernameElement(ctx, project, timeline, accent);

  ctx.restore();
}

/** 10. Professional Esports Banner */
export function drawEsportsBanner({
  ctx,
  project,
  timeline,
  avatarImage,
  accent,
  opacity,
}: TemplateDrawArgs): void {
  const w = 880;
  const h = 158;
  const x = -w / 2;
  const y = -h / 2;

  ctx.save();
  // Left & right angled championship wings
  drawChamferedRectPath(ctx, x, y, w, h, 26);
  const bg = ctx.createLinearGradient(x, y, x + w, y);
  bg.addColorStop(0, `rgba(10, 13, 16, ${opacity})`);
  bg.addColorStop(0.5, `rgba(21, 27, 32, ${opacity})`);
  bg.addColorStop(1, `rgba(10, 13, 16, ${opacity})`);
  ctx.fillStyle = bg;
  if (project.animation.effects.neonGlow) {
    ctx.shadowColor = hexToRgba(accent, 0.36);
    ctx.shadowBlur = 24 * timeline.glowStrength;
  }
  ctx.fill();

  // Animated racing chevrons inside wings
  ctx.save();
  drawChamferedRectPath(ctx, x, y, w, h, 26);
  ctx.clip();
  const chevronShift = (timeline.activeTime * 48) % 36;
  ctx.fillStyle = hexToRgba(accent, 0.14);
  for (let i = -36; i < 120; i += 36) {
    const cx = x + i + chevronShift;
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx + 14, y);
    ctx.lineTo(cx + 34, y + h / 2);
    ctx.lineTo(cx + 14, y + h);
    ctx.lineTo(cx, y + h);
    ctx.lineTo(cx + 20, y + h / 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  if (project.animation.effects.borderAnimation) {
    drawAnimatedBorderBeam(ctx, x, y, w, h, 16, accent, timeline, 2.5);
  } else {
    drawChamferedRectPath(ctx, x, y, w, h, 26);
    ctx.strokeStyle = hexToRgba(accent, 0.55);
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const hasAvatar = project.profile.visible;
  if (hasAvatar) {
    drawAvatar(ctx, x + 98, 0, 108, project, avatarImage, accent, timeline, {
      ringWidth: 4,
      squareRadius: 12,
    });
  }

  const cta = drawCtaButtons(ctx, project, timeline, accent, {
    anchorX: x + w - 34,
    centerY: 0,
    followW: 170,
    followH: 52,
    align: 'right',
  });
  const textX = hasAvatar ? x + 178 : x + 52;
  const maxW = Math.max(
    120,
    w - (hasAvatar ? 178 : 52) - (cta.totalWidth ? cta.totalWidth + 58 : 42)
  );

  if (project.details.showTitle && project.details.title.trim()) {
    ctx.font = '800 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(project.details.title.toUpperCase(), textX, -42, maxW);
  }

  if (project.details.showSubtitle && project.details.subtitle.trim()) {
    ctx.font = '600 13px "Inter", sans-serif';
    ctx.fillStyle = '#9EACB8';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(project.details.subtitle, textX, 24, maxW);
  }

  if (project.followers.visible || project.details.showSocial) {
    const meta = [
      project.followers.visible ? getDisplayFollowerText(project, timeline) : '',
      project.details.showSocial ? project.details.socialUsername : '',
    ].filter(Boolean);
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.fillStyle = '#EAF4ED';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(meta.join('   |   '), textX, 47, maxW);
  }

  drawUsernameElement(ctx, project, timeline, accent, {
    defaultMaxWidthOverride: project.subscribeButton?.enabled ? maxW : undefined,
  });

  ctx.restore();
}

/** 11. Kick Follow Button Animation */
export function drawFollowButtonShowcase({
  ctx,
  project,
  timeline,
  avatarImage,
  accent,
  opacity,
}: TemplateDrawArgs): void {
  const w = 780;
  const h = 152;
  const x = -w / 2;
  const y = -h / 2;

  // Simulated click occurs mid-timeline (~1.25s after active start)
  const clickAt = 1.15;
  const clickProgress = clamp((timeline.activeTime - clickAt) / 0.45, 0, 1);
  const clicked = timeline.activeTime >= clickAt + 0.14;
  const pressDepth =
    timeline.activeTime >= clickAt && timeline.activeTime <= clickAt + 0.32
      ? 1 - 0.1 * Math.sin(((timeline.activeTime - clickAt) / 0.32) * Math.PI)
      : 1;
  const ripple = clicked ? clamp((timeline.activeTime - (clickAt + 0.14)) / 0.7, 0, 1) : 0;

  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, 24);
  ctx.fillStyle = `rgba(15, 20, 24, ${opacity})`;
  if (project.animation.effects.neonGlow) {
    ctx.shadowColor = hexToRgba(accent, clicked ? 0.55 : 0.28);
    ctx.shadowBlur = clicked ? 30 : 18;
  }
  ctx.fill();

  drawRoundedRectPath(ctx, x, y, w, h, 24);
  ctx.strokeStyle = clicked ? accent : 'rgba(255,255,255,0.14)';
  ctx.lineWidth = clicked ? 2.4 : 1.5;
  ctx.stroke();

  const hasAvatar = project.profile.visible;
  if (hasAvatar) {
    drawAvatar(ctx, x + 80, 0, 98, project, avatarImage, accent, timeline, {
      ringWidth: 3.5,
    });
  }

  const cta = drawCtaButtons(
    ctx,
    project,
    timeline,
    accent,
    {
      anchorX: x + w - 28,
      centerY: 0,
      followW: 190,
      followH: 56,
      align: 'right',
    },
    {
      pressScale: pressDepth,
      rippleProgress: ripple,
    }
  );
  const textX = hasAvatar ? x + 152 : x + 36;
  const reservedW = Math.max(190, cta.totalWidth);
  const maxW = Math.max(120, w - (hasAvatar ? 152 : 36) - (reservedW + 50));

  if (project.details.showTitle && project.details.title.trim()) {
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(project.details.title.toUpperCase(), textX, -42, maxW);
  }

  if (project.followers.visible) {
    const bonus = clicked ? 1 : 0;
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.fillStyle = clicked ? accent : '#DCE7E0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(getDisplayFollowerText(project, timeline, bonus), textX, 24, maxW);

    if (clicked && ripple < 0.95) {
      ctx.save();
      ctx.globalAlpha *= 1 - ripple;
      ctx.font = '800 15px "Space Grotesk", sans-serif';
      ctx.fillStyle = accent;
      ctx.fillText('+1', textX + 195, 18 - ripple * 18);
      ctx.restore();
    }
  }

  if (project.details.showSubtitle || project.details.showSocial) {
    const extra = [
      project.details.showSubtitle ? project.details.subtitle : '',
      project.details.showSocial ? project.details.socialUsername : '',
    ]
      .filter(Boolean)
      .join(' • ');
    if (extra) {
      ctx.font = '500 13px "Inter", sans-serif';
      ctx.fillStyle = '#97A5B1';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(extra, textX, 50, maxW);
    }
  }

  drawUsernameElement(ctx, project, timeline, accent, {
    defaultMaxWidthOverride: project.subscribeButton?.enabled ? maxW : undefined,
  });

  // Animated cursor pointer gliding onto the button
  if (project.followButton.visible && cta.followRect) {
    const approach = easeOutCubic(clamp(timeline.activeTime / 1.1, 0, 1));
    const cursorX = cta.followRect.x + cta.followRect.w * 0.68 + (1 - approach) * 110;
    const cursorY = cta.followRect.y + 34 + (1 - approach) * 75;
    const cursorScale = pressDepth < 0.98 ? 0.88 : 1;

    ctx.save();
    ctx.translate(cursorX, cursorY);
    ctx.scale(cursorScale, cursorScale);
    ctx.globalAlpha *= clamp(approach * 2.2, 0, 1) * (1 - clamp(clickProgress - 0.8, 0, 0.2) * 0);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 24);
    ctx.lineTo(7, 19);
    ctx.lineTo(12, 28);
    ctx.lineTo(16, 26);
    ctx.lineTo(11, 17);
    ctx.lineTo(19, 16);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#090B0D';
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/** 12. Premium Streamer Identity Reveal */
export function drawIdentityReveal({
  ctx,
  project,
  timeline,
  avatarImage,
  accent,
  opacity,
}: TemplateDrawArgs): void {
  const w = 520;
  const h = 440;
  const x = -w / 2;
  const y = -h / 2;

  ctx.save();

  // Orbital rotating crest behind identity card
  const crestReveal = easeOutBack(clamp(timeline.enterRaw * 1.15, 0, 1));
  ctx.save();
  ctx.rotate(timeline.lightAngle * 0.4);
  ctx.strokeStyle = hexToRgba(accent, 0.28);
  ctx.lineWidth = 2;
  ctx.setLineDash([18, 14]);
  ctx.beginPath();
  ctx.arc(0, -56, 108 * crestReveal, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Luxury faceted backdrop card
  drawChamferedRectPath(ctx, x, y + 36, w, h - 36, 28);
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, `rgba(22, 29, 34, ${opacity})`);
  bg.addColorStop(1, `rgba(10, 13, 16, ${opacity})`);
  ctx.fillStyle = bg;
  if (project.animation.effects.neonGlow) {
    ctx.shadowColor = hexToRgba(accent, 0.36);
    ctx.shadowBlur = 32 * timeline.glowStrength;
  }
  ctx.fill();

  if (project.animation.effects.borderAnimation) {
    drawAnimatedBorderBeam(ctx, x, y + 36, w, h - 36, 22, accent, timeline, 2.2);
  } else {
    drawChamferedRectPath(ctx, x, y + 36, w, h - 36, 28);
    ctx.strokeStyle = hexToRgba(accent, 0.52);
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Hero Avatar Crest overlapping top edge
  if (project.profile.visible) {
    drawAvatar(ctx, 0, y + 60, 136, project, avatarImage, accent, timeline, {
      ringWidth: 4.5,
      drawRotatingHalo: true,
    });
  }

  let curY = y + 156;
  if (project.details.showTitle && project.details.title.trim()) {
    const p = staggerProgress(timeline, 0.08, 0.45);
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.font = '800 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(project.details.title.toUpperCase(), 0, curY, w - 60);
    ctx.restore();
    curY += 28;
  }

  if (project.username.visible) {
    curY += 32;
  }

  // Sweeping light divider line
  const lineW = 280 * staggerProgress(timeline, 0.16, 0.55);
  const lineGrad = ctx.createLinearGradient(-lineW / 2, 0, lineW / 2, 0);
  lineGrad.addColorStop(0, hexToRgba(accent, 0));
  lineGrad.addColorStop(0.5, accent);
  lineGrad.addColorStop(1, hexToRgba(accent, 0));
  ctx.fillStyle = lineGrad;
  ctx.fillRect(-lineW / 2, curY, lineW, 2);
  curY += 24;

  if (project.details.showSubtitle && project.details.subtitle.trim()) {
    ctx.font = '500 14px "Inter", sans-serif';
    ctx.fillStyle = '#A6B3BE';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(project.details.subtitle, 0, curY, w - 64);
    curY += 28;
  }

  if (project.followers.visible) {
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getDisplayFollowerText(project, timeline), 0, curY, w - 64);
    curY += 28;
  }

  if (project.details.showSocial && project.details.socialUsername.trim()) {
    ctx.font = '600 13px "Inter", sans-serif';
    ctx.fillStyle = hexToRgba(accent, 0.9);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(project.details.socialUsername, 0, curY, w - 64);
  }

  drawCtaButtons(ctx, project, timeline, accent, {
    anchorX: 0,
    centerY: y + h - 52,
    followW: 220,
    followH: 48,
    align: 'center',
    maxGroupWidth: w - 56,
  });

  if (project.details.showKickBadge) {
    drawKickBadge(ctx, x + w - 48, y + 54, 26, accent);
  }

  drawUsernameElement(ctx, project, timeline, accent, {
    glow: { color: hexToRgba(accent, 0.6), blur: 16 },
  });

  ctx.restore();
}
