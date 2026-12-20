import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileArchive,
  Film,
  Loader2,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  runIntroExport,
  type IntroExportProgress,
  type IntroExportResult,
} from '../../engine/intro/introExportEngine';
import { formatBytes } from '../../utils/imageUtils';
import type {
  IntroExportConfig,
  IntroExportFormat,
  IntroExportQuality,
  IntroProject,
  IntroResolutionPreset,
} from '../../types/intro';

interface IntroExportPanelProps {
  project: IntroProject;
  exportConfig: IntroExportConfig;
  onChangeExportConfig: (
    updater: (prev: IntroExportConfig) => IntroExportConfig
  ) => void;
  onUpdateProjectDuration: (duration: number) => void;
  onExportComplete: (result: IntroExportResult, downloadUrl: string) => void;
}

const FORMAT_CARDS: Array<{
  id: IntroExportFormat;
  title: string;
  subtitle: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'mp4',
    title: 'MP4 Video (H.264)',
    subtitle: 'Universal YouTube, Kick & Premiere format',
    badge: 'STANDARD',
    icon: Film,
  },
  {
    id: 'webm',
    title: 'WebM Video (VP9)',
    subtitle: 'Compact high-quality web & OBS video',
    badge: 'COMPACT',
    icon: Film,
  },
  {
    id: 'webm-alpha',
    title: 'Transparent WebM (VP9 Alpha)',
    subtitle: 'Preserves genuine alpha channel for OBS overlays',
    badge: 'ALPHA',
    icon: Sparkles,
  },
  {
    id: 'png-sequence',
    title: 'PNG Sequence (.zip)',
    subtitle: 'Lossless 32-bit RGBA frames + audio_mix.wav',
    badge: 'LOSSLESS',
    icon: FileArchive,
  },
];

const RESOLUTIONS: Array<{
  id: IntroResolutionPreset;
  label: string;
  w: number;
  h: number;
}> = [
  { id: '1920x1080', label: '1920 × 1080 (Full HD)', w: 1920, h: 1080 },
  { id: '2560x1440', label: '2560 × 1440 (2K QHD)', w: 2560, h: 1440 },
  { id: '3840x2160', label: '3840 × 2160 (4K UHD)', w: 3840, h: 2160 },
  { id: '1080x1920', label: '1080 × 1920 (Vertical)', w: 1080, h: 1920 },
  { id: '1080x1080', label: '1080 × 1080 (Square)', w: 1080, h: 1080 },
];

export const IntroExportPanel: React.FC<IntroExportPanelProps> = ({
  project,
  exportConfig,
  onChangeExportConfig,
  onUpdateProjectDuration,
  onExportComplete,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<IntroExportProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{
    result: IntroExportResult;
    url: string;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleStartExport = async () => {
    setErrorMsg(null);
    setIsExporting(true);
    setProgress({
      phase: 'preparing',
      percent: 1,
      message: 'Initializing video render pipeline...',
    });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await runIntroExport(
        project,
        exportConfig,
        (p) => setProgress(p),
        controller.signal
      );
      const url = URL.createObjectURL(result.blob);
      setLastResult({ result, url });
      onExportComplete(result, url);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setErrorMsg('Export cancelled.');
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Intro video export failed.'
        );
      }
    } finally {
      setIsExporting(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleDownload = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div
      className="rounded-2xl bg-[#14191D] border border-white/10 p-4 sm:p-5 space-y-5"
      data-testid="intro-export-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-white">
            Export Intro Video
          </h3>
          <p className="text-xs text-slate-400">
            Client-side WebCodecs & FFmpeg.wasm rendering — no watermarks, no server uploads.
          </p>
        </div>
      </div>

      {/* Format Selection */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {FORMAT_CARDS.map((fmt) => {
          const Icon = fmt.icon;
          const active = exportConfig.format === fmt.id;
          return (
            <button
              key={fmt.id}
              type="button"
              onClick={() =>
                onChangeExportConfig((c) => ({ ...c, format: fmt.id }))
              }
              data-testid={`intro-export-fmt-${fmt.id}`}
              className={`text-left rounded-xl p-3 border transition cursor-pointer ${
                active
                  ? 'bg-[#18211A] border-[#53FC18] shadow-[0_0_16px_rgba(83,252,24,0.16)]'
                  : 'bg-[#0F1317] border-white/10 hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <Icon
                  className={`h-4 w-4 ${active ? 'text-[#53FC18]' : 'text-slate-400'}`}
                />
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold text-slate-200">
                  {fmt.badge}
                </span>
              </div>
              <div className="text-xs font-bold text-white">{fmt.title}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {fmt.subtitle}
              </div>
            </button>
          );
        })}
      </div>

      {/* Resolution, FPS, Duration, Quality, Bitrate, Audio */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-400 mb-1">
            Resolution
          </label>
          <select
            value={exportConfig.resolution}
            data-testid="intro-export-resolution"
            onChange={(e) => {
              const res = RESOLUTIONS.find((r) => r.id === e.target.value);
              if (!res) return;
              onChangeExportConfig((c) => ({
                ...c,
                resolution: res.id,
                width: res.w,
                height: res.h,
              }));
            }}
            className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white"
          >
            {RESOLUTIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-400 mb-1">
            Frame Rate (FPS)
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {([24, 30, 60] as const).map((fps) => (
              <button
                key={fps}
                type="button"
                onClick={() => onChangeExportConfig((c) => ({ ...c, fps }))}
                data-testid={`intro-export-fps-${fps}`}
                className={`rounded-xl py-2 text-xs font-bold border cursor-pointer ${
                  exportConfig.fps === fps
                    ? 'bg-[#53FC18]/20 border-[#53FC18] text-[#53FC18]'
                    : 'bg-[#0F1317] border-white/10 text-slate-300'
                }`}
              >
                {fps} FPS
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-400 mb-1">
            Duration (Seconds)
          </label>
          <div className="flex items-center gap-1.5">
            {[5, 10, 15, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  onUpdateProjectDuration(d);
                  onChangeExportConfig((c) => ({ ...c, duration: d }));
                }}
                className={`flex-1 rounded-xl py-2 text-xs font-bold border cursor-pointer ${
                  exportConfig.duration === d
                    ? 'bg-[#53FC18]/20 border-[#53FC18] text-[#53FC18]'
                    : 'bg-[#0F1317] border-white/10 text-slate-300'
                }`}
              >
                {d}s
              </button>
            ))}
            <input
              type="number"
              min={2}
              max={60}
              value={exportConfig.duration}
              onChange={(e) => {
                const v = Math.max(2, Math.min(60, Number(e.target.value) || 5));
                onUpdateProjectDuration(v);
                onChangeExportConfig((c) => ({ ...c, duration: v }));
              }}
              className="w-14 rounded-xl bg-[#0F1317] border border-white/15 px-2 py-2 text-xs text-white text-center"
              title="Custom duration in seconds"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-400 mb-1">
            Quality Preset
          </label>
          <select
            value={exportConfig.quality}
            onChange={(e) => {
              const q = e.target.value as IntroExportQuality;
              const bitrate = q === 'ultra' ? 12000 : q === 'high' ? 8000 : 4000;
              onChangeExportConfig((c) => ({
                ...c,
                quality: q,
                bitrateKbps: bitrate,
              }));
            }}
            className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white"
          >
            <option value="standard">Standard (Fast)</option>
            <option value="high">High (Recommended)</option>
            <option value="ultra">Ultra (Master)</option>
          </select>
        </div>

        <div>
          <div className="flex justify-between text-[11px] font-semibold text-slate-400 mb-1">
            <span>Video Bitrate</span>
            <span>{(exportConfig.bitrateKbps / 1000).toFixed(1)} Mbps</span>
          </div>
          <input
            type="range"
            min={2000}
            max={24000}
            step={1000}
            value={exportConfig.bitrateKbps}
            onChange={(e) =>
              onChangeExportConfig((c) => ({
                ...c,
                bitrateKbps: Number(e.target.value),
              }))
            }
            className="w-full studio-slider mt-2"
          />
        </div>

        <div className="flex items-end">
          <label className="w-full flex items-center justify-between rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs font-semibold text-white cursor-pointer">
            <span>Include Audio & SFX</span>
            <input
              type="checkbox"
              checked={exportConfig.includeAudio}
              onChange={(e) =>
                onChangeExportConfig((c) => ({
                  ...c,
                  includeAudio: e.target.checked,
                }))
              }
              className="accent-[#53FC18]"
            />
          </label>
        </div>
      </div>

      {/* Action Buttons & Progress */}
      <div className="flex flex-wrap items-center gap-3">
        {!isExporting ? (
          <button
            type="button"
            onClick={handleStartExport}
            data-testid="intro-start-export-btn"
            className="inline-flex items-center gap-2 rounded-xl bg-[#53FC18] px-5 py-2.5 text-xs font-extrabold text-[#090B0D] shadow-[0_0_20px_rgba(83,252,24,0.28)] hover:bg-[#66ff30] cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Render & Export Intro</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCancel}
            className="inline-flex items-center gap-2 rounded-xl bg-red-500/20 border border-red-500/40 px-4 py-2.5 text-xs font-bold text-red-300 hover:bg-red-500/30 cursor-pointer"
          >
            <XCircle className="h-4 w-4" />
            <span>Cancel Export</span>
          </button>
        )}

        {lastResult && !isExporting && (
          <button
            type="button"
            onClick={() =>
              handleDownload(lastResult.url, lastResult.result.filename)
            }
            data-testid="intro-download-result-btn"
            className="inline-flex items-center gap-2 rounded-xl bg-white/10 border border-[#53FC18]/50 px-4 py-2.5 text-xs font-bold text-[#53FC18] hover:bg-[#53FC18]/15 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>
              Download {lastResult.result.filename} (
              {formatBytes(lastResult.result.blob.size)})
            </span>
          </button>
        )}
      </div>

      {isExporting && progress && (
        <div className="rounded-xl bg-[#0F1317] border border-white/10 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 font-semibold text-white">
              <Loader2 className="h-4 w-4 animate-spin text-[#53FC18]" />
              {progress.message}
            </span>
            <span className="font-mono text-[#53FC18] font-bold">
              {progress.percent}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#53FC18] transition-all duration-150"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 flex items-start gap-2 text-xs text-red-300">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {lastResult && !isExporting && (
        <div className="rounded-xl bg-[#0F1317] border border-[#53FC18]/30 p-3.5 space-y-1.5 text-xs">
          <div className="flex items-center gap-2 font-bold text-[#53FC18]">
            <CheckCircle2 className="h-4 w-4" />
            <span>
              Export Complete • {lastResult.result.engineUsed} •{' '}
              {lastResult.result.width}×{lastResult.result.height} @{' '}
              {lastResult.result.fps}fps
              {lastResult.result.hasAudio ? ' • Audio Included' : ''}
            </span>
          </div>
          <p className="text-slate-400">{lastResult.result.verificationDetails}</p>
          {lastResult.result.warnings.map((w, idx) => (
            <div key={idx} className="flex items-start gap-1.5 text-amber-300 pt-1">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
