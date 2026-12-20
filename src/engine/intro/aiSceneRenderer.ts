import type {
  AiIntroProject,
  AiIntroScene,
  AiSceneBackground,
} from '../../types/aiIntro';
import { clamp01, easeOutBack, easeOutCubic, easeOutExpo } from './introTimeline';

export interface AiSceneRenderAssets {
  logoImage: HTMLImageElement | null;
  profileImage: HTMLImageElement | null;
}

export interface TimedSceneSlot {
  scene: AiIntroScene;
  index: number;
  startTime: number;
  endTime: number;
}

export function computeSceneTimeline(scenes: AiIntroScene[]): {
  slots: TimedSceneSlot[];
  totalDuration: number;
} {
  let cursor = 0;
  const slots: TimedSceneSlot[] = scenes.map((scene, index) => {
    const dur = Math.max(0.5, scene.duration);
    const slot: TimedSceneSlot = {
      scene,
      index,
      startTime: cursor,
      endTime: cursor + dur,
    };
    cursor += dur;
    return slot;
  });
  return { slots, totalDuration: Math.max(1, cursor) };
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function drawSceneBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bg: AiSceneBackground,
  primary: string,
  secondary: string,
  localT: number
) {
  if (bg === 'transparent') return;

  const grad = ctx.createRadialGradient(
    w * 0.5,
    h * 0.45,
    w * 0.04,
    w * 0.5,
    h * 0.5,
    w * 0.78
  );
  if (bg === 'dark-void') {
    grad.addColorStop(0, '#0C121D');
    grad.addColorStop(1, '#040507');
  } else if (bg === 'cyber-grid') {
    grad.addColorStop(0, '#140E29');
    grad.addColorStop(1, '#05060A');
  } else if (bg === 'fire-ember') {
    grad.addColorStop(0, '#260B07');
    grad.addColorStop(1, '#070404');
  } else if (bg === 'smoke-chamber') {
    grad.addColorStop(0, '#121821');
    grad.addColorStop(1, '#050709');
  } else {
    // neon-arena
    grad.addColorStop(0, '#0A1A26');
    grad.addColorStop(1, '#05070A');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (bg === 'cyber-grid') {
    ctx.save();
    const horizonY = h * 0.54;
    ctx.strokeStyle = primary;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = Math.max(1, w / 960);
    for (let i = -16; i <= 16; i++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + i * w * 0.035, horizonY);
      ctx.lineTo(w * 0.5 + i * w * 0.16, h);
      ctx.stroke();
    }
    const speed = (localT * 0.65) % 1;
    for (let j = 0; j < 12; j++) {
      const p = (j + speed) / 12;
      const y = horizonY + Math.pow(p, 2.1) * (h - horizonY);
      ctx.globalAlpha = 0.08 + p * 0.25;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();
  } else if (bg === 'neon-arena') {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const ph = (localT * 0.35 + i * 0.25) % 1;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, ph * w * 0.55, 0, Math.PI * 2);
      ctx.strokeStyle = i % 2 === 0 ? primary : secondary;
      ctx.globalAlpha = (1 - ph) * 0.22;
      ctx.lineWidth = Math.max(1.5, w / 640);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawLightningBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
  color: string,
  scaleRef: number
) {
  ctx.save();
  ctx.strokeStyle = '#FFFFFF';
  ctx.shadowColor = color;
  ctx.shadowBlur = 18 * scaleRef;
  ctx.lineWidth = 2.6 * scaleRef;
  ctx.beginPath();
  ctx.moveTo(x1, y1);

  const segs = 9;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const jx = (hash(seed + i * 3.1) - 0.5) * 90 * scaleRef;
    const jy = (hash(seed + i * 5.7) - 0.5) * 35 * scaleRef;
    ctx.lineTo(x1 + (x2 - x1) * t + jx, y1 + (y2 - y1) * t + jy);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 5 * scaleRef;
  ctx.globalAlpha = 0.45;
  ctx.stroke();
  ctx.restore();
}

function drawSceneEffects(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: AiIntroScene,
  primary: string,
  secondary: string,
  localT: number
) {
  const fx = scene.effects;
  const scaleRef = Math.min(w, h) / 1080;

  if (fx.smoke) {
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const drift = Math.sin(localT * 0.6 + i * 1.4) * w * 0.08;
      const cx = w * (0.14 + i * 0.12) + drift;
      const cy = h * (0.38 + (i % 3) * 0.18);
      const r = w * (0.22 + (i % 2) * 0.08);
      const g = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r);
      g.addColorStop(0, 'rgba(148, 163, 184, 0.14)');
      g.addColorStop(0.5, `${primary}14`);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  if (fx.fire) {
    ctx.save();
    for (let i = 0; i < 36; i++) {
      const px = hash(i * 4.3) * w + Math.sin(localT * 2 + i) * 20 * scaleRef;
      const py = h - ((hash(i * 8.1) + localT * 0.35) % 1) * h;
      const r = (2 + hash(i * 2.9) * 4) * scaleRef;
      ctx.globalAlpha = 0.45 + 0.4 * Math.sin(localT * 5 + i);
      ctx.fillStyle = i % 2 === 0 ? '#F97316' : '#FACC15';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (fx.electricParticles) {
    ctx.save();
    for (let i = 0; i < 42; i++) {
      const px = ((hash(i * 3.7) + localT * 0.06) % 1) * w;
      const py = ((hash(i * 9.1) - localT * 0.09 + 10) % 1) * h;
      const r = (1.5 + hash(i * 5.2) * 3.5) * scaleRef;
      ctx.globalAlpha = 0.35 + 0.55 * Math.sin(localT * 6 + i);
      ctx.fillStyle = i % 3 === 0 ? secondary : primary;
      ctx.shadowColor = primary;
      ctx.shadowBlur = 10 * scaleRef;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (fx.lightning) {
    const step = Math.floor(localT * 9);
    if (hash(step * 1.9) > 0.35) {
      drawLightningBolt(
        ctx,
        w * (0.15 + hash(step + 1) * 0.25),
        0,
        w * (0.35 + hash(step + 2) * 0.3),
        h * (0.55 + hash(step + 3) * 0.35),
        step * 13,
        primary,
        scaleRef
      );
      if (hash(step * 2.7) > 0.5) {
        drawLightningBolt(
          ctx,
          w * (0.65 + hash(step + 4) * 0.25),
          0,
          w * (0.45 + hash(step + 5) * 0.3),
          h * (0.5 + hash(step + 6) * 0.35),
          step * 29,
          secondary,
          scaleRef
        );
      }
    }
  }

  if (fx.lightStreaks) {
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const p = (localT * (0.7 + (i % 3) * 0.25) + i * 0.29) % 1.5;
      const x = (p - 0.25) * w;
      const y = h * (0.15 + ((i * 0.14) % 0.72));
      const len = w * 0.22;
      const g = ctx.createLinearGradient(x - len, y, x, y);
      g.addColorStop(0, 'transparent');
      g.addColorStop(0.75, i % 2 === 0 ? primary : secondary);
      g.addColorStop(1, '#FFFFFF');
      ctx.globalAlpha = 0.32;
      ctx.strokeStyle = g;
      ctx.lineWidth = (2.5 + (i % 2)) * scaleRef;
      ctx.beginPath();
      ctx.moveTo(x - len, y);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (fx.energyExplosion && localT < 1.4) {
    const p = clamp01(localT / 1.3);
    ctx.save();
    ctx.strokeStyle = primary;
    ctx.shadowColor = secondary;
    ctx.shadowBlur = 24 * scaleRef;
    ctx.globalAlpha = (1 - p) * 0.8;
    ctx.lineWidth = (1 - p) * 18 * scaleRef + 2;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.46, p * Math.max(w, h) * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (fx.cinematicLens) {
    ctx.save();
    const flareG = ctx.createLinearGradient(w * 0.1, h * 0.45, w * 0.9, h * 0.45);
    flareG.addColorStop(0, 'transparent');
    flareG.addColorStop(0.5, `${primary}28`);
    flareG.addColorStop(1, 'transparent');
    ctx.fillStyle = flareG;
    ctx.fillRect(0, h * 0.445, w, h * 0.015);
    ctx.restore();
  }

  if (fx.glitch || fx.digitalDistortion) {
    ctx.save();
    const s = Math.floor(localT * 16);
    for (let i = 0; i < 4; i++) {
      if (hash(s + i * 7.3) > 0.65) {
        const sy = hash(s + i * 11.1) * h;
        const sh = (4 + hash(i * 4.2) * 16) * scaleRef;
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = i % 2 === 0 ? primary : secondary;
        ctx.fillRect(0, sy, w, sh);
      }
    }
    ctx.restore();
  }
}

function drawWarriorSilhouette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  primary: string,
  secondary: string,
  enterP: number,
  localT: number
) {
  const scaleRef = Math.min(w, h) / 1080;
  const cx = w * 0.5;
  const cy = h * 0.52;
  const s = (0.75 + 0.25 * easeOutCubic(enterP)) * scaleRef;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.globalAlpha = clamp01(enterP * 1.4);

  // Back aura
  const aura = ctx.createRadialGradient(0, -40, 20, 0, -40, 260);
  aura.addColorStop(0, `${primary}66`);
  aura.addColorStop(0.6, `${secondary}18`);
  aura.addColorStop(1, 'transparent');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -40, 260, 0, Math.PI * 2);
  ctx.fill();

  // Armored shoulders & helmet silhouette
  ctx.fillStyle = '#070A0F';
  ctx.strokeStyle = primary;
  ctx.shadowColor = primary;
  ctx.shadowBlur = 22;
  ctx.lineWidth = 3.5;

  ctx.beginPath();
  ctx.moveTo(-210, 220);
  ctx.lineTo(-165, 55);
  ctx.lineTo(-75, 10);
  ctx.lineTo(-55, -85);
  ctx.lineTo(-28, -145);
  ctx.lineTo(0, -165);
  ctx.lineTo(28, -145);
  ctx.lineTo(55, -85);
  ctx.lineTo(75, 10);
  ctx.lineTo(165, 55);
  ctx.lineTo(210, 220);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing visor eyes
  const eyePulse = 0.75 + 0.25 * Math.sin(localT * 6);
  ctx.fillStyle = secondary;
  ctx.shadowColor = secondary;
  ctx.shadowBlur = 18 * eyePulse;
  ctx.beginPath();
  ctx.moveTo(-32, -88);
  ctx.lineTo(-8, -80);
  ctx.lineTo(-26, -74);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(32, -88);
  ctx.lineTo(8, -80);
  ctx.lineTo(26, -74);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawCyberEmblem(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  primary: string,
  secondary: string,
  enterP: number,
  localT: number
) {
  const scaleRef = Math.min(w, h) / 1080;
  const cx = w * 0.5;
  const cy = h * 0.46;
  const r = 150 * scaleRef * easeOutBack(enterP);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(localT * 0.4);
  ctx.globalAlpha = clamp01(enterP * 1.5);
  ctx.strokeStyle = primary;
  ctx.shadowColor = primary;
  ctx.shadowBlur = 24 * scaleRef;
  ctx.lineWidth = 4 * scaleRef;

  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.rotate(-localT * 0.8);
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 2.5 * scaleRef;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.68, 0, Math.PI * 1.5);
  ctx.stroke();

  ctx.restore();
}

function drawChannelLogoAndText(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: AiIntroScene,
  project: AiIntroProject,
  assets: AiSceneRenderAssets,
  enterP: number,
  localT: number
) {
  const scaleRef = Math.min(w, h) / 1080;
  const { primaryColor, secondaryColor } = project.style;
  const isMetallic = scene.animation === 'metallic-3d';
  const showLogo =
    scene.subject === 'channel-logo' ||
    scene.subject === 'channel-title' ||
    scene.subject === 'ending-screen';

  const revealScale =
    scene.animation === 'zoom-reveal' || scene.animation === 'metallic-3d'
      ? 0.55 + 0.45 * easeOutBack(enterP)
      : 1;
  const slideY =
    scene.animation === 'slide-up' ? (1 - easeOutExpo(enterP)) * 65 * scaleRef : 0;

  ctx.save();
  ctx.globalAlpha = clamp01(enterP * 1.6);

  if (showLogo && assets.logoImage) {
    const logoSize = (scene.subject === 'ending-screen' ? 140 : 190) * scaleRef;
    const lx = w * 0.5;
    const ly = h * (scene.primaryText ? 0.34 : 0.48) + slideY;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.scale(revealScale, revealScale);
    ctx.shadowColor = primaryColor;
    ctx.shadowBlur = 24 * scaleRef;
    const iw = assets.logoImage.naturalWidth || 1;
    const ih = assets.logoImage.naturalHeight || 1;
    const ratio = Math.min(logoSize / iw, logoSize / ih);
    ctx.drawImage(
      assets.logoImage,
      (-iw * ratio) / 2,
      (-ih * ratio) / 2,
      iw * ratio,
      ih * ratio
    );
    ctx.restore();
  }

  if (scene.primaryText.trim()) {
    const text = scene.primaryText.trim();
    const fontSize = Math.round(
      (scene.subject === 'ending-screen' ? 68 : 88) * scaleRef
    );
    const ty =
      h * (showLogo && assets.logoImage ? 0.56 : 0.48) + slideY;

    ctx.save();
    ctx.translate(w * 0.5, ty);
    ctx.scale(revealScale, revealScale);
    ctx.font = `900 ${fontSize}px "Orbitron", "Rajdhani", Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (scene.animation === 'rgb-split' || scene.effects.glitch) {
      const split = (4 + Math.sin(localT * 10) * 3) * scaleRef;
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = '#FF0055';
      ctx.fillText(text, -split, 0);
      ctx.fillStyle = '#00E5FF';
      ctx.fillText(text, split, 0);
      ctx.restore();
    }

    if (isMetallic) {
      // 3D metallic bevel extrusion
      ctx.fillStyle = '#0F172A';
      for (let d = 6; d >= 1; d--) {
        ctx.fillText(text, d * scaleRef, d * scaleRef);
      }
      const metalGrad = ctx.createLinearGradient(0, -fontSize * 0.5, 0, fontSize * 0.5);
      metalGrad.addColorStop(0, '#FFFFFF');
      metalGrad.addColorStop(0.45, '#CBD5E1');
      metalGrad.addColorStop(0.55, primaryColor);
      metalGrad.addColorStop(1, '#F8FAFC');
      ctx.shadowColor = primaryColor;
      ctx.shadowBlur = 28 * scaleRef;
      ctx.fillStyle = metalGrad;
      ctx.fillText(text, 0, 0);
    } else {
      ctx.shadowColor = primaryColor;
      ctx.shadowBlur = 26 * scaleRef;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(text, 0, 0);
    }
    ctx.restore();
  }

  if (scene.secondaryText.trim()) {
    const sub = scene.secondaryText.trim();
    const subSize = Math.round(28 * scaleRef);
    const sy =
      h * (showLogo && assets.logoImage ? 0.67 : 0.61) + slideY;
    ctx.save();
    ctx.font = `700 ${subSize}px "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = secondaryColor;
    ctx.shadowColor = secondaryColor;
    ctx.shadowBlur = 12 * scaleRef;
    ctx.fillText(sub, w * 0.5, sy);
    ctx.restore();
  }

  ctx.restore();
}

export function renderAiIntroFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: AiIntroProject,
  timeSeconds: number,
  assets: AiSceneRenderAssets
): void {
  ctx.clearRect(0, 0, width, height);

  const { slots, totalDuration } = computeSceneTimeline(project.scenes);
  if (slots.length === 0) return;

  const t = Math.max(0, Math.min(totalDuration - 0.001, timeSeconds));
  const active =
    slots.find((s) => t >= s.startTime && t < s.endTime) ||
    slots[slots.length - 1];

  const scene = active.scene;
  const localT = Math.max(0, t - active.startTime);
  const dur = Math.max(0.5, scene.duration);
  const enterP = clamp01(localT / Math.min(0.85, dur * 0.45));
  const { primaryColor, secondaryColor } = project.style;

  // 1. Background
  drawSceneBackground(
    ctx,
    width,
    height,
    scene.background,
    primaryColor,
    secondaryColor,
    localT
  );

  // 2. Camera Transform
  ctx.save();
  let camScale = 1;
  let camX = 0;
  let camY = 0;
  if (scene.camera === 'slow-push') {
    camScale = 1 + (localT / dur) * 0.08;
  } else if (scene.camera === 'pan-left') {
    camScale = 1.06;
    camX = -(localT / dur) * width * 0.04;
  } else if (scene.camera === 'pan-right') {
    camScale = 1.06;
    camX = (localT / dur) * width * 0.04;
  } else if (scene.camera === 'cinematic-orbit') {
    camScale = 1.04 + Math.sin(localT * 1.4) * 0.03;
    camX = Math.sin(localT * 1.1) * width * 0.015;
    camY = Math.cos(localT * 0.9) * height * 0.012;
  } else if (scene.camera === 'shake-impact' && localT < 0.45) {
    const decay = 1 - localT / 0.45;
    camX = (hash(Math.floor(localT * 40)) - 0.5) * width * 0.025 * decay;
    camY = (hash(Math.floor(localT * 40) + 9) - 0.5) * height * 0.025 * decay;
  }

  ctx.translate(width * 0.5 + camX, height * 0.5 + camY);
  ctx.scale(camScale, camScale);
  ctx.translate(-width * 0.5, -height * 0.5);

  // 3. Visual Effects
  drawSceneEffects(
    ctx,
    width,
    height,
    scene,
    primaryColor,
    secondaryColor,
    localT
  );

  // 4. Subject
  if (scene.subject === 'warrior-silhouette') {
    drawWarriorSilhouette(
      ctx,
      width,
      height,
      primaryColor,
      secondaryColor,
      enterP,
      localT
    );
  } else if (scene.subject === 'cyber-emblem') {
    drawCyberEmblem(
      ctx,
      width,
      height,
      primaryColor,
      secondaryColor,
      enterP,
      localT
    );
  }

  // 5. Logo + Text Overlays
  drawChannelLogoAndText(
    ctx,
    width,
    height,
    scene,
    project,
    assets,
    enterP,
    localT
  );

  ctx.restore();

  // 6. Scene Transition Flash / Fade
  if (localT < 0.25 && active.index > 0) {
    const tp = 1 - localT / 0.25;
    if (scene.transition === 'flash') {
      ctx.save();
      ctx.fillStyle = primaryColor;
      ctx.globalAlpha = tp * 0.45;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    } else if (scene.transition === 'crossfade' && scene.background !== 'transparent') {
      ctx.save();
      ctx.fillStyle = '#000000';
      ctx.globalAlpha = tp * 0.65;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }
}
