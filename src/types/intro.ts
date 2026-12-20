export type IntroTemplateId =
  | 'minimal-gaming'
  | 'neon-green-gaming'
  | 'esports-logo-reveal'
  | 'cinematic-gaming'
  | 'glitch-username'
  | 'cyberpunk-intro'
  | 'futuristic-energy'
  | 'dark-smoke-reveal'
  | 'professional-streamer'
  | 'rgb-gaming'
  | 'minimal-logo-animation'
  | 'epic-gaming-channel';

export type IntroPresetId =
  | 'preset-neon-zoom'
  | 'preset-dark-glitch'
  | 'preset-minimal-transparent';

export type IntroEntranceAnimation =
  | 'none'
  | 'fade-in'
  | 'zoom-reveal'
  | 'slide-up'
  | 'slide-left'
  | 'slide-right'
  | 'logo-rotation'
  | 'glitch'
  | 'rgb-split'
  | 'smoke-reveal'
  | 'energy-burst'
  | 'text-typing'
  | 'cinematic-camera';

export type IntroExitAnimation =
  | 'none'
  | 'fade-out'
  | 'zoom-out'
  | 'slide-down'
  | 'glitch-out'
  | 'smoke-out';

export interface IntroElementAnimation {
  entrance: IntroEntranceAnimation;
  exit: IntroExitAnimation;
  speed: number; // 0.25 - 3.0
  duration: number; // entrance/exit transition duration in seconds
  delay: number; // delay after clip startTime
  loop: boolean;
}

export interface IntroTextElement {
  id: 'mainTitle' | 'subtitle' | 'additionalText' | 'socialText';
  label: string;
  enabled: boolean;
  text: string;
  fontFamily: string;
  fontSize: number; // relative to 1920x1080 height
  fontWeight: '400' | '600' | '700' | '800' | '900';
  color: string;
  align: 'left' | 'center' | 'right';
  x: number; // -50 to 50 (% of canvas width from center)
  y: number; // -50 to 50 (% of canvas height from center)
  letterSpacing: number;
  uppercase: boolean;
  shadowGlow: boolean;
  glowColor: string;
  animation: IntroElementAnimation;
}

export interface IntroLogoConfig {
  dataUrl: string | null;
  mediaId: string | null;
  fileName: string | null;
  size: number; // px at 1080p reference
  x: number; // -50 to 50 (% from center)
  y: number; // -50 to 50 (% from center)
  rotation: number; // -180 to 180 deg
  glowEnabled: boolean;
  glowColor: string;
  glowIntensity: number; // 0 - 60
  outlineEnabled: boolean;
  outlineColor: string;
  outlineWidth: number; // 1 - 12
  shape: 'original' | 'circle' | 'rounded';
  visible: boolean;
  animation: IntroElementAnimation;
}

export interface IntroBrandingConfig {
  username: string;
  channelName: string;
  tagline: string;
  subtitle: string;
  profileDataUrl: string | null;
  profileMediaId: string | null;
  profileFileName: string | null;
  showProfileBadge: boolean;
  socials: {
    enabled: boolean;
    kick: string;
    youtube: string;
    twitch: string;
    discord: string;
    x: string;
  };
}

export interface IntroEffectsConfig {
  neonGlow: boolean;
  particleAnimation: boolean;
  lightStreaks: boolean;
  smokeReveal: boolean;
  energyBurst: boolean;
  glitchEffect: boolean;
  rgbSplit: boolean;
  cinematicCamera: boolean;
  accentColor: string;
  secondaryColor: string;
  intensity: number; // 0 - 100
}

export type IntroBackgroundMode =
  | 'transparent'
  | 'solid'
  | 'gradient'
  | 'gaming'
  | 'image'
  | 'video';

export type GamingBackgroundStyle =
  | 'cyber-grid'
  | 'neon-arena'
  | 'dark-particles'
  | 'esports-stage';

export interface IntroBackgroundConfig {
  mode: IntroBackgroundMode;
  color: string;
  gradientColorA: string;
  gradientColorB: string;
  gradientAngle: number;
  gamingStyle: GamingBackgroundStyle;
  imageDataUrl: string | null;
  imageMediaId: string | null;
  imageFileName: string | null;
  videoMediaId: string | null;
  videoFileName: string | null;
  opacity: number; // 0 - 1
  blur: number; // 0 - 30
  brightness: number; // 0.2 - 2.0
  contrast: number; // 0.2 - 2.0
}

export type BuiltinSfxPreset =
  | 'whoosh'
  | 'impact'
  | 'neon-hum'
  | 'glitch-zap'
  | 'energy-rise'
  | 'custom';

export type SfxSyncEvent =
  | 'manual'
  | 'intro-start'
  | 'logo-reveal'
  | 'title-reveal'
  | 'energy-burst'
  | 'outro';

export interface IntroSfxClip {
  id: string;
  name: string;
  mediaId: string | null;
  fileName: string | null;
  builtinPreset: BuiltinSfxPreset;
  volume: number; // 0 - 1
  startTime: number;
  duration: number;
  syncEvent: SfxSyncEvent;
  fadeIn: number;
  fadeOut: number;
  muted: boolean;
}

export interface IntroMusicConfig {
  enabled: boolean;
  mediaId: string | null;
  fileName: string | null;
  volume: number; // 0 - 1
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  startTime: number;
  duration: number;
  muted: boolean;
}

export interface IntroAudioConfig {
  masterMuted: boolean;
  music: IntroMusicConfig;
  sfx: IntroSfxClip[];
}

export type TimelineTrackId =
  | 'background'
  | 'logo'
  | 'mainTitle'
  | 'subtitle'
  | 'additionalText'
  | 'effects'
  | 'music'
  | 'sfx';

export interface TimelineTrackConfig {
  id: TimelineTrackId;
  label: string;
  color: string;
  startTime: number;
  duration: number;
  visible: boolean;
  locked: boolean;
  muted?: boolean;
}

export interface IntroProject {
  id: string;
  name: string;
  templateId: IntroTemplateId;
  duration: number; // total timeline duration in seconds
  branding: IntroBrandingConfig;
  logo: IntroLogoConfig;
  texts: {
    mainTitle: IntroTextElement;
    subtitle: IntroTextElement;
    additionalText: IntroTextElement;
    socialText: IntroTextElement;
  };
  effects: IntroEffectsConfig;
  background: IntroBackgroundConfig;
  audio: IntroAudioConfig;
  timeline: TimelineTrackConfig[];
  updatedAt: string;
}

export type IntroExportFormat = 'mp4' | 'webm' | 'webm-alpha' | 'png-sequence';

export type IntroResolutionPreset =
  | '1920x1080'
  | '2560x1440'
  | '3840x2160'
  | '1080x1920'
  | '1080x1080';

export type IntroExportQuality = 'standard' | 'high' | 'ultra';

export interface IntroExportConfig {
  format: IntroExportFormat;
  resolution: IntroResolutionPreset;
  width: number;
  height: number;
  fps: 24 | 30 | 60;
  duration: number;
  quality: IntroExportQuality;
  bitrateKbps: number;
  includeAudio: boolean;
}

export interface IntroExportHistoryItem {
  id: string;
  projectId: string;
  projectName: string;
  templateId: IntroTemplateId;
  format: IntroExportFormat;
  width: number;
  height: number;
  fps: number;
  duration: number;
  fileSizeBytes: number;
  alphaVerified: boolean;
  hasAudio: boolean;
  engineUsed: string;
  createdAt: string;
  filename: string;
  downloadUrl?: string;
}
