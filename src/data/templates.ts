import type {
  ExportConfig,
  OverlayProject,
  TemplateId,
  TemplateMetadata,
  UserSettings,
} from '../types/overlay';

export const KICK_GREEN = '#53FC18';

export const TEMPLATES: TemplateMetadata[] = [
  {
    id: 'kick-classic',
    name: 'Kick Classic Follow Banner',
    category: 'Banners',
    badge: 'POPULAR',
    description:
      'Signature Kick green & obsidian lower-third banner with chamfered accents, verified badge, live follower readout, and sweep-lit CTA.',
    recommendedPreset: '1920x1080',
    defaultEntrance: 'slide-left',
    defaultExit: 'slide-left',
    defaultEffects: {
      neonGlow: true,
      borderAnimation: true,
      textReveal: true,
      pulseEffect: true,
      rotatingLight: false,
      counterAnimation: true,
    },
  },
  {
    id: 'neon-green',
    name: 'Neon Green Follow Banner',
    category: 'Banners',
    badge: 'GLOW',
    description:
      'High-voltage electric #53FC18 dual neon tube border with rotating energy halo and bright broadcast typography.',
    recommendedPreset: '1920x1080',
    defaultEntrance: 'scale-reveal',
    defaultExit: 'fade-out',
    defaultEffects: {
      neonGlow: true,
      borderAnimation: true,
      textReveal: false,
      pulseEffect: true,
      rotatingLight: true,
      counterAnimation: true,
    },
  },
  {
    id: 'modern-profile',
    name: 'Modern Profile Reveal',
    category: 'Interactive & Reveals',
    badge: 'SMOOTH',
    description:
      'Two-stage broadcast reveal: profile emblem pops in with concentric shockwaves before sliding out the nameplate.',
    recommendedPreset: '1920x1080',
    defaultEntrance: 'smooth-zoom',
    defaultExit: 'scale-out',
    defaultEffects: {
      neonGlow: true,
      borderAnimation: false,
      textReveal: true,
      pulseEffect: true,
      rotatingLight: true,
      counterAnimation: true,
    },
  },
  {
    id: 'gaming-hud',
    name: 'Gaming HUD Follow Animation',
    category: 'HUD & Gaming',
    badge: 'FPS HUD',
    description:
      'Tactical sci-fi reticle frame with animated corner locks, telemetry scanline sweep, and XP-bar follower gauge.',
    recommendedPreset: '1920x1080',
    defaultEntrance: 'slide-right',
    defaultExit: 'slide-right',
    defaultEffects: {
      neonGlow: true,
      borderAnimation: true,
      textReveal: true,
      pulseEffect: false,
      rotatingLight: false,
      counterAnimation: true,
    },
  },
  {
    id: 'minimal-notification',
    name: 'Minimal Follow Notification',
    category: 'Minimal & Glass',
    badge: 'CLEAN',
    description:
      'Whisper-clean lower-third alert toast with crisp left Kick bar, generous spacing, and zero screen clutter.',
    recommendedPreset: '1920x1080',
    defaultEntrance: 'slide-left',
    defaultExit: 'fade-out',
    defaultEffects: {
      neonGlow: false,
      borderAnimation: false,
      textReveal: true,
      pulseEffect: false,
      rotatingLight: false,
      counterAnimation: false,
    },
  },
  {
    id: 'glowing-username',
    name: 'Glowing Username Reveal',
    category: 'Interactive & Reveals',
    badge: 'KINETIC',
    description:
      'Laser-masked kinetic typography reveal with luminous under-glow flare and floating avatar crest.',
    recommendedPreset: '1920x1080',
    defaultEntrance: 'text-reveal',
    defaultExit: 'fade-out',
    defaultEffects: {
      neonGlow: true,
      borderAnimation: true,
      textReveal: true,
      pulseEffect: true,
      rotatingLight: false,
      counterAnimation: true,
    },
  },
  {
    id: 'animated-counter',
    name: 'Animated Follower Counter',
    category: 'HUD & Gaming',
    badge: 'MILESTONE',
    description:
      'Live milestone tracker featuring an animated radial progress ring, rising tabular counter, and upward spark aura.',
    recommendedPreset: '1920x1080',
    defaultEntrance: 'scale-reveal',
    defaultExit: 'fade-out',
    defaultEffects: {
      neonGlow: true,
      borderAnimation: true,
      textReveal: false,
      pulseEffect: true,
      rotatingLight: true,
      counterAnimation: true,
    },
  },
  {
    id: 'cyberpunk-kick',
    name: 'Cyberpunk Kick Banner',
    category: 'HUD & Gaming',
    badge: 'CYBER',
    description:
      'Slanted cyber chassis with chromatic glitch bursts, hazard telemetry stripes, and neon cyan/Kick-green rim lighting.',
    recommendedPreset: '1920x1080',
    defaultEntrance: 'slide-left',
    defaultExit: 'slide-right',
    defaultEffects: {
      neonGlow: true,
      borderAnimation: true,
      textReveal: true,
      pulseEffect: true,
      rotatingLight: false,
      counterAnimation: true,
    },
  },
  {
    id: 'glassmorphism-card',
    name: 'Glassmorphism Profile Card',
    category: 'Minimal & Glass',
    badge: '1:1 / CARD',
    description:
      'Translucent obsidian glass card with specular diagonal light sweep—ideal for corner cams and 1080×1080 overlays.',
    recommendedPreset: '1080x1080',
    defaultEntrance: 'smooth-zoom',
    defaultExit: 'scale-out',
    defaultEffects: {
      neonGlow: true,
      borderAnimation: true,
      textReveal: false,
      pulseEffect: true,
      rotatingLight: true,
      counterAnimation: true,
    },
  },
  {
    id: 'esports-banner',
    name: 'Professional Esports Banner',
    category: 'Banners',
    badge: 'PRO',
    description:
      'Championship broadcast lower-third with angled carbon wings, racing chevron motion, and tournament spotlight.',
    recommendedPreset: '1920x1080',
    defaultEntrance: 'slide-left',
    defaultExit: 'slide-left',
    defaultEffects: {
      neonGlow: true,
      borderAnimation: true,
      textReveal: true,
      pulseEffect: false,
      rotatingLight: false,
      counterAnimation: true,
    },
  },
  {
    id: 'follow-button',
    name: 'Kick Follow Button Animation',
    category: 'Interactive & Reveals',
    badge: 'CTA CLICK',
    description:
      'Animated cursor taps the Kick FOLLOW button mid-loop, firing a shockwave burst and ticking the follower count up.',
    recommendedPreset: '1920x1080',
    defaultEntrance: 'fade-in',
    defaultExit: 'fade-out',
    defaultEffects: {
      neonGlow: true,
      borderAnimation: false,
      textReveal: false,
      pulseEffect: true,
      rotatingLight: false,
      counterAnimation: true,
    },
  },
  {
    id: 'identity-reveal',
    name: 'Premium Streamer Identity Reveal',
    category: 'Interactive & Reveals',
    badge: 'SIGNATURE',
    description:
      'Hero centerpiece reveal with rotating orbital crest, volumetric flare bar, and staggered full-identity choreography.',
    recommendedPreset: '1080x1080',
    defaultEntrance: 'scale-reveal',
    defaultExit: 'scale-out',
    defaultEffects: {
      neonGlow: true,
      borderAnimation: true,
      textReveal: true,
      pulseEffect: true,
      rotatingLight: true,
      counterAnimation: true,
    },
  },
];

export function getTemplateMetadata(id: TemplateId): TemplateMetadata {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
}

export function createDefaultProject(
  templateId: TemplateId = 'kick-classic',
  name = 'My Kick Follow Overlay'
): OverlayProject {
  const meta = getTemplateMetadata(templateId);
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : `proj_${Date.now()}`,
    name,
    templateId,
    profile: {
      dataUrl: null,
      fileName: null,
      cropShape: 'circle',
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      visible: true,
    },
    username: {
      text: 'darkking00716',
      fontSize: 42,
      bold: true,
      uppercase: false,
      visible: true,
      offsetX: 0,
      offsetY: 0,
    },
    followers: {
      count: 12450,
      commaFormat: true,
      label: 'Followers',
      animateCountUp: true,
      visible: true,
    },
    followButton: {
      text: 'FOLLOW',
      shape: 'pill',
      glow: true,
      pulse: true,
      visible: true,
    },
    subscribeButton: {
      enabled: false,
      text: 'SUBSCRIBE',
      backgroundColor: '#FFFFFF',
      textColor: '#080B0D',
      size: 1,
      borderRadius: 26,
      glow: true,
      spacing: 12,
      animation: 'slide-in',
    },
    alternating: {
      enabled: false,
      followDuration: 3,
      subscribeDuration: 3,
      transitionDuration: 0.5,
      transition: 'fade',
      loop: true,
    },
    details: {
      title: 'LIVE ON KICK',
      subtitle: 'Daily FPS & Variety Streams',
      socialUsername: '@darkking00716',
      showTitle: true,
      showSubtitle: true,
      showSocial: true,
      showKickBadge: true,
    },
    animation: {
      entrance: meta.defaultEntrance,
      exit: meta.defaultExit,
      effects: {
        neonGlow: meta.defaultEffects.neonGlow ?? true,
        borderAnimation: meta.defaultEffects.borderAnimation ?? true,
        textReveal: meta.defaultEffects.textReveal ?? true,
        pulseEffect: meta.defaultEffects.pulseEffect ?? true,
        rotatingLight: meta.defaultEffects.rotatingLight ?? false,
        counterAnimation: meta.defaultEffects.counterAnimation ?? true,
      },
      duration: 5,
      speed: 1,
      delay: 0.2,
      loop: true,
    },
    appearance: {
      accentColor: KICK_GREEN,
      scale: 1,
      positionX: 0,
      positionY: 0,
      cardOpacity: 0.94,
    },
    updatedAt: new Date().toISOString(),
  };
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  defaultFps: 60,
  defaultResolution: '1920x1080',
  defaultQuality: 'high',
  defaultEngine: 'auto',
  autoVerifyAlpha: true,
  reducedMotionUi: false,
};

export function createDefaultExportConfig(settings: UserSettings, duration = 5): ExportConfig {
  const dims =
    settings.defaultResolution === '1080x1080'
      ? { width: 1080, height: 1080 }
      : settings.defaultResolution === '1280x720'
        ? { width: 1280, height: 720 }
        : { width: 1920, height: 1080 };

  return {
    format: 'webm',
    resolutionPreset: settings.defaultResolution,
    width: dims.width,
    height: dims.height,
    fps: settings.defaultFps,
    duration,
    quality: settings.defaultQuality,
    transparentBackground: true,
    engine: settings.defaultEngine,
  };
}
