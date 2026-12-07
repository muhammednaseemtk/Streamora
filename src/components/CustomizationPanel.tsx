import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  Circle,
  Crown,
  Eye,
  EyeOff,
  ImagePlus,
  Minus,
  MousePointerClick,
  Move,
  Palette,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Type,
  Users,
  Video,
} from 'lucide-react';
import { KICK_GREEN } from '../data/templates';
import { clamp, getAlternatingCycleDuration } from '../engine/timeline';
import { resolveUsernamePlacement } from '../engine/usernamePlacement';
import { formatFollowerNumber, processProfileImageFile } from '../utils/imageUtils';
import type {
  AlternatingConfig,
  AlternatingTransition,
  AnimationEffects,
  EntranceAnimation,
  ExitAnimation,
  OverlayProject,
  SubscribeAnimation,
  SubscribeButtonConfig,
} from '../types/overlay';

export type EditorTab = 'identity' | 'motion' | 'export';

interface CustomizationPanelProps {
  project: OverlayProject;
  onUpdateProject: (updater: (prev: OverlayProject) => OverlayProject) => void;
  activeTab: EditorTab;
  onSelectTab: (tab: EditorTab) => void;
  onSeekPreview?: (timeSeconds: number, pause?: boolean) => void;
  onReplayPreview?: () => void;
  exportSlot: React.ReactNode;
}

const ENTRANCE_OPTIONS: Array<{ id: EntranceAnimation; label: string }> = [
  { id: 'slide-left', label: 'Slide from Left' },
  { id: 'slide-right', label: 'Slide from Right' },
  { id: 'fade-in', label: 'Fade In' },
  { id: 'scale-reveal', label: 'Scale Reveal' },
  { id: 'smooth-zoom', label: 'Smooth Zoom' },
  { id: 'text-reveal', label: 'Text Reveal' },
];

const EXIT_OPTIONS: Array<{ id: ExitAnimation; label: string }> = [
  { id: 'none', label: 'No Exit' },
  { id: 'fade-out', label: 'Fade Out' },
  { id: 'slide-left', label: 'Slide Left' },
  { id: 'slide-right', label: 'Slide Right' },
  { id: 'scale-out', label: 'Scale Out' },
];

const EFFECT_TOGGLES: Array<{ key: keyof AnimationEffects; label: string }> = [
  { key: 'neonGlow', label: 'Neon Glow' },
  { key: 'borderAnimation', label: 'Border Animation' },
  { key: 'textReveal', label: 'Text Reveal' },
  { key: 'pulseEffect', label: 'Pulse Effect' },
  { key: 'rotatingLight', label: 'Rotating Light' },
  { key: 'counterAnimation', label: 'Counter Animation' },
];

const ACCENT_SWATCHES = ['#53FC18', '#00F0FF', '#A855F7', '#F97316', '#EF4444', '#FACC15'];

const SUBSCRIBE_BG_SWATCHES = ['#FFFFFF', '#53FC18', '#00F0FF', '#A855F7', '#FACC15', '#EF4444'];
const SUBSCRIBE_TEXT_SWATCHES = ['#080B0D', '#FFFFFF', '#53FC18'];

const SUBSCRIBE_ANIMATIONS: Array<{ id: SubscribeAnimation; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'fade-in', label: 'Fade In' },
  { id: 'slide-in', label: 'Slide In' },
  { id: 'scale-reveal', label: 'Scale Reveal' },
  { id: 'glow-pulse', label: 'Glow Pulse' },
];

const ALTERNATING_TRANSITIONS: Array<{ id: AlternatingTransition; label: string }> = [
  { id: 'fade', label: 'Fade Out & In' },
  { id: 'slide', label: 'Slide Transition' },
  { id: 'scale', label: 'Scale Transition' },
  { id: 'crossfade', label: 'Smooth Crossfade' },
  { id: 'glow-reveal', label: 'Glow Reveal' },
];

function VisibilityToggle({
  visible,
  onToggle,
  label,
}: {
  visible: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      title={visible ? `Hide ${label}` : `Show ${label}`}
      aria-label={visible ? `Hide ${label}` : `Show ${label}`}
      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold border transition cursor-pointer ${
        visible
          ? 'bg-[#53FC18]/12 border-[#53FC18]/35 text-[#53FC18]'
          : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
      }`}
    >
      {visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
      <span>{visible ? 'Shown' : 'Hidden'}</span>
    </button>
  );
}

function PositionAxisControl({
  id,
  label,
  value,
  min,
  max,
  canSlide,
  decrementAriaLabel,
  incrementAriaLabel,
  inputAriaLabel,
  sliderTestId,
  numberTestId,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  canSlide: boolean;
  decrementAriaLabel: string;
  incrementAriaLabel: string;
  inputAriaLabel: string;
  sliderTestId: string;
  numberTestId: string;
  onChange: (nextVal: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <label htmlFor={id} className="text-slate-400">
          {label}
        </label>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChange(value - 1)}
            disabled={value <= min}
            aria-label={decrementAriaLabel}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md bg-[#14191D] border border-white/15 text-slate-300 hover:border-[#53FC18]/50 hover:text-[#53FC18] disabled:opacity-40 cursor-pointer"
          >
            <Minus className="h-3 w-3" />
          </button>
          <input
            type="number"
            min={min}
            max={max}
            step={1}
            value={draft ?? String(value)}
            onFocus={() => setDraft(String(value))}
            onChange={(e) => {
              const raw = e.target.value;
              setDraft(raw);
              const parsed = parseInt(raw, 10);
              if (!Number.isNaN(parsed) && raw !== '-' && raw !== '') {
                onChange(parsed);
              }
            }}
            onBlur={() => setDraft(null)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setDraft(null);
                (e.currentTarget as HTMLInputElement).blur();
              }
            }}
            aria-label={inputAriaLabel}
            data-testid={numberTestId}
            className="w-13 h-7 rounded-md bg-[#14191D] border border-white/15 px-1.5 py-0.5 text-center font-mono text-[11px] text-white focus:outline-none focus:border-[#53FC18] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <span className="font-mono text-[10px] text-slate-500">px</span>
          <button
            type="button"
            onClick={() => onChange(value + 1)}
            disabled={value >= max}
            aria-label={incrementAriaLabel}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md bg-[#14191D] border border-white/15 text-slate-300 hover:border-[#53FC18]/50 hover:text-[#53FC18] disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>
      <div className="py-1">
        <input
          id={id}
          type="range"
          min={canSlide ? min : 0}
          max={canSlide ? max : 1}
          step={1}
          disabled={!canSlide}
          value={canSlide ? value : 0}
          onChange={(e) => onChange(parseInt(e.target.value, 10))}
          data-testid={sliderTestId}
          className="studio-slider w-full block"
        />
      </div>
    </div>
  );
}

export const CustomizationPanel: React.FC<CustomizationPanelProps> = ({
  project,
  onUpdateProject,
  activeTab,
  onSelectTab,
  onSeekPreview,
  onReplayPreview,
  exportSlot,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [processingImage, setProcessingImage] = useState(false);
  const [, setFontsReadyTick] = useState(0);

  useEffect(() => {
    let active = true;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) setFontsReadyTick((n) => n + 1);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  const usernamePlacement = resolveUsernamePlacement(project);
  const canSlideX = usernamePlacement.maxOffsetX > usernamePlacement.minOffsetX;
  const canSlideY = usernamePlacement.maxOffsetY > usernamePlacement.minOffsetY;

  const updateUsernamePosition = (nextX: number, nextY: number) => {
    const safeX = clamp(
      Math.round(Number.isFinite(nextX) ? nextX : 0),
      usernamePlacement.minOffsetX,
      usernamePlacement.maxOffsetX
    );
    const safeY = clamp(
      Math.round(Number.isFinite(nextY) ? nextY : 0),
      usernamePlacement.minOffsetY,
      usernamePlacement.maxOffsetY
    );
    onUpdateProject((p) => ({
      ...p,
      username: {
        ...p.username,
        offsetX: safeX,
        offsetY: safeY,
      },
    }));
  };

  const updateSubscribe = (patch: Partial<SubscribeButtonConfig>) => {
    onUpdateProject((p) => ({
      ...p,
      subscribeButton: {
        ...p.subscribeButton,
        ...patch,
      },
    }));
  };

  const updateAlternating = (patch: Partial<AlternatingConfig>) => {
    onUpdateProject((p) => ({
      ...p,
      alternating: {
        ...p.alternating,
        ...patch,
      },
    }));
  };

  const alternatingCycleDuration = getAlternatingCycleDuration(project.alternating);

  const handleImageFile = async (file: File | undefined) => {
    if (!file) return;
    setImageError(null);
    setProcessingImage(true);
    try {
      const processed = await processProfileImageFile(file);
      onUpdateProject((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          dataUrl: processed.dataUrl,
          fileName: processed.fileName,
          visible: true,
        },
        updatedAt: new Date().toISOString(),
      }));
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Failed to load image.');
    } finally {
      setProcessingImage(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#14191D] border border-white/10 overflow-hidden flex flex-col">
      {/* Studio Tabs */}
      <div className="grid grid-cols-3 border-b border-white/10 bg-[#101418] p-1.5 gap-1.5">
        {[
          { id: 'identity' as const, label: 'Identity', icon: Type },
          { id: 'motion' as const, label: 'Motion & FX', icon: Sparkles },
          { id: 'export' as const, label: 'Export', icon: Video },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              data-testid={`editor-tab-${tab.id}`}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition cursor-pointer ${
                active
                  ? 'bg-[#53FC18] text-[#090B0D] shadow-[0_0_16px_rgba(83,252,24,0.28)]'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="p-4 sm:p-5 space-y-5 overflow-y-auto max-h-[760px]">
        {activeTab === 'identity' && (
          <>
            {/* A. PROFILE IMAGE */}
            <section className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ImagePlus className="h-4 w-4 text-[#53FC18]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                    Profile Image
                  </h3>
                </div>
                <VisibilityToggle
                  visible={project.profile.visible}
                  label="Profile Image"
                  onToggle={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      profile: { ...p.profile, visible: !p.profile.visible },
                    }))
                  }
                />
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  void handleImageFile(e.dataTransfer.files?.[0]);
                }}
                className={`rounded-xl border-2 border-dashed p-3.5 transition ${
                  dragOver
                    ? 'border-[#53FC18] bg-[#53FC18]/10'
                    : 'border-white/15 bg-[#14191D]/60 hover:border-white/30'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                  className="hidden"
                  data-testid="profile-image-input"
                  onChange={(e) => {
                    const selected = e.target.files?.[0];
                    e.target.value = '';
                    void handleImageFile(selected);
                  }}
                />

                {project.profile.dataUrl ? (
                  <div className="flex items-center gap-3.5">
                    <div className="h-14 w-14 shrink-0 overflow-hidden checkerboard-backdrop-sm border border-[#53FC18]/50 rounded-xl">
                      <img
                        src={project.profile.dataUrl}
                        alt="Uploaded channel avatar"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">
                        {project.profile.fileName || 'profile-image.png'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Alpha transparency preserved • Local only
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/15 cursor-pointer"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateProject((p) => ({
                              ...p,
                              profile: {
                                ...p.profile,
                                dataUrl: null,
                                fileName: null,
                              },
                            }))
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 border border-red-500/30 px-2.5 py-1 text-[11px] font-semibold text-red-300 hover:bg-red-500/25 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex flex-col items-center justify-center py-3 text-center cursor-pointer"
                  >
                    <ImagePlus className="h-6 w-6 text-[#53FC18] mb-1.5" />
                    <span className="text-xs font-semibold text-white">
                      {processingImage
                        ? 'Optimizing image...'
                        : 'Click or drag & drop profile image'}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-0.5">
                      Supports JPG, PNG, WEBP & Transparent PNGs
                    </span>
                  </button>
                )}
              </div>

              {imageError && (
                <p className="text-xs text-red-400 font-medium">{imageError}</p>
              )}

              {/* Crop Shape & Framing */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      profile: { ...p.profile, cropShape: 'circle' },
                    }))
                  }
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold border transition cursor-pointer ${
                    project.profile.cropShape === 'circle'
                      ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                      : 'bg-white/5 border-white/10 text-slate-300'
                  }`}
                >
                  <Circle className="h-3.5 w-3.5" />
                  <span>Circular</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      profile: { ...p.profile, cropShape: 'square' },
                    }))
                  }
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold border transition cursor-pointer ${
                    project.profile.cropShape === 'square'
                      ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                      : 'bg-white/5 border-white/10 text-slate-300'
                  }`}
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>Square</span>
                </button>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Zoom</span>
                  <span className="font-mono text-slate-200">
                    {project.profile.zoom.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={2.6}
                  step={0.05}
                  value={project.profile.zoom}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      profile: { ...p.profile, zoom: parseFloat(e.target.value) },
                    }))
                  }
                  className="studio-slider w-full"
                />

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span>Pan X</span>
                      <span className="font-mono">{project.profile.offsetX}%</span>
                    </div>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      step={2}
                      value={project.profile.offsetX}
                      onChange={(e) =>
                        onUpdateProject((p) => ({
                          ...p,
                          profile: {
                            ...p.profile,
                            offsetX: parseInt(e.target.value, 10),
                          },
                        }))
                      }
                      className="studio-slider w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span>Pan Y</span>
                      <span className="font-mono">{project.profile.offsetY}%</span>
                    </div>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      step={2}
                      value={project.profile.offsetY}
                      onChange={(e) =>
                        onUpdateProject((p) => ({
                          ...p,
                          profile: {
                            ...p.profile,
                            offsetY: parseInt(e.target.value, 10),
                          },
                        }))
                      }
                      className="studio-slider w-full"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* B. KICK USERNAME */}
            <section className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Type className="h-4 w-4 text-[#53FC18]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                    Kick Username
                  </h3>
                </div>
                <VisibilityToggle
                  visible={project.username.visible}
                  label="Username"
                  onToggle={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      username: { ...p.username, visible: !p.username.visible },
                    }))
                  }
                />
              </div>

              <input
                type="text"
                value={project.username.text}
                onChange={(e) =>
                  onUpdateProject((p) => ({
                    ...p,
                    username: { ...p.username, text: e.target.value },
                  }))
                }
                placeholder="darkking00716"
                data-testid="username-input"
                className="w-full rounded-xl bg-[#14191D] border border-white/15 px-3.5 py-2.5 text-sm font-semibold text-white placeholder-slate-500 focus:outline-none focus:border-[#53FC18]"
              />

              <div className="flex items-center justify-between gap-3">
                <div className="flex-1">
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Font Size</span>
                    <span className="font-mono">{project.username.fontSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={24}
                    max={64}
                    step={1}
                    value={project.username.fontSize}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        username: {
                          ...p.username,
                          fontSize: parseInt(e.target.value, 10),
                        },
                      }))
                    }
                    className="studio-slider w-full"
                  />
                </div>
                <div className="flex items-center gap-1.5 pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        username: { ...p.username, bold: !p.username.bold },
                      }))
                    }
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-extrabold border cursor-pointer ${
                      project.username.bold
                        ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    B
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        username: { ...p.username, uppercase: !p.username.uppercase },
                      }))
                    }
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold border cursor-pointer ${
                      project.username.uppercase
                        ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    AA
                  </button>
                </div>
              </div>

              {/* Username Position Adjustment Controls */}
              <div
                className="border-t border-white/10 pt-3.5 space-y-3"
                data-testid="username-position-controls"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Move className="h-3.5 w-3.5 text-[#53FC18]" />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-200">
                      Username Position
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateUsernamePosition(0, 0)}
                    disabled={
                      usernamePlacement.clampedOffsetX === 0 &&
                      usernamePlacement.clampedOffsetY === 0
                    }
                    data-testid="username-reset-position-btn"
                    className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-[#53FC18]/50 hover:text-[#53FC18] disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset Position</span>
                  </button>
                </div>

                <PositionAxisControl
                  id="username-pos-x"
                  label="Horizontal Position"
                  value={usernamePlacement.clampedOffsetX}
                  min={usernamePlacement.minOffsetX}
                  max={usernamePlacement.maxOffsetX}
                  canSlide={canSlideX}
                  decrementAriaLabel="Move username left 1px"
                  incrementAriaLabel="Move username right 1px"
                  inputAriaLabel="Horizontal position in pixels"
                  sliderTestId="username-pos-x-slider"
                  numberTestId="username-pos-x-number"
                  onChange={(nextX) =>
                    updateUsernamePosition(nextX, usernamePlacement.clampedOffsetY)
                  }
                />

                <PositionAxisControl
                  id="username-pos-y"
                  label="Vertical Position"
                  value={usernamePlacement.clampedOffsetY}
                  min={usernamePlacement.minOffsetY}
                  max={usernamePlacement.maxOffsetY}
                  canSlide={canSlideY}
                  decrementAriaLabel="Move username up 1px"
                  incrementAriaLabel="Move username down 1px"
                  inputAriaLabel="Vertical position in pixels"
                  sliderTestId="username-pos-y-slider"
                  numberTestId="username-pos-y-number"
                  onChange={(nextY) =>
                    updateUsernamePosition(usernamePlacement.clampedOffsetX, nextY)
                  }
                />

                {/* Quick Centering Buttons */}
                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateUsernamePosition(
                        usernamePlacement.centerOffsetX,
                        usernamePlacement.clampedOffsetY
                      )
                    }
                    data-testid="username-center-x-btn"
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-2 text-[11px] font-semibold border transition cursor-pointer ${
                      usernamePlacement.clampedOffsetX === usernamePlacement.centerOffsetX
                        ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                        : 'bg-[#14191D] border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <AlignCenterHorizontal className="h-3.5 w-3.5 shrink-0" />
                    <span>Center Horizontally</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateUsernamePosition(
                        usernamePlacement.clampedOffsetX,
                        usernamePlacement.centerOffsetY
                      )
                    }
                    data-testid="username-center-y-btn"
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-2 text-[11px] font-semibold border transition cursor-pointer ${
                      usernamePlacement.clampedOffsetY === usernamePlacement.centerOffsetY
                        ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                        : 'bg-[#14191D] border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <AlignCenterVertical className="h-3.5 w-3.5 shrink-0" />
                    <span>Center Vertically</span>
                  </button>
                </div>
              </div>
            </section>

            {/* C. FOLLOWER COUNT */}
            <section className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#53FC18]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                    Follower Count
                  </h3>
                </div>
                <VisibilityToggle
                  visible={project.followers.visible}
                  label="Follower Count"
                  onToggle={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      followers: { ...p.followers, visible: !p.followers.visible },
                    }))
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Count
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={999999999}
                    value={project.followers.count}
                    onChange={(e) => {
                      const val = parseInt(e.target.value || '0', 10);
                      onUpdateProject((p) => ({
                        ...p,
                        followers: {
                          ...p.followers,
                          count: Number.isNaN(val) ? 0 : Math.max(0, val),
                        },
                      }));
                    }}
                    data-testid="follower-count-input"
                    className="w-full rounded-xl bg-[#14191D] border border-white/15 px-3 py-2 text-sm font-mono font-semibold text-white focus:outline-none focus:border-[#53FC18]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Label
                  </label>
                  <input
                    type="text"
                    value={project.followers.label}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        followers: { ...p.followers, label: e.target.value },
                      }))
                    }
                    placeholder="Followers"
                    className="w-full rounded-xl bg-[#14191D] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#53FC18]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  Preview:{' '}
                  <strong className="text-white font-mono">
                    {formatFollowerNumber(
                      project.followers.count,
                      project.followers.commaFormat
                    )}{' '}
                    {project.followers.label}
                  </strong>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 rounded-lg bg-[#14191D] border border-white/10 px-2.5 py-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.followers.commaFormat}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        followers: { ...p.followers, commaFormat: e.target.checked },
                      }))
                    }
                    className="accent-[#53FC18]"
                  />
                  <span>Comma Format</span>
                </label>

                <label className="flex items-center gap-2 rounded-lg bg-[#14191D] border border-white/10 px-2.5 py-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.followers.animateCountUp}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        followers: { ...p.followers, animateCountUp: e.target.checked },
                      }))
                    }
                    className="accent-[#53FC18]"
                  />
                  <span>Count-Up Effect</span>
                </label>
              </div>
            </section>

            {/* D. FOLLOW BUTTON */}
            <section className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MousePointerClick className="h-4 w-4 text-[#53FC18]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                    Follow Button
                  </h3>
                </div>
                <VisibilityToggle
                  visible={project.followButton.visible}
                  label="Follow Button"
                  onToggle={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      followButton: {
                        ...p.followButton,
                        visible: !p.followButton.visible,
                      },
                    }))
                  }
                />
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={project.followButton.text}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      followButton: { ...p.followButton, text: e.target.value },
                    }))
                  }
                  placeholder="FOLLOW"
                  className="flex-1 rounded-xl bg-[#14191D] border border-white/15 px-3 py-2 text-sm font-bold text-white focus:outline-none focus:border-[#53FC18]"
                />
                {['FOLLOW', 'FOLLOW ME'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        followButton: { ...p.followButton, text: preset },
                      }))
                    }
                    className="rounded-xl bg-white/5 border border-white/10 px-2.5 text-[11px] font-bold text-slate-300 hover:border-[#53FC18]/50 hover:text-[#53FC18] cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['pill', 'rounded', 'square'] as const).map((shape) => (
                  <button
                    key={shape}
                    type="button"
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        followButton: { ...p.followButton, shape },
                      }))
                    }
                    className={`rounded-lg py-1.5 text-xs font-semibold capitalize border cursor-pointer ${
                      project.followButton.shape === shape
                        ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                        : 'bg-white/5 border-white/10 text-slate-300'
                    }`}
                  >
                    {shape}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 rounded-lg bg-[#14191D] border border-white/10 px-2.5 py-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.followButton.glow}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        followButton: { ...p.followButton, glow: e.target.checked },
                      }))
                    }
                    className="accent-[#53FC18]"
                  />
                  <span>Neon Glow</span>
                </label>

                <label className="flex items-center gap-2 rounded-lg bg-[#14191D] border border-white/10 px-2.5 py-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.followButton.pulse}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        followButton: { ...p.followButton, pulse: e.target.checked },
                      }))
                    }
                    className="accent-[#53FC18]"
                  />
                  <span>Pulse Motion</span>
                </label>
              </div>
            </section>

            {/* E. SUBSCRIBE BUTTON */}
            <section
              className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-3.5"
              data-testid="subscribe-section"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Crown className="h-4 w-4 shrink-0 text-[#53FC18]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white truncate">
                    Subscribe Button
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSubscribe({ enabled: !project.subscribeButton.enabled })
                  }
                  data-testid="subscribe-toggle-btn"
                  aria-pressed={project.subscribeButton.enabled}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition cursor-pointer shrink-0 ${
                    project.subscribeButton.enabled
                      ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <span>
                    {project.subscribeButton.enabled
                      ? 'Disable Subscribe'
                      : 'Enable Subscribe'}
                  </span>
                </button>
              </div>

              {!project.subscribeButton.enabled && !project.alternating.enabled ? (
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Optional button displayed immediately after FOLLOW. Enable Subscribe to customize text, colors, size, spacing, and animation.
                </p>
              ) : (
                <div className="space-y-3.5 pt-0.5">
                  {!project.subscribeButton.enabled && project.alternating.enabled && (
                    <p className="text-[11px] text-[#53FC18] bg-[#53FC18]/10 border border-[#53FC18]/25 rounded-lg px-2.5 py-1.5">
                      Subscribe styling is active for Alternating FOLLOW / SUBSCRIBE mode.
                    </p>
                  )}
                  {/* Text & Quick Presets */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={project.subscribeButton.text}
                      onChange={(e) => updateSubscribe({ text: e.target.value })}
                      placeholder="SUBSCRIBE"
                      data-testid="subscribe-text-input"
                      className="flex-1 min-w-0 rounded-xl bg-[#14191D] border border-white/15 px-3 py-2 text-sm font-bold text-white focus:outline-none focus:border-[#53FC18]"
                    />
                    {['SUBSCRIBE', 'SUB NOW'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => updateSubscribe({ text: preset })}
                        className="shrink-0 rounded-xl bg-white/5 border border-white/10 px-2.5 text-[11px] font-bold text-slate-300 hover:border-[#53FC18]/50 hover:text-[#53FC18] cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  {/* Button Color & Text Color */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-lg bg-[#14191D] border border-white/10 p-2.5 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300 font-medium">Button Color</span>
                        <span className="font-mono text-slate-400 uppercase">
                          {project.subscribeButton.backgroundColor}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {SUBSCRIBE_BG_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateSubscribe({ backgroundColor: hex })}
                            className={`h-5 w-5 rounded-full border cursor-pointer transition ${
                              project.subscribeButton.backgroundColor.toUpperCase() === hex
                                ? 'border-white scale-110'
                                : 'border-white/25'
                            }`}
                            style={{ backgroundColor: hex }}
                            aria-label={`Set subscribe button color ${hex}`}
                          />
                        ))}
                        <input
                          type="color"
                          value={project.subscribeButton.backgroundColor}
                          onChange={(e) =>
                            updateSubscribe({ backgroundColor: e.target.value })
                          }
                          data-testid="subscribe-bg-color-input"
                          aria-label="Custom subscribe button color"
                          className="h-5 w-7 rounded bg-transparent border border-white/20 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="rounded-lg bg-[#14191D] border border-white/10 p-2.5 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300 font-medium">Text Color</span>
                        <span className="font-mono text-slate-400 uppercase">
                          {project.subscribeButton.textColor}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {SUBSCRIBE_TEXT_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateSubscribe({ textColor: hex })}
                            className={`h-5 w-5 rounded-full border cursor-pointer transition ${
                              project.subscribeButton.textColor.toUpperCase() === hex
                                ? 'border-[#53FC18] scale-110'
                                : 'border-white/25'
                            }`}
                            style={{ backgroundColor: hex }}
                            aria-label={`Set subscribe text color ${hex}`}
                          />
                        ))}
                        <input
                          type="color"
                          value={project.subscribeButton.textColor}
                          onChange={(e) =>
                            updateSubscribe({ textColor: e.target.value })
                          }
                          data-testid="subscribe-text-color-input"
                          aria-label="Custom subscribe text color"
                          className="h-5 w-7 rounded bg-transparent border border-white/20 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Size, Border Radius, Spacing */}
                  <div className="space-y-2.5">
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                        <span>Button Size</span>
                        <span className="font-mono text-slate-200">
                          {Math.round(project.subscribeButton.size * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.75}
                        max={1.25}
                        step={0.05}
                        value={project.subscribeButton.size}
                        onChange={(e) =>
                          updateSubscribe({ size: parseFloat(e.target.value) })
                        }
                        data-testid="subscribe-size-slider"
                        aria-label="Subscribe button size"
                        className="studio-slider w-full"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                          <span>Border Radius</span>
                          <span className="font-mono text-slate-200">
                            {project.subscribeButton.borderRadius}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={30}
                          step={1}
                          value={project.subscribeButton.borderRadius}
                          onChange={(e) =>
                            updateSubscribe({
                              borderRadius: parseInt(e.target.value, 10),
                            })
                          }
                          data-testid="subscribe-radius-slider"
                          aria-label="Subscribe button border radius"
                          className="studio-slider w-full"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                          <span>Spacing from FOLLOW</span>
                          <span className="font-mono text-slate-200">
                            {project.subscribeButton.spacing}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={32}
                          step={1}
                          value={project.subscribeButton.spacing}
                          onChange={(e) =>
                            updateSubscribe({
                              spacing: parseInt(e.target.value, 10),
                            })
                          }
                          data-testid="subscribe-spacing-slider"
                          aria-label="Subscribe spacing from FOLLOW"
                          className="studio-slider w-full"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Glow Effect */}
                  <label className="flex items-center justify-between rounded-lg bg-[#14191D] border border-white/10 px-3 py-2 text-xs text-slate-200 cursor-pointer">
                    <span>Glow Effect</span>
                    <input
                      type="checkbox"
                      checked={project.subscribeButton.glow}
                      onChange={(e) => updateSubscribe({ glow: e.target.checked })}
                      data-testid="subscribe-glow-toggle"
                      className="accent-[#53FC18]"
                    />
                  </label>

                  {/* Optional Entrance Animations */}
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1.5">
                      Entrance Animation
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {SUBSCRIBE_ANIMATIONS.map((animOpt) => {
                        const active = project.subscribeButton.animation === animOpt.id;
                        return (
                          <button
                            key={animOpt.id}
                            type="button"
                            onClick={() => updateSubscribe({ animation: animOpt.id })}
                            data-testid={`subscribe-anim-${animOpt.id}`}
                            className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold border text-center transition cursor-pointer ${
                              active
                                ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                                : 'bg-[#14191D] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            {animOpt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* F. ALTERNATING FOLLOW & SUBSCRIBE */}
            <section
              className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-3.5"
              data-testid="alternating-section"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Repeat className="h-4 w-4 shrink-0 text-[#53FC18]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                    Alternating
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextEnabled = !project.alternating.enabled;
                    updateAlternating({ enabled: nextEnabled });
                    if (nextEnabled) {
                      onReplayPreview?.();
                    }
                  }}
                  data-testid="alternating-toggle-btn"
                  aria-pressed={project.alternating.enabled}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition cursor-pointer shrink-0 ${
                    project.alternating.enabled
                      ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <span>
                    {project.alternating.enabled
                      ? 'Disable Alternating'
                      : 'Enable Alternating'}
                  </span>
                </button>
              </div>

              {!project.alternating.enabled ? (
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Automatically cycle between FOLLOW and SUBSCRIBE in a single animated slot (FOLLOW → SUBSCRIBE → FOLLOW).
                </p>
              ) : (
                <div className="space-y-3.5 pt-0.5">
                  <div className="flex items-center justify-between rounded-lg bg-[#14191D] border border-white/10 px-3 py-2 text-[11px]">
                    <span className="text-slate-300">
                      FOLLOW → SUBSCRIBE → FOLLOW
                    </span>
                    <span
                      className="font-mono font-bold text-[#53FC18]"
                      data-testid="alternating-cycle-readout"
                    >
                      {alternatingCycleDuration.toFixed(1)}s cycle
                    </span>
                  </div>

                  {/* Display & Transition Durations */}
                  <div className="space-y-2.5">
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                        <span>FOLLOW Display Duration</span>
                        <span className="font-mono text-slate-200">
                          {project.alternating.followDuration.toFixed(1)}s
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={10}
                        step={0.5}
                        value={project.alternating.followDuration}
                        onChange={(e) =>
                          updateAlternating({
                            followDuration: parseFloat(e.target.value),
                          })
                        }
                        data-testid="alternating-follow-duration-slider"
                        aria-label="FOLLOW display duration"
                        className="studio-slider w-full"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                        <span>SUBSCRIBE Display Duration</span>
                        <span className="font-mono text-slate-200">
                          {project.alternating.subscribeDuration.toFixed(1)}s
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={10}
                        step={0.5}
                        value={project.alternating.subscribeDuration}
                        onChange={(e) =>
                          updateAlternating({
                            subscribeDuration: parseFloat(e.target.value),
                          })
                        }
                        data-testid="alternating-subscribe-duration-slider"
                        aria-label="SUBSCRIBE display duration"
                        className="studio-slider w-full"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                        <span>Transition Duration</span>
                        <span className="font-mono text-slate-200">
                          {project.alternating.transitionDuration.toFixed(1)}s
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={2}
                        step={0.1}
                        value={project.alternating.transitionDuration}
                        onChange={(e) =>
                          updateAlternating({
                            transitionDuration: parseFloat(e.target.value),
                          })
                        }
                        data-testid="alternating-transition-duration-slider"
                        aria-label="Alternating transition duration"
                        className="studio-slider w-full"
                      />
                    </div>
                  </div>

                  {/* Transition Style */}
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1.5">
                      Animation Style
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {ALTERNATING_TRANSITIONS.map((styleOpt) => {
                        const active = project.alternating.transition === styleOpt.id;
                        return (
                          <button
                            key={styleOpt.id}
                            type="button"
                            onClick={() =>
                              updateAlternating({ transition: styleOpt.id })
                            }
                            data-testid={`alternating-style-${styleOpt.id}`}
                            className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold border text-center transition cursor-pointer ${
                              active
                                ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                                : 'bg-[#14191D] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            {styleOpt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Loop Toggle */}
                  <label className="flex items-center justify-between rounded-lg bg-[#14191D] border border-white/10 px-3 py-2 text-xs text-slate-200 cursor-pointer">
                    <span>Loop Alternating Animation</span>
                    <input
                      type="checkbox"
                      checked={project.alternating.loop}
                      onChange={(e) =>
                        updateAlternating({ loop: e.target.checked })
                      }
                      data-testid="alternating-loop-toggle"
                      className="accent-[#53FC18]"
                    />
                  </label>

                  {/* Preview & Replay Controls */}
                  <div className="space-y-1.5">
                    <span className="block text-[11px] text-slate-400">
                      Preview & Replay
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onSeekPreview?.(
                            Math.min(
                              project.alternating.followDuration * 0.5,
                              Math.max(0.5, project.alternating.followDuration - 0.1)
                            ),
                            true
                          )
                        }
                        data-testid="alternating-preview-follow-btn"
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#14191D] border border-white/10 px-2 py-2 text-[11px] font-semibold text-slate-200 hover:border-[#53FC18]/50 hover:text-[#53FC18] transition cursor-pointer"
                      >
                        <Play className="h-3 w-3 shrink-0 text-[#53FC18]" />
                        <span className="truncate">FOLLOW</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSeekPreview?.(
                            project.alternating.followDuration +
                              project.alternating.transitionDuration +
                              project.alternating.subscribeDuration * 0.5,
                            true
                          )
                        }
                        data-testid="alternating-preview-subscribe-btn"
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#14191D] border border-white/10 px-2 py-2 text-[11px] font-semibold text-slate-200 hover:border-[#53FC18]/50 hover:text-[#53FC18] transition cursor-pointer"
                      >
                        <Play className="h-3 w-3 shrink-0 text-[#53FC18]" />
                        <span className="truncate">SUBSCRIBE</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onReplayPreview?.()}
                        data-testid="alternating-replay-btn"
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#53FC18]/15 border border-[#53FC18]/50 px-2 py-2 text-[11px] font-bold text-[#53FC18] hover:bg-[#53FC18]/25 transition cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3 shrink-0" />
                        <span>Replay</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* E. CHANNEL DETAILS */}
            <section className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-[#53FC18]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                    Channel Details
                  </h3>
                </div>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.details.showKickBadge}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        details: { ...p.details, showKickBadge: e.target.checked },
                      }))
                    }
                    className="accent-[#53FC18]"
                  />
                  <span>Kick Badge</span>
                </label>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={project.details.title}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        details: { ...p.details, title: e.target.value },
                      }))
                    }
                    placeholder="Channel Title (e.g. LIVE ON KICK)"
                    className="flex-1 rounded-xl bg-[#14191D] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#53FC18]"
                  />
                  <VisibilityToggle
                    visible={project.details.showTitle}
                    label="Channel Title"
                    onToggle={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        details: { ...p.details, showTitle: !p.details.showTitle },
                      }))
                    }
                  />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={project.details.subtitle}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        details: { ...p.details, subtitle: e.target.value },
                      }))
                    }
                    placeholder="Subtitle (e.g. Daily FPS & Variety)"
                    className="flex-1 rounded-xl bg-[#14191D] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#53FC18]"
                  />
                  <VisibilityToggle
                    visible={project.details.showSubtitle}
                    label="Subtitle"
                    onToggle={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        details: { ...p.details, showSubtitle: !p.details.showSubtitle },
                      }))
                    }
                  />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={project.details.socialUsername}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        details: { ...p.details, socialUsername: e.target.value },
                      }))
                    }
                    placeholder="Social (@username)"
                    className="flex-1 rounded-xl bg-[#14191D] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#53FC18]"
                  />
                  <VisibilityToggle
                    visible={project.details.showSocial}
                    label="Social Handle"
                    onToggle={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        details: { ...p.details, showSocial: !p.details.showSocial },
                      }))
                    }
                  />
                </div>
              </div>
            </section>
          </>
        )}

        {activeTab === 'motion' && (
          <>
            {/* Entrance & Exit Animation */}
            <section className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-3.5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#53FC18]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                  Entrance & Exit Choreography
                </h3>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1.5">
                  Entrance Style
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {ENTRANCE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateProject((p) => ({
                          ...p,
                          animation: { ...p.animation, entrance: opt.id },
                        }))
                      }
                      className={`rounded-lg px-2.5 py-2 text-xs font-semibold border text-left transition cursor-pointer ${
                        project.animation.entrance === opt.id
                          ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                          : 'bg-[#14191D] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1.5">
                  Exit Style
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {EXIT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateProject((p) => ({
                          ...p,
                          animation: { ...p.animation, exit: opt.id },
                        }))
                      }
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold border text-center transition cursor-pointer ${
                        project.animation.exit === opt.id
                          ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                          : 'bg-[#14191D] border-white/10 text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Visual Effects */}
            <section className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                Animation Effects
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {EFFECT_TOGGLES.map((fx) => {
                  const enabled = project.animation.effects[fx.key];
                  return (
                    <label
                      key={fx.key}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium cursor-pointer transition ${
                        enabled
                          ? 'bg-[#53FC18]/10 border-[#53FC18]/45 text-white'
                          : 'bg-[#14191D] border-white/10 text-slate-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            animation: {
                              ...p.animation,
                              effects: {
                                ...p.animation.effects,
                                [fx.key]: e.target.checked,
                              },
                            },
                          }))
                        }
                        className="accent-[#53FC18]"
                      />
                      <span>{fx.label}</span>
                    </label>
                  );
                })}
              </div>
            </section>

            {/* Timing & Loop */}
            <section className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                  Timing & Loop
                </h3>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.animation.loop}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        animation: { ...p.animation, loop: e.target.checked },
                      }))
                    }
                    className="accent-[#53FC18]"
                  />
                  <span>Loop Playback</span>
                </label>
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Animation Duration</span>
                  <span className="font-mono text-white">
                    {project.animation.duration.toFixed(1)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={10}
                  step={0.5}
                  value={project.animation.duration}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      animation: {
                        ...p.animation,
                        duration: parseFloat(e.target.value),
                      },
                    }))
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Speed</span>
                    <span className="font-mono text-white">
                      {project.animation.speed.toFixed(2)}×
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2}
                    step={0.1}
                    value={project.animation.speed}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        animation: {
                          ...p.animation,
                          speed: parseFloat(e.target.value),
                        },
                      }))
                    }
                    className="studio-slider w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Start Delay</span>
                    <span className="font-mono text-white">
                      {project.animation.delay.toFixed(1)}s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={2}
                    step={0.1}
                    value={project.animation.delay}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        animation: {
                          ...p.animation,
                          delay: parseFloat(e.target.value),
                        },
                      }))
                    }
                    className="studio-slider w-full"
                  />
                </div>
              </div>
            </section>

            {/* Accent Color & Layout Position */}
            <section className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-[#53FC18]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                  Color & Canvas Position
                </h3>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {ACCENT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        appearance: { ...p.appearance, accentColor: hex },
                      }))
                    }
                    className={`h-7 w-7 rounded-full border-2 cursor-pointer transition ${
                      project.appearance.accentColor.toUpperCase() === hex
                        ? 'border-white scale-110'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Use accent ${hex}`}
                  />
                ))}
                <input
                  type="color"
                  value={project.appearance.accentColor || KICK_GREEN}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      appearance: { ...p.appearance, accentColor: e.target.value },
                    }))
                  }
                  className="h-7 w-9 rounded bg-transparent border border-white/20 cursor-pointer"
                  aria-label="Custom accent color"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Scale</span>
                    <span className="font-mono">
                      {Math.round(project.appearance.scale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.65}
                    max={1.35}
                    step={0.05}
                    value={project.appearance.scale}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        appearance: {
                          ...p.appearance,
                          scale: parseFloat(e.target.value),
                        },
                      }))
                    }
                    className="studio-slider w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Card Opacity</span>
                    <span className="font-mono">
                      {Math.round(project.appearance.cardOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1}
                    step={0.02}
                    value={project.appearance.cardOpacity}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        appearance: {
                          ...p.appearance,
                          cardOpacity: parseFloat(e.target.value),
                        },
                      }))
                    }
                    className="studio-slider w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Position X</span>
                    <span className="font-mono">
                      {Math.round(project.appearance.positionX * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-0.5}
                    max={0.5}
                    step={0.02}
                    value={project.appearance.positionX}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        appearance: {
                          ...p.appearance,
                          positionX: parseFloat(e.target.value),
                        },
                      }))
                    }
                    className="studio-slider w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Position Y</span>
                    <span className="font-mono">
                      {Math.round(project.appearance.positionY * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-0.5}
                    max={0.5}
                    step={0.02}
                    value={project.appearance.positionY}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        appearance: {
                          ...p.appearance,
                          positionY: parseFloat(e.target.value),
                        },
                      }))
                    }
                    className="studio-slider w-full"
                  />
                </div>
              </div>
            </section>
          </>
        )}

        {activeTab === 'export' && exportSlot}
      </div>
    </div>
  );
};
