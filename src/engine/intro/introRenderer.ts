import type {
  IntroProject,
  IntroTextElement,
} from '../../types/intro';
import {
  clamp01,
  computeElementFrameState,
  getTrack,
} from './introTimeline';

export interface IntroRenderAssets {
  logoImage: HTMLImageElement | null;
  profileImage: HTMLImageElement | null;
  bgImage: HTMLImageElement | null;
  bgVideo: HTMLVideoElement | null;
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLVideoElement,
  srcW: number,
  srcH: number,
  destW: number,
  destH: number
) {
  if (srcW <= 0 || srcH <= 0) return;
  const scale = Math.max(destW / srcW, destH / srcH);
  const w = srcW * scale;
  const h = srcH * scale;
  const x = (destW - w) / 2;
  const y = (destH - h) / 2;
  ctx.drawImage(source, x, y, w, h);
}

function drawGamingBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: IntroProject,
  t: number
) {
  const { accentColor, secondaryColor } = project.effects;
  const style = project.background.gamingStyle;

  // Base dark gradient
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    width * 0.05,
    width * 0.5,
    height * 0.5,
    width * 0.75
  );
  if (style === 'cyber-grid') {
    grad.addColorStop(0, '#101826');
    grad.addColorStop(1, '#06080B');
  } else if (style === 'neon-arena') {
    grad.addColorStop(0, '#0B1F11');
    grad.addColorStop(1, '#050709');
  } else if (style === 'esports-stage') {
    grad.addColorStop(0, '#141B24');
    grad.addColorStop(1, '#06080A');
  } else {
    grad.addColorStop(0, '#11161C');
    grad.addColorStop(1, '#050608');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (style === 'cyber-grid') {
    // Perspective neon grid
    ctx.save();
    const horizonY = height * 0.52;
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = Math.max(1, width / 960);

    // Vertical perspective lines
    const cols = 18;
    for (let i = -cols; i <= cols; i++) {
      const topX = width * 0.5 + i * (width * 0.035);
      const botX = width * 0.5 + i * (width * 0.16);
      ctx.beginPath();
      ctx.moveTo(topX, horizonY);
      ctx.lineTo(botX, height);
      ctx.stroke();
    }

    // Horizontal scrolling grid lines
    const speed = (t * 0.7) % 1;
    for (let j = 0; j < 14; j++) {
      const p = (j + speed) / 14;
      const y = horizonY + Math.pow(p, 2.2) * (height - horizonY);
      ctx.globalAlpha = 0.08 + p * 0.25;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Horizon glow
    const hGrad = ctx.createLinearGradient(0, horizonY - 40, 0, horizonY + 40);
    hGrad.addColorStop(0, 'transparent');
    hGrad.addColorStop(0.5, secondaryColor);
    hGrad.addColorStop(1, 'transparent');
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, horizonY - 40, width, 80);
    ctx.restore();
  } else if (style === 'neon-arena') {
    // Pulsing concentric energy arcs
    ctx.save();
    const cx = width * 0.5;
    const cy = height * 0.5;
    for (let i = 0; i < 5; i++) {
      const phase = ((t * 0.35 + i * 0.2) % 1);
      const r = phase * width * 0.55;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = i % 2 === 0 ? accentColor : secondaryColor;
      ctx.globalAlpha = (1 - phase) * 0.25;
      ctx.lineWidth = Math.max(1.5, width / 600);
      ctx.stroke();
    }
    ctx.restore();
  } else if (style === 'esports-stage') {
    // Diagonal stage spotlights
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const sway = Math.sin(t * 1.1 + i * 1.7) * 0.08;
      const topX = width * (0.2 + i * 0.2 + sway);
      const botX = width * (0.35 + i * 0.1 - sway);
      const beam = ctx.createLinearGradient(topX, 0, botX, height);
      beam.addColorStop(0, i % 2 === 0 ? accentColor : secondaryColor);
      beam.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(topX - width * 0.03, 0);
      ctx.lineTo(topX + width * 0.03, 0);
      ctx.lineTo(botX + width * 0.18, height);
      ctx.lineTo(botX - width * 0.18, height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: IntroProject,
  assets: IntroRenderAssets,
  t: number
) {
  const bgTrack = getTrack(project, 'background');
  if (bgTrack && !bgTrack.visible) return;
  if (bgTrack && (t < bgTrack.startTime || t > bgTrack.startTime + bgTrack.duration)) {
    return;
  }

  const bg = project.background;
  if (bg.mode === 'transparent') {
    return;
  }

  ctx.save();
  ctx.globalAlpha = clamp01(bg.opacity);

  const filterParts: string[] = [];
  if (bg.blur > 0) filterParts.push(`blur(${bg.blur}px)`);
  if (bg.brightness !== 1) filterParts.push(`brightness(${bg.brightness})`);
  if (bg.contrast !== 1) filterParts.push(`contrast(${bg.contrast})`);
  if (filterParts.length > 0 && 'filter' in ctx) {
    ctx.filter = filterParts.join(' ');
  }

  if (bg.mode === 'solid') {
    ctx.fillStyle = bg.color || '#090B0D';
    ctx.fillRect(0, 0, width, height);
  } else if (bg.mode === 'gradient') {
    const rad = ((bg.gradientAngle || 135) * Math.PI) / 180;
    const dx = Math.cos(rad) * width * 0.5;
    const dy = Math.sin(rad) * height * 0.5;
    const grad = ctx.createLinearGradient(
      width * 0.5 - dx,
      height * 0.5 - dy,
      width * 0.5 + dx,
      height * 0.5 + dy
    );
    grad.addColorStop(0, bg.gradientColorA || '#090B0D');
    grad.addColorStop(1, bg.gradientColorB || '#0E2914');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (bg.mode === 'gaming') {
    drawGamingBackground(ctx, width, height, project, t);
  } else if (bg.mode === 'image' && assets.bgImage) {
    drawCoverImage(
      ctx,
      assets.bgImage,
      assets.bgImage.naturalWidth || assets.bgImage.width,
      assets.bgImage.naturalHeight || assets.bgImage.height,
      width,
      height
    );
  } else if (
    bg.mode === 'video' &&
    assets.bgVideo &&
    assets.bgVideo.readyState >= 2
  ) {
    drawCoverImage(
      ctx,
      assets.bgVideo,
      assets.bgVideo.videoWidth,
      assets.bgVideo.videoHeight,
      width,
      height
    );
  } else {
    ctx.fillStyle = '#090B0D';
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}

function drawTemplateAndEffects(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: IntroProject,
  t: number
) {
  const fxTrack = getTrack(project, 'effects');
  if (fxTrack && !fxTrack.visible) return;
  if (fxTrack && (t < fxTrack.startTime || t > fxTrack.startTime + fxTrack.duration)) {
    return;
  }

  const fx = project.effects;
  const intensity = clamp01((fx.intensity ?? 75) / 100);
  const scaleRef = Math.min(width, height) / 1080;
  const accent =
    project.templateId === 'rgb-gaming'
      ? `hsl(${Math.round((t * 120) % 360)}, 95%, 58%)`
      : fx.accentColor;

  // 1. Particles
  if (fx.particleAnimation) {
    ctx.save();
    const count = Math.round(38 * intensity) + 12;
    for (let i = 0; i < count; i++) {
      const px = ((hash(i * 3.1) + t * (0.03 + hash(i * 7.2) * 0.05)) % 1) * width;
      const py =
        ((hash(i * 5.7) - t * (0.04 + hash(i * 9.3) * 0.08) + 10) % 1) * height;
      const r = (1.5 + hash(i * 11.4) * 3.5) * scaleRef;
      const alpha = (0.25 + 0.55 * Math.sin(t * 3 + i)) * intensity;
      ctx.globalAlpha = Math.max(0.05, alpha);
      ctx.fillStyle = i % 3 === 0 ? fx.secondaryColor : accent;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Light Streaks
  if (fx.lightStreaks) {
    ctx.save();
    const streakCount = 6;
    for (let i = 0; i < streakCount; i++) {
      const speed = 0.65 + (i % 3) * 0.3;
      const progress = (t * speed + i * 0.31) % 1.6;
      const x = (progress - 0.3) * width;
      const y = height * (0.15 + ((i * 0.14) % 0.72));
      const len = width * (0.18 + (i % 2) * 0.12);
      const grad = ctx.createLinearGradient(x - len, y, x, y);
      grad.addColorStop(0, 'transparent');
      grad.addColorStop(0.7, i % 2 === 0 ? accent : fx.secondaryColor);
      grad.addColorStop(1, '#FFFFFF');
      ctx.globalAlpha = 0.28 * intensity;
      ctx.strokeStyle = grad;
      ctx.lineWidth = (2 + (i % 2) * 1.5) * scaleRef;
      ctx.beginPath();
      ctx.moveTo(x - len, y);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Smoke Reveal
  if (fx.smokeReveal) {
    ctx.save();
    for (let i = 0; i < 8; i++) {
      const drift = Math.sin(t * 0.5 + i * 1.3) * width * 0.08;
      const cx = width * (0.15 + i * 0.1) + drift;
      const cy = height * (0.35 + (i % 3) * 0.2);
      const r = width * (0.22 + (i % 2) * 0.08);
      const g = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(148,163,184,0.16)' : 'rgba(83,252,24,0.08)');
      g.addColorStop(1, 'transparent');
      ctx.globalAlpha = intensity * 0.75;
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  // 4. Energy Burst
  if (fx.energyBurst) {
    ctx.save();
    const logoTrack = getTrack(project, 'logo');
    const burstStart = logoTrack ? logoTrack.startTime : 0.2;
    const bt = t - burstStart;
    if (bt >= 0 && bt < 1.6) {
      const p = clamp01(bt / 1.4);
      const r = p * Math.max(width, height) * 0.55;
      ctx.strokeStyle = accent;
      ctx.globalAlpha = (1 - p) * 0.7 * intensity;
      ctx.lineWidth = (1 - p) * 14 * scaleRef + 1;
      ctx.beginPath();
      ctx.arc(width * 0.5, height * 0.42, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. Template-specific HUD / Frame Geometry
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5 * scaleRef;
  ctx.globalAlpha = 0.55 * intensity;

  if (
    project.templateId === 'cyberpunk-intro' ||
    project.templateId === 'esports-logo-reveal' ||
    project.templateId === 'futuristic-energy'
  ) {
    // Corner HUD brackets
    const pad = 42 * scaleRef;
    const len = 56 * scaleRef;
    const corners = [
      [pad, pad, 1, 1],
      [width - pad, pad, -1, 1],
      [pad, height - pad, 1, -1],
      [width - pad, height - pad, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * len, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * len);
      ctx.stroke();
    }
  } else if (project.templateId === 'cinematic-gaming') {
    // Anamorphic letterbox bars (only when non-transparent)
    if (project.background.mode !== 'transparent') {
      const barH = height * 0.085;
      ctx.fillStyle = '#000000';
      ctx.globalAlpha = 0.92;
      ctx.fillRect(0, 0, width, barH);
      ctx.fillRect(0, height - barH, width, barH);
    }
  } else if (project.templateId === 'rgb-gaming') {
    // Glowing animated spectrum border
    const pad = 18 * scaleRef;
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 18 * scaleRef;
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
  }
  ctx.restore();

  // 6. Glitch Scanlines
  if (fx.glitchEffect) {
    ctx.save();
    const sliceCount = 5;
    for (let i = 0; i < sliceCount; i++) {
      const trigger = hash(Math.floor(t * 14) + i * 19.3);
      if (trigger > 0.65) {
        const sy = hash(Math.floor(t * 18) + i * 7.1) * height;
        const sh = (4 + hash(i * 3.7) * 18) * scaleRef;
        ctx.globalAlpha = 0.22 * intensity;
        ctx.fillStyle = i % 2 === 0 ? accent : fx.secondaryColor;
        ctx.fillRect(0, sy, width, sh);
      }
    }
    ctx.restore();
  }
}

function drawLogo(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: IntroProject,
  assets: IntroRenderAssets,
  t: number
) {
  const logo = project.logo;
  if (!logo.visible) return;
  const track = getTrack(project, 'logo');
  const state = computeElementFrameState(
    logo.animation,
    track,
    t,
    project.duration
  );
  if (!state.visible) return;

  const scaleRef = Math.min(width, height) / 1080;
  const size = Math.max(40, logo.size * scaleRef);
  const cx = width * 0.5 + (logo.x / 100) * width + state.offsetX * scaleRef;
  const cy = height * 0.5 + (logo.y / 100) * height + state.offsetY * scaleRef;
  const totalRot = ((logo.rotation + state.rotationDeg) * Math.PI) / 180;

  ctx.save();
  ctx.globalAlpha = state.opacity;
  ctx.translate(cx, cy);
  ctx.rotate(totalRot);
  ctx.scale(state.scale, state.scale);

  if (state.smokeBlurPx > 0 && 'filter' in ctx) {
    ctx.filter = `blur(${state.smokeBlurPx.toFixed(1)}px)`;
  }

  // Glitch horizontal jitter
  if (state.glitchIntensity > 0 || project.effects.glitchEffect) {
    const jitterFreq = Math.floor(t * 24);
    if (hash(jitterFreq) > 0.72 || state.glitchIntensity > 0.2) {
      const gx = (hash(jitterFreq + 3) - 0.5) * 24 * scaleRef * Math.max(0.3, state.glitchIntensity);
      ctx.translate(gx, 0);
    }
  }

  // Neon glow aura
  if (logo.glowEnabled && project.effects.neonGlow) {
    ctx.shadowColor = logo.glowColor || project.effects.accentColor;
    ctx.shadowBlur = logo.glowIntensity * scaleRef;
  }

  const half = size / 2;

  const drawShapePath = () => {
    ctx.beginPath();
    if (logo.shape === 'circle') {
      ctx.arc(0, 0, half, 0, Math.PI * 2);
    } else if (logo.shape === 'rounded') {
      const r = size * 0.18;
      ctx.roundRect(-half, -half, size, size, r);
    } else {
      ctx.rect(-half, -half, size, size);
    }
  };

  if (assets.logoImage) {
    ctx.save();
    if (logo.shape !== 'original') {
      drawShapePath();
      ctx.clip();
    }
    const iw = assets.logoImage.naturalWidth || assets.logoImage.width || 1;
    const ih = assets.logoImage.naturalHeight || assets.logoImage.height || 1;
    const ratio = Math.min(size / iw, size / ih);
    const dw = iw * ratio;
    const dh = ih * ratio;
    ctx.drawImage(assets.logoImage, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  } else {
    // Crisp built-in vector gaming emblem when no custom logo is uploaded yet
    ctx.save();
    drawShapePath();
    ctx.fillStyle = 'rgba(20, 25, 29, 0.88)';
    ctx.fill();

    // Inner geometric monogram
    const accent = logo.glowColor || project.effects.accentColor;
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(2, 4 * scaleRef);
    ctx.beginPath();
    ctx.moveTo(0, -half * 0.56);
    ctx.lineTo(half * 0.52, -half * 0.18);
    ctx.lineTo(half * 0.36, half * 0.52);
    ctx.lineTo(-half * 0.36, half * 0.52);
    ctx.lineTo(-half * 0.52, -half * 0.18);
    ctx.closePath();
    ctx.stroke();

    const initials = (project.branding.username || 'ST')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 2)
      .toUpperCase() || 'ST';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.round(size * 0.3)}px "${project.texts.mainTitle.fontFamily}", Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, 0, size * 0.03);
    ctx.restore();
  }

  // Optional Logo Outline
  if (logo.outlineEnabled) {
    ctx.save();
    ctx.shadowBlur = logo.glowEnabled ? 12 * scaleRef : 0;
    ctx.strokeStyle = logo.outlineColor || '#53FC18';
    ctx.lineWidth = Math.max(1, logo.outlineWidth * scaleRef);
    drawShapePath();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawTextElement(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: IntroProject,
  el: IntroTextElement,
  trackId: 'mainTitle' | 'subtitle' | 'additionalText' | 'effects',
  t: number
) {
  if (!el.enabled || !el.text.trim()) return;
  const track = getTrack(project, trackId);
  const state = computeElementFrameState(
    el.animation,
    track,
    t,
    project.duration
  );
  if (!state.visible) return;

  const scaleRef = Math.min(width, height) / 1080;
  const rawText = el.uppercase ? el.text.toUpperCase() : el.text;
  const charCount = Math.max(
    1,
    Math.round(rawText.length * clamp01(state.typingProgress))
  );
  const displayText =
    el.animation.entrance === 'text-typing'
      ? rawText.slice(0, charCount)
      : rawText;

  const cx = width * 0.5 + (el.x / 100) * width + state.offsetX * scaleRef;
  const cy = height * 0.5 + (el.y / 100) * height + state.offsetY * scaleRef;
  const fontSize = Math.max(10, Math.round(el.fontSize * scaleRef));

  ctx.save();
  ctx.globalAlpha = state.opacity;
  ctx.translate(cx, cy);
  ctx.scale(state.scale, state.scale);

  if (state.smokeBlurPx > 0 && 'filter' in ctx) {
    ctx.filter = `blur(${state.smokeBlurPx.toFixed(1)}px)`;
  }

  ctx.font = `${el.fontWeight} ${fontSize}px "${el.fontFamily}", Inter, system-ui, sans-serif`;
  ctx.textAlign = el.align;
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${(el.letterSpacing * scaleRef).toFixed(1)}px`;
  }

  const rgbAmount =
    state.rgbSplitPx > 0
      ? state.rgbSplitPx * scaleRef
      : project.effects.rgbSplit
        ? (2.5 + Math.sin(t * 9) * 2) * scaleRef
        : 0;

  if (rgbAmount > 0.5) {
    ctx.save();
    ctx.globalAlpha = state.opacity * 0.65;
    ctx.fillStyle = '#FF0055';
    ctx.fillText(displayText, -rgbAmount, 0);
    ctx.fillStyle = '#00E5FF';
    ctx.fillText(displayText, rgbAmount, 0);
    ctx.restore();
  }

  if (el.shadowGlow && project.effects.neonGlow) {
    ctx.shadowColor = el.glowColor || project.effects.accentColor;
    ctx.shadowBlur = 22 * scaleRef;
  }

  ctx.fillStyle = el.color || '#FFFFFF';
  ctx.fillText(displayText, 0, 0);
  ctx.restore();
}

export function renderIntroFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: IntroProject,
  timeSeconds: number,
  assets: IntroRenderAssets
): void {
  ctx.clearRect(0, 0, width, height);

  // 1. Background
  drawBackground(ctx, width, height, project, assets, timeSeconds);

  // 2. Cinematic Camera Movement Wrapper
  ctx.save();
  if (project.effects.cinematicCamera) {
    const camZoom = 1 + 0.045 * Math.sin(clamp01(timeSeconds / Math.max(1, project.duration)) * Math.PI);
    const camPanX = Math.sin(timeSeconds * 0.6) * width * 0.008;
    const camPanY = Math.cos(timeSeconds * 0.5) * height * 0.006;
    ctx.translate(width * 0.5 + camPanX, height * 0.5 + camPanY);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-width * 0.5, -height * 0.5);
  }

  // 3. Effects & Template Geometry
  drawTemplateAndEffects(ctx, width, height, project, timeSeconds);

  // 4. Logo
  drawLogo(ctx, width, height, project, assets, timeSeconds);

  // 5. Text Layers
  drawTextElement(ctx, width, height, project, project.texts.mainTitle, 'mainTitle', timeSeconds);
  drawTextElement(ctx, width, height, project, project.texts.subtitle, 'subtitle', timeSeconds);
  drawTextElement(ctx, width, height, project, project.texts.additionalText, 'additionalText', timeSeconds);
  drawTextElement(ctx, width, height, project, project.texts.socialText, 'effects', timeSeconds);

  ctx.restore();
}
