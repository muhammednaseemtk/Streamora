import type {
  AiChannelBranding,
  AiColorThemeId,
  AiEffectFlags,
  AiIntroProject,
  AiIntroScene,
  AiSceneAnimation,
  AiSceneAudioSfx,
  AiSceneBackground,
  AiSceneCamera,
  AiSceneSubject,
  AiStyleSettings,
  AiVisualStyleId,
} from '../../types/aiIntro';

export const AI_COLOR_THEMES: Array<{
  id: AiColorThemeId;
  name: string;
  primary: string;
  secondary: string;
}> = [
  { id: 'electric-blue', name: 'Electric Blue', primary: '#00A3FF', secondary: '#00E5FF' },
  { id: 'neon-green', name: 'Neon Green', primary: '#53FC18', secondary: '#10B981' },
  { id: 'red-black', name: 'Red & Black', primary: '#EF4444', secondary: '#991B1B' },
  { id: 'purple-cyberpunk', name: 'Purple Cyberpunk', primary: '#A855F7', secondary: '#EC4899' },
  { id: 'gold-black', name: 'Gold & Black', primary: '#F59E0B', secondary: '#FDE047' },
  { id: 'ice-blue', name: 'Ice Blue', primary: '#7DD3FC', secondary: '#E0F2FE' },
  { id: 'custom', name: 'Custom Colors', primary: '#53FC18', secondary: '#00E5FF' },
];

export const AI_VISUAL_STYLES: Array<{
  id: AiVisualStyleId;
  name: string;
}> = [
  { id: 'cinematic-3d', name: 'Cinematic 3D' },
  { id: 'futuristic-gaming', name: 'Futuristic Gaming' },
  { id: 'cyberpunk', name: 'Cyberpunk' },
  { id: 'esports', name: 'Esports' },
  { id: 'dark-fantasy', name: 'Dark Fantasy' },
  { id: 'minimal-gaming', name: 'Minimal Gaming' },
  { id: 'sci-fi', name: 'Sci-Fi' },
  { id: 'realistic-gaming', name: 'Realistic Gaming' },
];

export const EXAMPLE_INTRO_PROMPTS: Array<{
  title: string;
  prompt: string;
}> = [
  {
    title: 'Cinematic 3D Blue Lightning Warrior',
    prompt:
      'Create a cinematic 3D gaming intro for my channel DARKKINGGAMING. Start with a black screen, blue lightning, electric particles and cinematic smoke. Reveal a mysterious gaming warrior, then display my channel name with metallic 3D typography and glowing blue effects. End with STREAM STARTING SOON.',
  },
  {
    title: 'Neon Green Kick Esports Reveal',
    prompt:
      'Create an esports gaming intro for my channel KICKPRO. Open with neon green light streaks and dark arena smoke, trigger an energy explosion to reveal my logo, then slam the channel name with glowing neon green typography. End with LIVE ON KICK.',
  },
  {
    title: 'Purple Cyberpunk Glitch Intro',
    prompt:
      'Create a cyberpunk gaming intro for CYBERKNIGHT. Start with a futuristic neon grid, glitch distortion, and electric particles. Reveal a cyber emblem with RGB split, display my username in bold futuristic text, and end with WELCOME TO THE STREAM.',
  },
  {
    title: 'Red & Gold Dark Fantasy Boss Intro',
    prompt:
      'Create a dark fantasy gaming intro for SHADOWBLADE. Begin with fire embers, dark smoke, and red lightning. Reveal a mysterious warrior silhouette with bass impact, then ignite my channel name in gold and red. End with BATTLE BEGINS SOON.',
  },
];

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function extractChannelNameFromPrompt(prompt: string): string | null {
  const patterns = [
    /(?:for\s+(?:my\s+)?channel\s+|channel\s*:\s*|named\s+|called\s+)([A-Za-z0-9_.-]{2,32})/i,
    /(?:for\s+)([A-Z0-9_]{3,24})(?:\.|,|\s|$)/,
  ];
  for (const re of patterns) {
    const m = prompt.match(re);
    if (m && m[1]) {
      return m[1].trim().replace(/[.,!?;:]+$/, '');
    }
  }
  return null;
}

export function extractEndingTextFromPrompt(prompt: string): string | null {
  const m = prompt.match(
    /(?:end(?:ing)?\s+with|finish\s+with|final\s+text\s*:?)\s+["']?([A-Za-z0-9\s!.'-]{3,45})["']?\.?$/i
  );
  if (m && m[1]) {
    return m[1].trim().replace(/\.$/, '');
  }
  return null;
}

export function detectThemeFromPrompt(prompt: string): AiColorThemeId | null {
  const p = prompt.toLowerCase();
  if (p.includes('blue') && (p.includes('ice') || p.includes('frost'))) return 'ice-blue';
  if (p.includes('electric blue') || p.includes('glowing blue') || p.includes('blue lightning')) {
    return 'electric-blue';
  }
  if (p.includes('neon green') || p.includes('green')) return 'neon-green';
  if (p.includes('purple') || p.includes('magenta') || p.includes('cyberpunk')) {
    return 'purple-cyberpunk';
  }
  if (p.includes('gold') || p.includes('amber') || p.includes('yellow')) return 'gold-black';
  if (p.includes('red') || p.includes('crimson') || p.includes('fire')) return 'red-black';
  if (p.includes('blue')) return 'electric-blue';
  return null;
}

export function detectStyleFromPrompt(prompt: string): AiVisualStyleId | null {
  const p = prompt.toLowerCase();
  if (p.includes('cyberpunk')) return 'cyberpunk';
  if (p.includes('esports') || p.includes('tournament')) return 'esports';
  if (p.includes('dark fantasy') || p.includes('fantasy')) return 'dark-fantasy';
  if (p.includes('sci-fi') || p.includes('scifi')) return 'sci-fi';
  if (p.includes('futuristic')) return 'futuristic-gaming';
  if (p.includes('minimal')) return 'minimal-gaming';
  if (p.includes('realistic')) return 'realistic-gaming';
  if (p.includes('3d') || p.includes('cinematic')) return 'cinematic-3d';
  return null;
}

export function detectEffectsFromPrompt(
  prompt: string,
  fallback: AiEffectFlags
): AiEffectFlags {
  const p = prompt.toLowerCase();
  const hasAny =
    /lightning|particle|smoke|fire|flame|explo|glitch|neon|glow|distort|streak|lens|flare/.test(
      p
    );
  if (!hasAny) return { ...fallback };

  return {
    lightning: p.includes('lightning') || p.includes('thunder') || p.includes('bolt'),
    electricParticles: p.includes('particle') || p.includes('electric') || p.includes('spark'),
    smoke: p.includes('smoke') || p.includes('fog') || p.includes('mist'),
    fire: p.includes('fire') || p.includes('flame') || p.includes('ember'),
    energyExplosion: p.includes('explosion') || p.includes('burst') || p.includes('shockwave'),
    glitch: p.includes('glitch') || p.includes('rgb'),
    neonGlow: p.includes('glow') || p.includes('neon') || true,
    digitalDistortion: p.includes('distortion') || p.includes('glitch') || p.includes('cyber'),
    lightStreaks: p.includes('streak') || p.includes('laser') || p.includes('speed'),
    cinematicLens: p.includes('cinematic') || p.includes('lens') || p.includes('3d'),
  };
}

export function scaleSceneDurations(
  scenes: AiIntroScene[],
  targetTotalSeconds: number
): AiIntroScene[] {
  if (scenes.length === 0) return scenes;
  const target = Math.max(2, targetTotalSeconds);
  const currentSum = scenes.reduce((acc, s) => acc + Math.max(0.5, s.duration), 0);
  const factor = target / Math.max(0.5, currentSum);

  let running = 0;
  return scenes.map((scene, idx) => {
    if (idx === scenes.length - 1) {
      const rem = Math.max(0.5, +(target - running).toFixed(2));
      return { ...scene, duration: rem };
    }
    const d = Math.max(0.5, +(scene.duration * factor).toFixed(2));
    running += d;
    return { ...scene, duration: d };
  });
}

export function generateScenesFromPrompt(
  prompt: string,
  totalDuration: number,
  branding: AiChannelBranding,
  style: AiStyleSettings,
  transparentMode = false
): {
  scenes: AiIntroScene[];
  resolvedBranding: AiChannelBranding;
  resolvedStyle: AiStyleSettings;
} {
  const extractedChannel = extractChannelNameFromPrompt(prompt);
  const extractedEnding = extractEndingTextFromPrompt(prompt);
  const detectedTheme = detectThemeFromPrompt(prompt);
  const detectedStyle = detectStyleFromPrompt(prompt);
  const detectedEffects = detectEffectsFromPrompt(prompt, style.effects);

  const channelName =
    branding.channelName.trim() || extractedChannel || 'DARKKINGGAMING';
  const username = branding.username.trim() || channelName;
  const mainTitle = branding.customTitle.trim() || username;
  const subtitle = branding.subtitle.trim() || 'WELCOME TO MY CHANNEL';
  const endingText =
    branding.endingText.trim() || extractedEnding || 'STREAM STARTING SOON';

  const resolvedBranding: AiChannelBranding = {
    ...branding,
    channelName,
    username,
    endingText,
  };

  const themeId = detectedTheme || style.colorTheme;
  const themeDef =
    AI_COLOR_THEMES.find((t) => t.id === themeId) || AI_COLOR_THEMES[0];

  const resolvedStyle: AiStyleSettings = {
    ...style,
    colorTheme: themeId,
    primaryColor:
      themeId === 'custom' ? style.primaryColor : themeDef.primary,
    secondaryColor:
      themeId === 'custom' ? style.secondaryColor : themeDef.secondary,
    visualStyle: detectedStyle || style.visualStyle,
    effects: detectedEffects,
  };

  const pLower = prompt.toLowerCase();
  const wantsWarrior =
    pLower.includes('warrior') ||
    pLower.includes('character') ||
    pLower.includes('knight') ||
    pLower.includes('silhouette') ||
    pLower.includes('hero');

  const openingBg: AiSceneBackground = transparentMode
    ? 'transparent'
    : detectedEffects.fire
      ? 'fire-ember'
      : detectedEffects.smoke
        ? 'smoke-chamber'
        : 'dark-void';

  const midBg: AiSceneBackground = transparentMode
    ? 'transparent'
    : resolvedStyle.visualStyle === 'cyberpunk' ||
        resolvedStyle.visualStyle === 'sci-fi'
      ? 'cyber-grid'
      : 'neon-arena';

  const rawScenes: AiIntroScene[] = [
    {
      id: uid('scene'),
      title: 'Scene 1 – Opening Atmosphere',
      duration: 3,
      description: `Dark atmospheric intro with ${
        detectedEffects.lightning ? 'electric lightning bolts, ' : ''
      }${detectedEffects.electricParticles ? 'glowing particles, ' : ''}${
        detectedEffects.smoke ? 'cinematic smoke, ' : ''
      }and slow camera push-in.`,
      background: openingBg,
      subject: 'none',
      camera: 'slow-push',
      animation: detectedEffects.smoke ? 'smoke-reveal' : 'fade-in',
      effects: { ...detectedEffects },
      primaryText: '',
      secondaryText: '',
      audioSfx: detectedEffects.lightning ? 'electric-zap' : 'whoosh',
      transition: 'crossfade',
    },
    {
      id: uid('scene'),
      title: wantsWarrior
        ? 'Scene 2 – Warrior Reveal'
        : 'Scene 2 – Emblem Reveal',
      duration: 3,
      description: wantsWarrior
        ? 'Reveal a mysterious glowing gaming warrior silhouette emerging through energy and smoke.'
        : 'Reveal a futuristic glowing gaming emblem with dynamic camera orbit and energy shockwave.',
      background: midBg,
      subject: wantsWarrior ? 'warrior-silhouette' : 'cyber-emblem',
      camera: 'cinematic-orbit',
      animation: detectedEffects.glitch ? 'glitch' : 'zoom-reveal',
      effects: {
        ...detectedEffects,
        energyExplosion: detectedEffects.energyExplosion || true,
      },
      primaryText: '',
      secondaryText: subtitle,
      audioSfx: 'energy-rise',
      transition: 'flash',
    },
    {
      id: uid('scene'),
      title: 'Scene 3 – Channel & Logo Reveal',
      duration: 4,
      description: `Display ${mainTitle} channel logo and username with ${
        resolvedStyle.visualStyle === 'cinematic-3d'
          ? 'metallic 3D typography'
          : 'high-impact gaming typography'
      } and glowing energy effects.`,
      background: midBg,
      subject: 'channel-title',
      camera: 'shake-impact',
      animation:
        resolvedStyle.visualStyle === 'cinematic-3d'
          ? 'metallic-3d'
          : detectedEffects.glitch
            ? 'rgb-split'
            : 'zoom-reveal',
      effects: { ...detectedEffects, neonGlow: true, lightStreaks: true },
      primaryText: mainTitle,
      secondaryText: subtitle,
      audioSfx: 'bass-impact',
      transition: 'zoom-cut',
    },
    {
      id: uid('scene'),
      title: 'Scene 4 – Final Branding Screen',
      duration: 5,
      description: `Final channel branding for ${mainTitle} with "${endingText}" callout, smooth outro animation, and audio fade-out.`,
      background: transparentMode ? 'transparent' : 'neon-arena',
      subject: 'ending-screen',
      camera: 'slow-push',
      animation: 'slide-up',
      effects: {
        ...detectedEffects,
        glitch: false,
        energyExplosion: false,
        neonGlow: true,
      },
      primaryText: endingText,
      secondaryText: mainTitle,
      audioSfx: detectedEffects.energyExplosion ? 'explosion' : 'neon-hum',
      transition: 'crossfade',
    },
  ];

  return {
    scenes: scaleSceneDurations(rawScenes, totalDuration),
    resolvedBranding,
    resolvedStyle,
  };
}

export function regenerateSingleScene(
  existing: AiIntroScene,
  index: number,
  prompt: string,
  branding: AiChannelBranding,
  style: AiStyleSettings
): AiIntroScene {
  const { scenes } = generateScenesFromPrompt(
    prompt,
    existing.duration * 4,
    branding,
    style,
    existing.background === 'transparent'
  );
  const template = scenes[index % scenes.length];
  const cameras: AiSceneCamera[] = [
    'slow-push',
    'cinematic-orbit',
    'pan-left',
    'pan-right',
    'shake-impact',
  ];
  const anims: AiSceneAnimation[] = [
    'zoom-reveal',
    'metallic-3d',
    'energy-burst',
    'smoke-reveal',
    'slide-up',
    'glitch',
  ];
  const sfxList: AiSceneAudioSfx[] = [
    'bass-impact',
    'electric-zap',
    'whoosh',
    'explosion',
    'energy-rise',
  ];
  const subjects: AiSceneSubject[] = [
    'warrior-silhouette',
    'cyber-emblem',
    'channel-logo',
    'channel-title',
    'ending-screen',
  ];

  const nextCam =
    cameras[(cameras.indexOf(existing.camera) + 1) % cameras.length];
  const nextAnim =
    anims[(anims.indexOf(existing.animation) + 1) % anims.length];
  const nextSfx =
    sfxList[(sfxList.indexOf(existing.audioSfx) + 1) % sfxList.length];

  return {
    ...template,
    id: existing.id,
    title: existing.title,
    duration: existing.duration,
    camera: nextCam,
    animation: nextAnim,
    audioSfx: nextSfx,
    subject:
      existing.subject === 'none'
        ? subjects[index % subjects.length]
        : existing.subject,
  };
}

export function createDefaultAiIntroProject(): AiIntroProject {
  const defaultPrompt = EXAMPLE_INTRO_PROMPTS[0].prompt;
  const branding: AiChannelBranding = {
    channelName: 'DARKKINGGAMING',
    username: 'DARKKINGGAMING',
    logoDataUrl: null,
    logoMediaId: null,
    logoFileName: null,
    profileDataUrl: null,
    profileMediaId: null,
    profileFileName: null,
    customTitle: 'DARKKINGGAMING',
    subtitle: 'WELCOME TO MY CHANNEL',
    endingText: 'STREAM STARTING SOON',
  };
  const style: AiStyleSettings = {
    colorTheme: 'electric-blue',
    primaryColor: '#00A3FF',
    secondaryColor: '#00E5FF',
    visualStyle: 'cinematic-3d',
    effects: {
      lightning: true,
      electricParticles: true,
      smoke: true,
      fire: false,
      energyExplosion: true,
      glitch: false,
      neonGlow: true,
      digitalDistortion: false,
      lightStreaks: true,
      cinematicLens: true,
    },
  };

  const { scenes } = generateScenesFromPrompt(
    defaultPrompt,
    15,
    branding,
    style,
    false
  );

  return {
    id:
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `ai_intro_${Date.now()}`,
    name: 'DARKKINGGAMING Cinematic Intro',
    prompt: defaultPrompt,
    totalDuration: 15,
    generationMode: 'template-engine',
    branding,
    style,
    scenes,
    audio: {
      masterMuted: false,
      musicMediaId: null,
      musicFileName: null,
      musicVolume: 0.65,
      fadeIn: 0.6,
      fadeOut: 1.0,
      sfxVolume: 0.8,
    },
    updatedAt: new Date().toISOString(),
  };
}
