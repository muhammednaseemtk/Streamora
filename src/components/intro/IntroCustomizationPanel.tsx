import React, { useRef, useState } from 'react';
import {
  Film,
  Image as ImageIcon,
  Music,
  Plus,
  Sparkles,
  Trash2,
  Type,
  Upload,
  User,
  Volume2,
  Wand2,
} from 'lucide-react';
import type {
  BuiltinSfxPreset,
  GamingBackgroundStyle,
  IntroBackgroundMode,
  IntroElementAnimation,
  IntroEntranceAnimation,
  IntroExitAnimation,
  IntroProject,
  IntroSfxClip,
  IntroTextElement,
  SfxSyncEvent,
} from '../../types/intro';
import { IntroLiveAudioController } from '../../engine/intro/introAudioEngine';
import { saveMediaBlob } from '../../utils/introMediaDb';
import { processProfileImageFile } from '../../utils/imageUtils';

export type IntroEditorTab =
  | 'branding'
  | 'text'
  | 'animations'
  | 'background'
  | 'audio';

interface IntroCustomizationPanelProps {
  project: IntroProject;
  activeTab: IntroEditorTab;
  onChangeTab: (tab: IntroEditorTab) => void;
  onUpdateProject: (updater: (prev: IntroProject) => IntroProject) => void;
}

const FONT_OPTIONS = [
  'Inter',
  'Rajdhani',
  'Orbitron',
  'Bebas Neue',
  'Montserrat',
  'JetBrains Mono',
  'Oswald',
  'Space Grotesk',
  'system-ui',
];

const ENTRANCE_OPTIONS: Array<{ id: IntroEntranceAnimation; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'fade-in', label: 'Fade In' },
  { id: 'zoom-reveal', label: 'Zoom Reveal' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'slide-left', label: 'Slide Left' },
  { id: 'slide-right', label: 'Slide Right' },
  { id: 'logo-rotation', label: 'Logo Rotation' },
  { id: 'glitch', label: 'Glitch Effect' },
  { id: 'rgb-split', label: 'RGB Split' },
  { id: 'smoke-reveal', label: 'Smoke Reveal' },
  { id: 'energy-burst', label: 'Energy Burst' },
  { id: 'text-typing', label: 'Text Typing' },
  { id: 'cinematic-camera', label: 'Cinematic Camera' },
];

const EXIT_OPTIONS: Array<{ id: IntroExitAnimation; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'fade-out', label: 'Fade Out' },
  { id: 'zoom-out', label: 'Zoom Out' },
  { id: 'slide-down', label: 'Slide Down' },
  { id: 'glitch-out', label: 'Glitch Out' },
  { id: 'smoke-out', label: 'Smoke Out' },
];

export const IntroCustomizationPanel: React.FC<IntroCustomizationPanelProps> = ({
  project,
  activeTab,
  onChangeTab,
  onUpdateProject,
}) => {
  const [selectedTextKey, setSelectedTextKey] = useState<
    'mainTitle' | 'subtitle' | 'additionalText' | 'socialText'
  >('mainTitle');
  const [animTarget, setAnimTarget] = useState<
    'logo' | 'mainTitle' | 'subtitle' | 'additionalText'
  >('logo');
  const audioPreviewRef = useRef<IntroLiveAudioController | null>(null);

  const getAudioPreview = () => {
    if (!audioPreviewRef.current) {
      audioPreviewRef.current = new IntroLiveAudioController();
    }
    return audioPreviewRef.current;
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const mediaId = `logo_${Date.now()}`;
    await saveMediaBlob(mediaId, file, file.name);
    const { dataUrl } = await processProfileImageFile(file, 1024);
    onUpdateProject((p) => ({
      ...p,
      logo: {
        ...p.logo,
        dataUrl,
        mediaId,
        fileName: file.name,
        visible: true,
      },
    }));
  };

  const handleUploadProfile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const mediaId = `profile_${Date.now()}`;
    await saveMediaBlob(mediaId, file, file.name);
    const { dataUrl } = await processProfileImageFile(file, 640);
    onUpdateProject((p) => ({
      ...p,
      branding: {
        ...p.branding,
        profileDataUrl: dataUrl,
        profileMediaId: mediaId,
        profileFileName: file.name,
      },
    }));
  };

  const handleUploadBgImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const mediaId = `bgimg_${Date.now()}`;
    await saveMediaBlob(mediaId, file, file.name);
    const { dataUrl } = await processProfileImageFile(file, 1920);
    onUpdateProject((p) => ({
      ...p,
      background: {
        ...p.background,
        mode: 'image',
        imageDataUrl: dataUrl,
        imageMediaId: mediaId,
        imageFileName: file.name,
      },
    }));
  };

  const handleUploadBgVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const mediaId = `bgvid_${Date.now()}`;
    await saveMediaBlob(mediaId, file, file.name);
    onUpdateProject((p) => ({
      ...p,
      background: {
        ...p.background,
        mode: 'video',
        videoMediaId: mediaId,
        videoFileName: file.name,
      },
    }));
  };

  const handleUploadMusic = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const mediaId = `music_${Date.now()}`;
    await saveMediaBlob(mediaId, file, file.name);
    onUpdateProject((p) => ({
      ...p,
      audio: {
        ...p.audio,
        music: {
          ...p.audio.music,
          enabled: true,
          mediaId,
          fileName: file.name,
          muted: false,
        },
      },
    }));
  };

  const handleUploadCustomSfx = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const mediaId = `sfx_${Date.now()}`;
    await saveMediaBlob(mediaId, file, file.name);
    const newClip: IntroSfxClip = {
      id: `sfx_${Date.now()}`,
      name: file.name.replace(/\.[^.]+$/, ''),
      mediaId,
      fileName: file.name,
      builtinPreset: 'custom',
      volume: 0.8,
      startTime: 0.5,
      duration: 1.5,
      syncEvent: 'logo-reveal',
      fadeIn: 0.05,
      fadeOut: 0.2,
      muted: false,
    };
    onUpdateProject((p) => ({
      ...p,
      audio: {
        ...p.audio,
        sfx: [...p.audio.sfx, newClip],
      },
    }));
  };

  const addBuiltinSfx = (preset: BuiltinSfxPreset) => {
    const labels: Record<BuiltinSfxPreset, string> = {
      whoosh: 'Energy Whoosh',
      impact: 'Bass Impact',
      'neon-hum': 'Neon Hum',
      'glitch-zap': 'Glitch Zap',
      'energy-rise': 'Energy Rise',
      custom: 'Custom SFX',
    };
    const newClip: IntroSfxClip = {
      id: `sfx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: labels[preset],
      mediaId: null,
      fileName: null,
      builtinPreset: preset,
      volume: 0.75,
      startTime: 0.4,
      duration: 1.2,
      syncEvent: 'logo-reveal',
      fadeIn: 0.04,
      fadeOut: 0.25,
      muted: false,
    };
    onUpdateProject((p) => ({
      ...p,
      audio: { ...p.audio, sfx: [...p.audio.sfx, newClip] },
    }));
  };

  const tabs: Array<{
    id: IntroEditorTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'branding', label: 'Branding & Logo', icon: User },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'animations', label: 'Animations', icon: Sparkles },
    { id: 'background', label: 'Background', icon: ImageIcon },
    { id: 'audio', label: 'Audio & SFX', icon: Music },
  ];

  const activeTextEl = project.texts[selectedTextKey];

  const updateTextEl = (
    updater: (el: IntroTextElement) => IntroTextElement
  ) => {
    onUpdateProject((p) => ({
      ...p,
      texts: {
        ...p.texts,
        [selectedTextKey]: updater(p.texts[selectedTextKey]),
      },
    }));
  };

  const activeAnim: IntroElementAnimation =
    animTarget === 'logo'
      ? project.logo.animation
      : project.texts[animTarget].animation;

  const updateTargetAnim = (
    updater: (a: IntroElementAnimation) => IntroElementAnimation
  ) => {
    onUpdateProject((p) => {
      if (animTarget === 'logo') {
        return { ...p, logo: { ...p.logo, animation: updater(p.logo.animation) } };
      }
      return {
        ...p,
        texts: {
          ...p.texts,
          [animTarget]: {
            ...p.texts[animTarget],
            animation: updater(p.texts[animTarget].animation),
          },
        },
      };
    });
  };

  return (
    <div className="rounded-2xl bg-[#14191D] border border-white/10 overflow-hidden flex flex-col">
      {/* Tab Bar */}
      <div className="flex overflow-x-auto border-b border-white/10 bg-[#0F1317] px-2 pt-2 gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              data-testid={`intro-tab-${tab.id}`}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-t-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                active
                  ? 'bg-[#14191D] text-[#53FC18] border-t border-x border-white/10'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="p-4 space-y-5 max-h-[620px] overflow-y-auto">
        {activeTab === 'branding' && (
          <div className="space-y-5">
            {/* Logo & Profile Uploads */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center gap-3 rounded-xl bg-[#0F1317] border border-dashed border-white/20 p-3 hover:border-[#53FC18]/60 cursor-pointer transition">
                <div className="h-11 w-11 rounded-lg bg-white/5 flex items-center justify-center overflow-hidden shrink-0">
                  {project.logo.dataUrl ? (
                    <img
                      src={project.logo.dataUrl}
                      alt="Channel Logo"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <Upload className="h-5 w-5 text-[#53FC18]" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">
                    Upload Channel Logo
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {project.logo.fileName || 'PNG (transparent), JPG, WEBP'}
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadLogo}
                  data-testid="intro-logo-upload"
                  className="hidden"
                />
              </label>

              <label className="flex items-center gap-3 rounded-xl bg-[#0F1317] border border-dashed border-white/20 p-3 hover:border-[#53FC18]/60 cursor-pointer transition">
                <div className="h-11 w-11 rounded-lg bg-white/5 flex items-center justify-center overflow-hidden shrink-0">
                  {project.branding.profileDataUrl ? (
                    <img
                      src={project.branding.profileDataUrl}
                      alt="Profile"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User className="h-5 w-5 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">
                    Profile Picture
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {project.branding.profileFileName || 'Optional avatar'}
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadProfile}
                  className="hidden"
                />
              </label>
            </div>

            {/* Channel Text Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Channel Username
                </label>
                <input
                  type="text"
                  value={project.branding.username}
                  data-testid="intro-username-input"
                  onChange={(e) => {
                    const val = e.target.value;
                    onUpdateProject((p) => ({
                      ...p,
                      branding: { ...p.branding, username: val },
                      texts: {
                        ...p.texts,
                        mainTitle: { ...p.texts.mainTitle, text: val },
                      },
                    }));
                  }}
                  className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#53FC18]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Channel Name
                </label>
                <input
                  type="text"
                  value={project.branding.channelName}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      branding: { ...p.branding, channelName: e.target.value },
                    }))
                  }
                  className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#53FC18]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Custom Subtitle
                </label>
                <input
                  type="text"
                  value={project.branding.subtitle}
                  data-testid="intro-subtitle-input"
                  onChange={(e) => {
                    const val = e.target.value;
                    onUpdateProject((p) => ({
                      ...p,
                      branding: { ...p.branding, subtitle: val },
                      texts: {
                        ...p.texts,
                        subtitle: { ...p.texts.subtitle, text: val },
                      },
                    }));
                  }}
                  className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#53FC18]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Custom Tagline
                </label>
                <input
                  type="text"
                  value={project.branding.tagline}
                  onChange={(e) => {
                    const val = e.target.value;
                    onUpdateProject((p) => ({
                      ...p,
                      branding: { ...p.branding, tagline: val },
                      texts: {
                        ...p.texts,
                        additionalText: {
                          ...p.texts.additionalText,
                          text: val,
                        },
                      },
                    }));
                  }}
                  className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#53FC18]"
                />
              </div>
            </div>

            {/* Social Handle */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Social Media Handle (Optional)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={project.texts.socialText.text}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      texts: {
                        ...p.texts,
                        socialText: {
                          ...p.texts.socialText,
                          text: e.target.value,
                        },
                      },
                    }))
                  }
                  placeholder="kick.com/yourchannel"
                  className="flex-1 rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#53FC18]"
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      texts: {
                        ...p.texts,
                        socialText: {
                          ...p.texts.socialText,
                          enabled: !p.texts.socialText.enabled,
                        },
                      },
                    }))
                  }
                  className={`rounded-xl px-3 py-2 text-xs font-bold border cursor-pointer ${
                    project.texts.socialText.enabled
                      ? 'bg-[#53FC18]/20 border-[#53FC18] text-[#53FC18]'
                      : 'bg-[#0F1317] border-white/15 text-slate-400'
                  }`}
                >
                  {project.texts.socialText.enabled ? 'Shown' : 'Hidden'}
                </button>
              </div>
            </div>

            {/* Logo Customization Sliders */}
            <div className="rounded-xl bg-[#0F1317] border border-white/10 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">
                  Logo Transform & Glow
                </span>
                <select
                  value={project.logo.shape}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      logo: {
                        ...p.logo,
                        shape: e.target.value as 'original' | 'circle' | 'rounded',
                      },
                    }))
                  }
                  className="rounded-lg bg-[#14191D] border border-white/15 px-2 py-1 text-[11px] text-white"
                >
                  <option value="original">Original Shape</option>
                  <option value="circle">Circle</option>
                  <option value="rounded">Rounded Square</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Logo Size</span>
                    <span>{project.logo.size}px</span>
                  </div>
                  <input
                    type="range"
                    min={80}
                    max={480}
                    value={project.logo.size}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        logo: { ...p.logo, size: Number(e.target.value) },
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Rotation</span>
                    <span>{project.logo.rotation}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={project.logo.rotation}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        logo: { ...p.logo, rotation: Number(e.target.value) },
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Position X</span>
                    <span>{project.logo.x}%</span>
                  </div>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    value={project.logo.x}
                    data-testid="intro-logo-x-slider"
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        logo: { ...p.logo, x: Number(e.target.value) },
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Position Y</span>
                    <span>{project.logo.y}%</span>
                  </div>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    value={project.logo.y}
                    data-testid="intro-logo-y-slider"
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        logo: { ...p.logo, y: Number(e.target.value) },
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.logo.glowEnabled}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        logo: { ...p.logo, glowEnabled: e.target.checked },
                      }))
                    }
                    className="accent-[#53FC18]"
                  />
                  <span>Neon Glow</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.logo.outlineEnabled}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        logo: { ...p.logo, outlineEnabled: e.target.checked },
                      }))
                    }
                    className="accent-[#53FC18]"
                  />
                  <span>Logo Outline</span>
                </label>

                <input
                  type="color"
                  value={project.logo.outlineColor}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      logo: {
                        ...p.logo,
                        outlineColor: e.target.value,
                        glowColor: e.target.value,
                      },
                    }))
                  }
                  className="h-6 w-8 rounded bg-transparent border border-white/20 cursor-pointer"
                  title="Logo Glow & Outline Color"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'text' && (
          <div className="space-y-4">
            {/* Element Selector */}
            <div className="flex flex-wrap gap-1.5">
              {(
                ['mainTitle', 'subtitle', 'additionalText', 'socialText'] as const
              ).map((key) => {
                const el = project.texts[key];
                const active = selectedTextKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedTextKey(key)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold border cursor-pointer ${
                      active
                        ? 'bg-[#53FC18]/20 border-[#53FC18] text-[#53FC18]'
                        : 'bg-[#0F1317] border-white/10 text-slate-300'
                    }`}
                  >
                    {el.label}
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl bg-[#0F1317] border border-white/10 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeTextEl.enabled}
                    onChange={(e) =>
                      updateTextEl((el) => ({ ...el, enabled: e.target.checked }))
                    }
                    className="accent-[#53FC18]"
                  />
                  <span>Enable Element</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeTextEl.uppercase}
                    onChange={(e) =>
                      updateTextEl((el) => ({
                        ...el,
                        uppercase: e.target.checked,
                      }))
                    }
                    className="accent-[#53FC18]"
                  />
                  <span>Uppercase</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeTextEl.shadowGlow}
                    onChange={(e) =>
                      updateTextEl((el) => ({
                        ...el,
                        shadowGlow: e.target.checked,
                      }))
                    }
                    className="accent-[#53FC18]"
                  />
                  <span>Glow</span>
                </label>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Text Content
                </label>
                <input
                  type="text"
                  value={activeTextEl.text}
                  onChange={(e) =>
                    updateTextEl((el) => ({ ...el, text: e.target.value }))
                  }
                  className="w-full rounded-xl bg-[#14191D] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#53FC18]"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Font Family
                  </label>
                  <select
                    value={activeTextEl.fontFamily}
                    onChange={(e) =>
                      updateTextEl((el) => ({ ...el, fontFamily: e.target.value }))
                    }
                    className="w-full rounded-lg bg-[#14191D] border border-white/15 px-2 py-1.5 text-xs text-white"
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Weight
                  </label>
                  <select
                    value={activeTextEl.fontWeight}
                    onChange={(e) =>
                      updateTextEl((el) => ({
                        ...el,
                        fontWeight: e.target.value as IntroTextElement['fontWeight'],
                      }))
                    }
                    className="w-full rounded-lg bg-[#14191D] border border-white/15 px-2 py-1.5 text-xs text-white"
                  >
                    <option value="400">Regular (400)</option>
                    <option value="600">SemiBold (600)</option>
                    <option value="700">Bold (700)</option>
                    <option value="800">ExtraBold (800)</option>
                    <option value="900">Black (900)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Align & Color
                  </label>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={activeTextEl.align}
                      onChange={(e) =>
                        updateTextEl((el) => ({
                          ...el,
                          align: e.target.value as 'left' | 'center' | 'right',
                        }))
                      }
                      className="flex-1 rounded-lg bg-[#14191D] border border-white/15 px-2 py-1.5 text-xs text-white"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                    <input
                      type="color"
                      value={activeTextEl.color}
                      onChange={(e) =>
                        updateTextEl((el) => ({ ...el, color: e.target.value }))
                      }
                      className="h-8 w-8 rounded bg-transparent border border-white/15 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Font Size</span>
                    <span>{activeTextEl.fontSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={14}
                    max={140}
                    value={activeTextEl.fontSize}
                    onChange={(e) =>
                      updateTextEl((el) => ({
                        ...el,
                        fontSize: Number(e.target.value),
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Letter Spacing</span>
                    <span>{activeTextEl.letterSpacing}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    value={activeTextEl.letterSpacing}
                    onChange={(e) =>
                      updateTextEl((el) => ({
                        ...el,
                        letterSpacing: Number(e.target.value),
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Position X</span>
                    <span>{activeTextEl.x}%</span>
                  </div>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    value={activeTextEl.x}
                    onChange={(e) =>
                      updateTextEl((el) => ({ ...el, x: Number(e.target.value) }))
                    }
                    className="w-full studio-slider"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Position Y</span>
                    <span>{activeTextEl.y}%</span>
                  </div>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    value={activeTextEl.y}
                    onChange={(e) =>
                      updateTextEl((el) => ({ ...el, y: Number(e.target.value) }))
                    }
                    className="w-full studio-slider"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'animations' && (
          <div className="space-y-4">
            {/* Independent Target Selector */}
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['logo', 'Logo'],
                  ['mainTitle', 'Main Title'],
                  ['subtitle', 'Subtitle'],
                  ['additionalText', 'Tagline'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAnimTarget(id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold border cursor-pointer ${
                    animTarget === id
                      ? 'bg-[#53FC18]/20 border-[#53FC18] text-[#53FC18]'
                      : 'bg-[#0F1317] border-white/10 text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="rounded-xl bg-[#0F1317] border border-white/10 p-3.5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Entrance Animation
                  </label>
                  <select
                    value={activeAnim.entrance}
                    onChange={(e) =>
                      updateTargetAnim((a) => ({
                        ...a,
                        entrance: e.target.value as IntroEntranceAnimation,
                      }))
                    }
                    className="w-full rounded-lg bg-[#14191D] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                  >
                    {ENTRANCE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Exit Animation
                  </label>
                  <select
                    value={activeAnim.exit}
                    onChange={(e) =>
                      updateTargetAnim((a) => ({
                        ...a,
                        exit: e.target.value as IntroExitAnimation,
                      }))
                    }
                    className="w-full rounded-lg bg-[#14191D] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                  >
                    {EXIT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Speed</span>
                    <span>{activeAnim.speed}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={3}
                    step={0.05}
                    value={activeAnim.speed}
                    onChange={(e) =>
                      updateTargetAnim((a) => ({
                        ...a,
                        speed: Number(e.target.value),
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Duration</span>
                    <span>{activeAnim.duration}s</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={2.5}
                    step={0.05}
                    value={activeAnim.duration}
                    onChange={(e) =>
                      updateTargetAnim((a) => ({
                        ...a,
                        duration: Number(e.target.value),
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Delay</span>
                    <span>{activeAnim.delay}s</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={3}
                    step={0.1}
                    value={activeAnim.delay}
                    onChange={(e) =>
                      updateTargetAnim((a) => ({
                        ...a,
                        delay: Number(e.target.value),
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeAnim.loop}
                  onChange={(e) =>
                    updateTargetAnim((a) => ({ ...a, loop: e.target.checked }))
                  }
                  className="accent-[#53FC18]"
                />
                <span>Loop Animation on Clip</span>
              </label>
            </div>

            {/* Global FX Toggles */}
            <div className="rounded-xl bg-[#0F1317] border border-white/10 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Wand2 className="h-3.5 w-3.5 text-[#53FC18]" />
                  Scene Visual Effects
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={project.effects.accentColor}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        effects: { ...p.effects, accentColor: e.target.value },
                      }))
                    }
                    className="h-6 w-7 rounded bg-transparent border border-white/15 cursor-pointer"
                    title="Primary Accent Color"
                  />
                  <input
                    type="color"
                    value={project.effects.secondaryColor}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        effects: {
                          ...p.effects,
                          secondaryColor: e.target.value,
                        },
                      }))
                    }
                    className="h-6 w-7 rounded bg-transparent border border-white/15 cursor-pointer"
                    title="Secondary Effect Color"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {(
                  [
                    ['neonGlow', 'Neon Glow'],
                    ['particleAnimation', 'Particles'],
                    ['lightStreaks', 'Light Streaks'],
                    ['smokeReveal', 'Smoke Reveal'],
                    ['energyBurst', 'Energy Burst'],
                    ['glitchEffect', 'Glitch FX'],
                    ['rgbSplit', 'RGB Split'],
                    ['cinematicCamera', 'Camera Move'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 rounded-lg bg-[#14191D] border border-white/10 px-2.5 py-2 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={project.effects[key]}
                      onChange={(e) =>
                        onUpdateProject((p) => ({
                          ...p,
                          effects: { ...p.effects, [key]: e.target.checked },
                        }))
                      }
                      className="accent-[#53FC18]"
                    />
                    <span className="text-[11px] text-slate-200">{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'background' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {(
                [
                  ['transparent', 'Transparent'],
                  ['solid', 'Solid'],
                  ['gradient', 'Gradient'],
                  ['gaming', 'Gaming'],
                  ['image', 'Image'],
                  ['video', 'Video'],
                ] as Array<[IntroBackgroundMode, string]>
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      background: { ...p.background, mode },
                    }))
                  }
                  data-testid={`intro-bg-mode-${mode}`}
                  className={`rounded-lg py-2 px-2 text-[11px] font-bold border cursor-pointer ${
                    project.background.mode === mode
                      ? 'bg-[#53FC18]/20 border-[#53FC18] text-[#53FC18]'
                      : 'bg-[#0F1317] border-white/10 text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {project.background.mode === 'solid' && (
              <div className="flex items-center gap-3 rounded-xl bg-[#0F1317] border border-white/10 p-3">
                <span className="text-xs text-slate-300">Background Color:</span>
                <input
                  type="color"
                  value={project.background.color}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      background: { ...p.background, color: e.target.value },
                    }))
                  }
                  className="h-8 w-12 rounded bg-transparent border border-white/20 cursor-pointer"
                />
              </div>
            )}

            {project.background.mode === 'gradient' && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#0F1317] border border-white/10 p-3">
                <label className="text-xs text-slate-300 flex items-center gap-2">
                  <span>Color A</span>
                  <input
                    type="color"
                    value={project.background.gradientColorA}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        background: {
                          ...p.background,
                          gradientColorA: e.target.value,
                        },
                      }))
                    }
                    className="h-7 w-9 rounded bg-transparent border border-white/20"
                  />
                </label>
                <label className="text-xs text-slate-300 flex items-center gap-2">
                  <span>Color B</span>
                  <input
                    type="color"
                    value={project.background.gradientColorB}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        background: {
                          ...p.background,
                          gradientColorB: e.target.value,
                        },
                      }))
                    }
                    className="h-7 w-9 rounded bg-transparent border border-white/20"
                  />
                </label>
              </div>
            )}

            {project.background.mode === 'gaming' && (
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['cyber-grid', 'Cyber Grid'],
                    ['neon-arena', 'Neon Arena'],
                    ['dark-particles', 'Dark Particles'],
                    ['esports-stage', 'Esports Stage'],
                  ] as Array<[GamingBackgroundStyle, string]>
                ).map(([style, label]) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        background: { ...p.background, gamingStyle: style },
                      }))
                    }
                    className={`rounded-lg py-2 px-3 text-xs font-bold border cursor-pointer ${
                      project.background.gamingStyle === style
                        ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                        : 'bg-[#0F1317] border-white/10 text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {project.background.mode === 'image' && (
              <label className="flex items-center gap-3 rounded-xl bg-[#0F1317] border border-dashed border-white/20 p-3 cursor-pointer hover:border-[#53FC18]/60">
                <ImageIcon className="h-5 w-5 text-[#53FC18]" />
                <span className="text-xs text-slate-200 truncate">
                  {project.background.imageFileName ||
                    'Click to upload custom background image (PNG/JPG/WEBP)'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadBgImage}
                  className="hidden"
                />
              </label>
            )}

            {project.background.mode === 'video' && (
              <label className="flex items-center gap-3 rounded-xl bg-[#0F1317] border border-dashed border-white/20 p-3 cursor-pointer hover:border-[#53FC18]/60">
                <Film className="h-5 w-5 text-[#53FC18]" />
                <span className="text-xs text-slate-200 truncate">
                  {project.background.videoFileName ||
                    'Click to upload custom background video (MP4/WebM)'}
                </span>
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  onChange={handleUploadBgVideo}
                  className="hidden"
                />
              </label>
            )}

            {/* Opacity, Blur, Brightness, Contrast */}
            <div className="rounded-xl bg-[#0F1317] border border-white/10 p-3.5 grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Opacity</span>
                  <span>{Math.round(project.background.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={project.background.opacity}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      background: {
                        ...p.background,
                        opacity: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Blur</span>
                  <span>{project.background.blur}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  value={project.background.blur}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      background: {
                        ...p.background,
                        blur: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Brightness</span>
                  <span>{Math.round(project.background.brightness * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2}
                  step={0.05}
                  value={project.background.brightness}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      background: {
                        ...p.background,
                        brightness: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Contrast</span>
                  <span>{Math.round(project.background.contrast * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2}
                  step={0.05}
                  value={project.background.contrast}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      background: {
                        ...p.background,
                        contrast: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full studio-slider"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'audio' && (
          <div className="space-y-4">
            {/* Background Music */}
            <div className="rounded-xl bg-[#0F1317] border border-white/10 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Music className="h-3.5 w-3.5 text-[#53FC18]" />
                  Background Music (MP3 / WAV)
                </span>
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#53FC18]/15 border border-[#53FC18]/40 px-2.5 py-1 text-[11px] font-bold text-[#53FC18] cursor-pointer">
                  <Upload className="h-3 w-3" />
                  <span>Upload Music</span>
                  <input
                    type="file"
                    accept="audio/mpeg,audio/wav,audio/mp3,audio/*"
                    onChange={handleUploadMusic}
                    data-testid="intro-music-upload"
                    className="hidden"
                  />
                </label>
              </div>

              <div className="text-[11px] text-slate-400">
                {project.audio.music.fileName
                  ? `Loaded: ${project.audio.music.fileName}`
                  : 'No custom music uploaded yet. Upload your own royalty-free MP3 or WAV.'}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Volume</span>
                    <span>{Math.round(project.audio.music.volume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={project.audio.music.volume}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        audio: {
                          ...p.audio,
                          music: {
                            ...p.audio.music,
                            volume: Number(e.target.value),
                          },
                        },
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Fade In</span>
                    <span>{project.audio.music.fadeIn}s</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={3}
                    step={0.1}
                    value={project.audio.music.fadeIn}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        audio: {
                          ...p.audio,
                          music: {
                            ...p.audio.music,
                            fadeIn: Number(e.target.value),
                          },
                        },
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Fade Out</span>
                    <span>{project.audio.music.fadeOut}s</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={3}
                    step={0.1}
                    value={project.audio.music.fadeOut}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        audio: {
                          ...p.audio,
                          music: {
                            ...p.audio.music,
                            fadeOut: Number(e.target.value),
                          },
                        },
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </div>
              </div>
            </div>

            {/* Sound Effects */}
            <div className="rounded-xl bg-[#0F1317] border border-white/10 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">
                  Intro Sound Effects (Original Synth + Custom)
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => addBuiltinSfx('whoosh')}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-[#53FC18]/50 cursor-pointer"
                  >
                    <Plus className="h-3 w-3 text-[#53FC18]" /> Whoosh
                  </button>
                  <button
                    type="button"
                    onClick={() => addBuiltinSfx('impact')}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-[#53FC18]/50 cursor-pointer"
                  >
                    <Plus className="h-3 w-3 text-[#53FC18]" /> Impact
                  </button>
                  <button
                    type="button"
                    onClick={() => addBuiltinSfx('glitch-zap')}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-[#53FC18]/50 cursor-pointer"
                  >
                    <Plus className="h-3 w-3 text-[#53FC18]" /> Glitch
                  </button>
                  <label className="inline-flex items-center gap-1 rounded-lg bg-[#53FC18]/15 border border-[#53FC18]/40 px-2 py-1 text-[11px] font-bold text-[#53FC18] cursor-pointer">
                    <Upload className="h-3 w-3" /> Custom SFX
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={handleUploadCustomSfx}
                      data-testid="intro-sfx-upload"
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                {project.audio.sfx.map((clip) => (
                  <div
                    key={clip.id}
                    className="rounded-lg bg-[#14191D] border border-white/10 p-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          void getAudioPreview().previewSfx(
                            clip.builtinPreset,
                            clip.mediaId,
                            clip.volume
                          )
                        }
                        className="p-1.5 rounded-lg bg-[#53FC18]/15 text-[#53FC18] hover:bg-[#53FC18]/25 cursor-pointer"
                        title="Preview SFX"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-xs font-bold text-white truncate">
                        {clip.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <select
                        value={clip.syncEvent}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            audio: {
                              ...p.audio,
                              sfx: p.audio.sfx.map((s) =>
                                s.id === clip.id
                                  ? {
                                      ...s,
                                      syncEvent: e.target.value as SfxSyncEvent,
                                    }
                                  : s
                              ),
                            },
                          }))
                        }
                        className="rounded-lg bg-[#0F1317] border border-white/15 px-2 py-1 text-[11px] text-slate-200"
                      >
                        <option value="intro-start">Sync: Intro Start</option>
                        <option value="logo-reveal">Sync: Logo Reveal</option>
                        <option value="title-reveal">Sync: Title Reveal</option>
                        <option value="energy-burst">Sync: Energy Burst</option>
                        <option value="outro">Sync: Outro</option>
                        <option value="manual">Manual Time</option>
                      </select>

                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={clip.volume}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            audio: {
                              ...p.audio,
                              sfx: p.audio.sfx.map((s) =>
                                s.id === clip.id
                                  ? { ...s, volume: Number(e.target.value) }
                                  : s
                              ),
                            },
                          }))
                        }
                        className="w-20 studio-slider"
                        title="SFX Volume"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateProject((p) => ({
                            ...p,
                            audio: {
                              ...p.audio,
                              sfx: p.audio.sfx.filter((s) => s.id !== clip.id),
                            },
                          }))
                        }
                        className="p-1 text-slate-400 hover:text-red-400 cursor-pointer"
                        title="Remove SFX"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
