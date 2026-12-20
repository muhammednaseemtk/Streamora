export type NavSection =
  | 'dashboard'
  | 'templates'
  | 'intro-creator'
  | 'designs'
  | 'exports'
  | 'settings';

export type TemplateId =
  | 'kick-classic'
  | 'neon-green'
  | 'modern-profile'
  | 'gaming-hud'
  | 'minimal-notification'
  | 'glowing-username'
  | 'animated-counter'
  | 'cyberpunk-kick'
  | 'glassmorphism-card'
  | 'esports-banner'
  | 'follow-button'
  | 'identity-reveal';

export type CropShape = 'circle' | 'square';
export type ButtonShape = 'pill' | 'rounded' | 'square';
export type SubscribeAnimation =
  | 'none'
  | 'fade-in'
  | 'slide-in'
  | 'scale-reveal'
  | 'glow-pulse';

export type AlternatingTransition =
  | 'fade'
  | 'slide'
  | 'scale'
  | 'crossfade'
  | 'glow-reveal';

export type EntranceAnimation =
  | 'slide-left'
  | 'slide-right'
  | 'fade-in'
  | 'scale-reveal'
  | 'smooth-zoom'
  | 'text-reveal';

export type ExitAnimation =
  | 'none'
  | 'fade-out'
  | 'slide-left'
  | 'slide-right'
  | 'scale-out';

export interface AnimationEffects {
  neonGlow: boolean;
  borderAnimation: boolean;
  textReveal: boolean;
  pulseEffect: boolean;
  rotatingLight: boolean;
  counterAnimation: boolean;
}

export interface ProfileImageConfig {
  dataUrl: string | null;
  fileName: string | null;
  cropShape: CropShape;
  zoom: number;
  offsetX: number;
  offsetY: number;
  visible: boolean;
}

export interface UsernameConfig {
  text: string;
  fontSize: number;
  bold: boolean;
  uppercase: boolean;
  visible: boolean;
  offsetX: number;
  offsetY: number;
}

export interface FollowerConfig {
  count: number;
  commaFormat: boolean;
  label: string;
  animateCountUp: boolean;
  visible: boolean;
}

export interface FollowButtonConfig {
  text: string;
  shape: ButtonShape;
  glow: boolean;
  pulse: boolean;
  visible: boolean;
}

export interface SubscribeButtonConfig {
  enabled: boolean;
  text: string;
  backgroundColor: string;
  textColor: string;
  size: number;
  borderRadius: number;
  glow: boolean;
  spacing: number;
  animation: SubscribeAnimation;
}

export interface AlternatingConfig {
  enabled: boolean;
  followDuration: number;
  subscribeDuration: number;
  transitionDuration: number;
  transition: AlternatingTransition;
  loop: boolean;
}

export interface ChannelDetailsConfig {
  title: string;
  subtitle: string;
  socialUsername: string;
  showTitle: boolean;
  showSubtitle: boolean;
  showSocial: boolean;
  showKickBadge: boolean;
}

export interface AnimationConfig {
  entrance: EntranceAnimation;
  exit: ExitAnimation;
  effects: AnimationEffects;
  duration: number;
  speed: number;
  delay: number;
  loop: boolean;
}

export interface AppearanceConfig {
  accentColor: string;
  scale: number;
  positionX: number;
  positionY: number;
  cardOpacity: number;
}

export interface OverlayProject {
  id: string;
  name: string;
  templateId: TemplateId;
  profile: ProfileImageConfig;
  username: UsernameConfig;
  followers: FollowerConfig;
  followButton: FollowButtonConfig;
  subscribeButton: SubscribeButtonConfig;
  alternating: AlternatingConfig;
  details: ChannelDetailsConfig;
  animation: AnimationConfig;
  appearance: AppearanceConfig;
  updatedAt: string;
}

export type PreviewBackdropMode = 'checkerboard' | 'black' | 'white' | 'custom';

export type ExportFormat = 'webm' | 'png-sequence' | 'gif' | 'png';
export type ResolutionPreset = '1920x1080' | '1080x1080' | '1280x720' | 'custom';
export type ExportQuality = 'medium' | 'high' | 'ultra';
export type WebMEnginePreference = 'auto' | 'webcodecs' | 'ffmpeg';

export interface ExportConfig {
  format: ExportFormat;
  resolutionPreset: ResolutionPreset;
  width: number;
  height: number;
  fps: 30 | 60;
  duration: number;
  quality: ExportQuality;
  transparentBackground: boolean;
  engine: WebMEnginePreference;
}

export interface ExportHistoryItem {
  id: string;
  projectName: string;
  templateId: TemplateId;
  format: ExportFormat;
  width: number;
  height: number;
  fps: number;
  duration: number;
  fileSizeBytes: number;
  alphaVerified: boolean;
  engineUsed: string;
  createdAt: string;
  filename: string;
  downloadUrl?: string;
}

export interface UserSettings {
  defaultFps: 30 | 60;
  defaultResolution: ResolutionPreset;
  defaultQuality: ExportQuality;
  defaultEngine: WebMEnginePreference;
  autoVerifyAlpha: boolean;
  reducedMotionUi: boolean;
}

export interface TemplateMetadata {
  id: TemplateId;
  name: string;
  category: 'Banners' | 'HUD & Gaming' | 'Minimal & Glass' | 'Interactive & Reveals';
  badge: string;
  description: string;
  recommendedPreset: ResolutionPreset;
  defaultEntrance: EntranceAnimation;
  defaultExit: ExitAnimation;
  defaultEffects: Partial<AnimationEffects>;
}
