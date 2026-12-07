import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileArchive,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  detectExportCapabilities,
  runOverlayExport,
  type ExportCapabilities,
  type ExportProgress,
  type ExportResult,
} from '../engine/exportEngine';
import {
  computeAlternatingState,
  getEffectiveProjectDuration,
} from '../engine/timeline';
import { formatBytes } from '../utils/imageUtils';
import type {
  ExportConfig,
  ExportFormat,
  ExportQuality,
  OverlayProject,
  ResolutionPreset,
  UserSettings,
  WebMEnginePreference,
} from '../types/overlay';

interface ExportPanelProps {
  project: OverlayProject;
  exportConfig: ExportConfig;
  onChangeExportConfig: (updater: (prev: ExportConfig) => ExportConfig) => void;
  settings: UserSettings;
  playheadRef: React.MutableRefObject<number>;
  onExportComplete: (result: ExportResult, downloadUrl: string) => void;
}

const FORMAT_OPTIONS: Array<{
  id: ExportFormat;
  title: string;
  subtitle: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'webm',
    title: 'Animated WebM (VP9 Alpha)',
    subtitle: 'Native OBS Studio transparent video',
    badge: 'RECOMMENDED',
    icon: Film,
  },
  {
    id: 'png-sequence',
    title: 'Transparent PNG Sequence (.zip)',
    subtitle: 'Lossless 32-bit RGBA frames + OBS guide',
    badge: 'LOSSLESS',
    icon: FileArchive,
  },
  {
    id: 'gif',
    title: 'Animated GIF (.gif)',
    subtitle: '1-bit transparency (limited glow support)',
    badge: 'LIMITED ALPHA',
    icon: Layers,
  },
  {
    id: 'png',
    title: 'Static PNG (.png)',
    subtitle: 'Instant transparent snapshot',
    badge: 'STILL',
    icon: ImageIcon,
  },
];

const RESOLUTION_PRESETS: Array<{
  id: ResolutionPreset;
  label: string;
  w?: number;
  h?: number;
}> = [
  { id: '1920x1080', label: '1920 × 1080', w: 1920, h: 1080 },
  { id: '1080x1080', label: '1080 × 1080', w: 1080, h: 1080 },
  { id: '1280x720', label: '1280 × 720', w: 1280, h: 720 },
  { id: 'custom', label: 'Custom' },
];

export const ExportPanel: React.FC<ExportPanelProps> = ({
  project,
  exportConfig,
  onChangeExportConfig,
  settings,
  playheadRef,
  onExportComplete,
}) => {
  const [capabilities, setCapabilities] = useState<ExportCapabilities | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState<{
    result: ExportResult;
    url: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const lastUrlRef = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;
    detectExportCapabilities(exportConfig.width, exportConfig.height).then((caps) => {
      if (mounted) setCapabilities(caps);
    });
    return () => {
      mounted = false;
    };
  }, [exportConfig.width, exportConfig.height]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const triggerDownload = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const startExport = async (overrideFormat?: ExportFormat) => {
    const activeConfig: ExportConfig = overrideFormat
      ? { ...exportConfig, format: overrideFormat }
      : exportConfig;

    if (activeConfig.width < 64 || activeConfig.height < 64) {
      setError('Dimensions must be at least 64 × 64 pixels.');
      return;
    }
    if (activeConfig.width > 3840 || activeConfig.height > 2160) {
      setError('Maximum supported dimension is 3840 × 2160.');
      return;
    }

    setError(null);
    setIsExporting(true);
    setProgress({
      phase: 'preparing',
      percent: 1,
      message: 'Initializing transparent export pipeline...',
    });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await runOverlayExport(project, activeConfig, {
        captureTimeSeconds: playheadRef.current,
        autoVerifyAlpha: settings.autoVerifyAlpha,
        onProgress: setProgress,
        signal: controller.signal,
      });

      const url = URL.createObjectURL(result.blob);
      lastUrlRef.current = url;
      setCompleted({ result, url });
      onExportComplete(result, url);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Export cancelled.');
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : typeof err === 'string'
              ? err
              : 'Export failed unexpectedly. Try Transparent PNG Sequence (.zip).';
        setError(msg);
      }
      setProgress(null);
    } finally {
      setIsExporting(false);
      abortRef.current = null;
    }
  };

  return (
    <div className="space-y-4">
      {/* Format Selector */}
      <section className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white">
            Export Format
          </h3>
          <span className="text-[11px] font-semibold text-[#53FC18]">
            Alpha Ready
          </span>
        </div>

        <div className="space-y-2">
          {FORMAT_OPTIONS.map((fmt) => {
            const Icon = fmt.icon;
            const active = exportConfig.format === fmt.id;
            return (
              <button
                key={fmt.id}
                type="button"
                onClick={() =>
                  onChangeExportConfig((c) => ({ ...c, format: fmt.id }))
                }
                data-testid={`export-format-${fmt.id}`}
                className={`w-full flex items-center justify-between rounded-xl p-3 border text-left transition cursor-pointer ${
                  active
                    ? 'bg-[#53FC18]/12 border-[#53FC18] text-white'
                    : 'bg-[#14191D] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`rounded-lg p-2 ${
                      active
                        ? 'bg-[#53FC18] text-[#090B0D]'
                        : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{fmt.title}</div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {fmt.subtitle}
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 ml-2 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                    fmt.id === 'gif'
                      ? 'bg-amber-500/20 text-amber-300'
                      : active
                        ? 'bg-[#53FC18]/25 text-[#53FC18]'
                        : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {fmt.badge}
                </span>
              </button>
            );
          })}
        </div>

        {exportConfig.format === 'gif' && (
          <div className="flex items-start gap-2 rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-[11px] text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
            <span>
              <strong>GIF Transparency Notice:</strong> GIF supports only binary (on/off) transparency, so soft neon glows are clipped at alpha threshold. For OBS gameplay overlays, choose <strong>WebM VP9 Alpha</strong> or <strong>PNG Sequence</strong>.
            </span>
          </div>
        )}
      </section>

      {/* Dimensions */}
      <section className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-white">
          Output Resolution
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {RESOLUTION_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                onChangeExportConfig((c) => ({
                  ...c,
                  resolutionPreset: preset.id,
                  width: preset.w ?? c.width,
                  height: preset.h ?? c.height,
                }))
              }
              className={`rounded-lg py-2 px-2.5 text-xs font-semibold border cursor-pointer ${
                exportConfig.resolutionPreset === preset.id
                  ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                  : 'bg-[#14191D] border-white/10 text-slate-300'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {exportConfig.resolutionPreset === 'custom' && (
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Width (px)
              </label>
              <input
                type="number"
                min={64}
                max={3840}
                step={2}
                value={exportConfig.width}
                onChange={(e) => {
                  const val = parseInt(e.target.value || '1920', 10);
                  onChangeExportConfig((c) => ({
                    ...c,
                    width: Number.isNaN(val) ? 1920 : Math.max(64, val),
                  }));
                }}
                className="w-full rounded-lg bg-[#14191D] border border-white/15 px-3 py-1.5 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Height (px)
              </label>
              <input
                type="number"
                min={64}
                max={2160}
                step={2}
                value={exportConfig.height}
                onChange={(e) => {
                  const val = parseInt(e.target.value || '1080', 10);
                  onChangeExportConfig((c) => ({
                    ...c,
                    height: Number.isNaN(val) ? 1080 : Math.max(64, val),
                  }));
                }}
                className="w-full rounded-lg bg-[#14191D] border border-white/15 px-3 py-1.5 text-xs font-mono text-white"
              />
            </div>
          </div>
        )}
      </section>

      {/* FPS, Duration, Quality & Transparency */}
      <section className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-white">
          Render Settings
        </h3>

        {exportConfig.format === 'png' && project.alternating?.enabled && (
          <div className="rounded-xl bg-[#53FC18]/10 border border-[#53FC18]/30 px-3 py-2 text-[11px] text-slate-200">
            Static PNG exports the currently selected preview button state:{' '}
            <strong className="text-[#53FC18] uppercase">
              {computeAlternatingState(project.alternating, playheadRef.current)
                .activeButton === 'subscribe'
                ? project.subscribeButton.text.trim() || 'SUBSCRIBE'
                : project.followButton.text.trim() || 'FOLLOW'}
            </strong>
          </div>
        )}

        {exportConfig.format !== 'png' && (
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Frame Rate
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {([30, 60] as const).map((fps) => (
                  <button
                    key={fps}
                    type="button"
                    onClick={() => onChangeExportConfig((c) => ({ ...c, fps }))}
                    className={`rounded-lg py-1.5 text-xs font-bold border cursor-pointer ${
                      exportConfig.fps === fps
                        ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                        : 'bg-[#14191D] border-white/10 text-slate-300'
                    }`}
                  >
                    {fps} FPS
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] text-slate-400">Duration</label>
                <button
                  type="button"
                  onClick={() =>
                    onChangeExportConfig((c) => ({
                      ...c,
                      duration: getEffectiveProjectDuration(project),
                    }))
                  }
                  className="text-[10px] text-[#53FC18] hover:underline cursor-pointer"
                >
                  Match ({getEffectiveProjectDuration(project)}s)
                </button>
              </div>
              <input
                type="number"
                min={2}
                max={project.alternating?.enabled ? 35 : 10}
                step={0.5}
                value={exportConfig.duration}
                onChange={(e) => {
                  const maxDur = project.alternating?.enabled ? 35 : 10;
                  const val = parseFloat(e.target.value || '5');
                  onChangeExportConfig((c) => ({
                    ...c,
                    duration: Number.isNaN(val)
                      ? 5
                      : Math.min(maxDur, Math.max(2, val)),
                  }));
                }}
                className="w-full rounded-lg bg-[#14191D] border border-white/15 px-3 py-1.5 text-xs font-mono text-white"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Quality</label>
          <div className="grid grid-cols-3 gap-1.5">
            {(['medium', 'high', 'ultra'] as ExportQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onChangeExportConfig((c) => ({ ...c, quality: q }))}
                className={`rounded-lg py-1.5 text-xs font-semibold capitalize border cursor-pointer ${
                  exportConfig.quality === q
                    ? 'bg-[#53FC18]/15 border-[#53FC18] text-[#53FC18]'
                    : 'bg-[#14191D] border-white/10 text-slate-300'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {exportConfig.format === 'webm' && (
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              WebM Alpha Engine
            </label>
            <select
              value={exportConfig.engine}
              onChange={(e) =>
                onChangeExportConfig((c) => ({
                  ...c,
                  engine: e.target.value as WebMEnginePreference,
                }))
              }
              className="w-full rounded-lg bg-[#14191D] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#53FC18]"
            >
              <option value="auto">
                Auto (Fast WebCodecs VP9 Alpha → FFmpeg Fallback)
              </option>
              <option value="webcodecs">WebCodecs VP9 Alpha (Fast Hardware/GPU)</option>
              <option value="ffmpeg">FFmpeg.wasm (WebM yuva420p Alpha)</option>
            </select>

            {capabilities && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 ${
                    capabilities.vp9EncodeSupported
                      ? 'bg-[#53FC18]/15 text-[#53FC18]'
                      : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {capabilities.vp9EncodeSupported
                    ? 'WebCodecs VP9 Ready'
                    : 'WebCodecs VP9 Unavailable'}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 ${
                    capabilities.ffmpegAssetsReachable
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-slate-500/20 text-slate-400'
                  }`}
                >
                  {capabilities.ffmpegAssetsReachable
                    ? 'FFmpeg.wasm Local Ready'
                    : 'FFmpeg.wasm Offline'}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Transparent Background Switch */}
        <label className="flex items-center justify-between rounded-xl bg-[#14191D] border border-[#53FC18]/30 px-3 py-2.5 cursor-pointer">
          <div>
            <div className="text-xs font-bold text-white">
              Transparent Background (OBS Alpha)
            </div>
            <div className="text-[11px] text-slate-400">
              Empty canvas areas stay 100% transparent over gameplay
            </div>
          </div>
          <input
            type="checkbox"
            checked={exportConfig.transparentBackground}
            onChange={(e) =>
              onChangeExportConfig((c) => ({
                ...c,
                transparentBackground: e.target.checked,
              }))
            }
            data-testid="transparent-bg-toggle"
            className="h-4 w-4 accent-[#53FC18]"
          />
        </label>
      </section>

      {/* Primary Export Trigger */}
      <div className="space-y-2.5">
        {!isExporting ? (
          <button
            type="button"
            onClick={() => void startExport()}
            data-testid="start-export-btn"
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#53FC18] px-4 py-3 text-sm font-extrabold text-[#090B0D] shadow-[0_0_24px_rgba(83,252,24,0.3)] hover:bg-[#66ff30] transition cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            <span>
              {exportConfig.format === 'webm'
                ? 'Render Transparent WebM'
                : exportConfig.format === 'png-sequence'
                  ? 'Export PNG Sequence (.zip)'
                  : exportConfig.format === 'gif'
                    ? 'Render Animated GIF'
                    : 'Export Static PNG'}
            </span>
          </button>
        ) : (
          <div className="rounded-xl bg-[#0F1317] border border-[#53FC18]/40 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Loader2 className="h-4 w-4 animate-spin text-[#53FC18]" />
                <span>{progress?.message || 'Rendering...'}</span>
              </div>
              <span className="font-mono text-xs font-bold text-[#53FC18]">
                {progress?.percent ?? 0}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#53FC18] transition-all duration-150"
                style={{ width: `${progress?.percent ?? 0}%` }}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancel Export
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/35 p-3.5 space-y-2 text-xs text-red-200">
            <div className="flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
              <span>{error}</span>
            </div>
            {exportConfig.format === 'webm' && (
              <button
                type="button"
                onClick={() => void startExport('png-sequence')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
              >
                <FileArchive className="h-3.5 w-3.5 text-[#53FC18]" />
                Fallback: Export Lossless PNG Sequence (.zip)
              </button>
            )}
          </div>
        )}

        {/* Export Result & Verified Alpha Preview */}
        {completed && (
          <div
            data-testid="export-result-card"
            className="rounded-xl bg-[#0F1317] border border-[#53FC18]/45 p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[#53FC18] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-white">Export Complete</div>
                  <div className="text-[11px] text-slate-400">
                    {completed.result.engineUsed} •{' '}
                    {formatBytes(completed.result.blob.size)}
                  </div>
                </div>
              </div>
              {completed.result.alphaVerified && (
                <span className="rounded-full bg-[#53FC18]/20 border border-[#53FC18]/40 px-2.5 py-0.5 text-[10px] font-bold text-[#53FC18]">
                  ALPHA VERIFIED
                </span>
              )}
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed">
              {completed.result.verificationDetails}
            </p>

            {/* Visual transparency check of the actual exported file */}
            {completed.result.mimeType === 'video/webm' && (
              <div className="rounded-lg overflow-hidden checkerboard-backdrop-sm border border-white/15 p-2">
                <video
                  src={completed.url}
                  autoPlay
                  loop
                  muted
                  playsInline
                  data-testid="exported-webm-video"
                  className="w-full max-h-40 object-contain"
                />
              </div>
            )}

            {(completed.result.mimeType === 'image/png' ||
              completed.result.mimeType === 'image/gif') && (
              <div className="rounded-lg overflow-hidden checkerboard-backdrop-sm border border-white/15 p-2">
                <img
                  src={completed.url}
                  alt="Exported transparent overlay"
                  className="w-full max-h-40 object-contain mx-auto"
                />
              </div>
            )}

            {completed.result.warnings.map((w, idx) => (
              <p key={idx} className="text-[11px] text-amber-300">
                {w}
              </p>
            ))}

            <button
              type="button"
              onClick={() =>
                triggerDownload(completed.url, completed.result.filename)
              }
              data-testid="download-export-btn"
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-white text-[#090B0D] py-2.5 text-xs font-extrabold hover:bg-[#53FC18] transition cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Download {completed.result.filename}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
