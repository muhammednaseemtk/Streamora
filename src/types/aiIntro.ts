export type AiColorThemeId =
  | 'electric-blue'
  | 'neon-green'
  | 'red-black'
  | 'purple-cyberpunk'
  | 'gold-black'
  | 'ice-blue'
  | 'custom';

export type AiVisualStyleId =
  | 'cinematic-3d'
  | 'futuristic-gaming'
  | 'cyberpunk'
  | 'esports'
  | 'dark-fantasy'
  | 'minimal-gaming'
  | 'sci-fi'
  | 'realistic-gaming';

export interface AiEffectFlags {
  lightning: boolean;
  electricParticles: boolean;
  smoke: boolean;
  fire: boolean;
  energyExplosion: boolean;
  glitch: boolean;
  neonGlow: boolean;
  digitalDistortion: boolean;
  lightStreaks: boolean;
  cinematicLens: boolean;
}

export type AiSceneBackground =
  | 'dark-void'
  | 'cyber-grid'
  | 'neon-arena'
  | 'smoke-chamber'
  | 'fire-ember'
  | 'transparent';

export type AiSceneSubject =
  | 'none'
  | 'warrior-silhouette'
  | 'cyber-emblem'
  | 'channel-logo'
  | 'channel-title'
  | 'ending-screen';

export type AiSceneCamera =
  | 'static'
  | 'slow-push'
  | 'pan-left'
  | 'pan-right'
  | 'cinematic-orbit'
  | 'shake-impact';

export type AiSceneAnimation =
  | 'fade-in'
  | 'zoom-reveal'
  | 'metallic-3d'
  | 'glitch'
  | 'rgb-split'
  | 'energy-burst'
  | 'smoke-reveal'
  | 'slide-up';

export type AiSceneAudioSfx =
  | 'none'
  | 'bass-impact'
  | 'electric-zap'
  | 'whoosh'
  | 'explosion'
  | 'neon-hum'
  | 'energy-rise';

export type AiSceneTransition = 'crossfade' | 'flash' | 'zoom-cut' | 'glitch-cut';

export interface AiIntroScene {
  id: string;
  title: string;
  duration: number; // seconds
  description: string;
  background: AiSceneBackground;
  subject: AiSceneSubject;
  camera: AiSceneCamera;
  animation: AiSceneAnimation;
  effects: AiEffectFlags;
  primaryText: string;
  secondaryText: string;
  audioSfx: AiSceneAudioSfx;
  transition: AiSceneTransition;
}

export interface AiChannelBranding {
  channelName: string;
  username: string;
  logoDataUrl: string | null;
  logoMediaId: string | null;
  logoFileName: string | null;
  profileDataUrl: string | null;
  profileMediaId: string | null;
  profileFileName: string | null;
  customTitle: string;
  subtitle: string;
  endingText: string;
}

export interface AiStyleSettings {
  colorTheme: AiColorThemeId;
  primaryColor: string;
  secondaryColor: string;
  visualStyle: AiVisualStyleId;
  effects: AiEffectFlags;
}

export interface AiAudioSettings {
  masterMuted: boolean;
  musicMediaId: string | null;
  musicFileName: string | null;
  musicVolume: number;
  fadeIn: number;
  fadeOut: number;
  sfxVolume: number;
}

export type AiGenerationMode = 'template-engine' | 'external-ai-provider';

export interface AiProviderConfig {
  providerName: string;
  endpointUrl: string;
  apiKey: string;
}

export interface SavedPromptEntry {
  id: string;
  prompt: string;
  createdAt: string;
  isStarred?: boolean;
}

export interface AiIntroProject {
  id: string;
  name: string;
  prompt: string;
  totalDuration: number;
  generationMode: AiGenerationMode;
  branding: AiChannelBranding;
  style: AiStyleSettings;
  scenes: AiIntroScene[];
  audio: AiAudioSettings;
  updatedAt: string;
}

export interface AiExportHistoryItem {
  id: string;
  projectId: string;
  projectName: string;
  format: 'mp4' | 'webm' | 'webm-alpha' | 'png-sequence';
  width: number;
  height: number;
  fps: number;
  duration: number;
  fileSizeBytes: number;
  alphaVerified: boolean;
  hasAudio: boolean;
  engineUsed: string;
  filename: string;
  createdAt: string;
  downloadUrl?: string;
}
