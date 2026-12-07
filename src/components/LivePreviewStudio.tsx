import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getTemplateMetadata } from '../data/templates';
import { getEffectiveProjectDuration } from '../engine/timeline';
import { renderOverlayFrame } from '../engine/renderer';
import { loadImage } from '../utils/imageUtils';
import type { OverlayProject, PreviewBackdropMode } from '../types/overlay';

interface LivePreviewStudioProps {
  project: OverlayProject;
  backdropMode: PreviewBackdropMode;
  customColor: string;
  onChangeBackdrop: (mode: PreviewBackdropMode, customColor?: string) => void;
  previewWidth: number;
  previewHeight: number;
  timeRef: React.MutableRefObject<number>;
  isPlaying: boolean;
  onSetPlaying: (playing: boolean) => void;
  onReplay: () => void;
}

export const LivePreviewStudio: React.FC<LivePreviewStudioProps> = ({
  project,
  backdropMode,
  customColor,
  onChangeBackdrop,
  previewWidth,
  previewHeight,
  timeRef,
  isPlaying,
  onSetPlaying,
  onReplay,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fullscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const avatarRef = useRef<HTMLImageElement | null>(null);
  const scrubberRef = useRef<HTMLInputElement | null>(null);
  const fsScrubberRef = useRef<HTMLInputElement | null>(null);
  const timeLabelRef = useRef<HTMLSpanElement | null>(null);
  const fsTimeLabelRef = useRef<HTMLSpanElement | null>(null);

  const projectRef = useRef(project);
  const playingRef = useRef(isPlaying);

  const [zoom, setZoom] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState(false);

  projectRef.current = project;
  playingRef.current = isPlaying;

  useEffect(() => {
    let active = true;
    if (!project.profile.dataUrl) {
      avatarRef.current = null;
      return;
    }
    loadImage(project.profile.dataUrl)
      .then((img) => {
        if (active) avatarRef.current = img;
      })
      .catch(() => {
        if (active) avatarRef.current = null;
      });
    return () => {
      active = false;
    };
  }, [project.profile.dataUrl]);

  const aspect = previewWidth / Math.max(1, previewHeight);
  const renderW = aspect >= 1 ? Math.min(1280, previewWidth) : Math.min(960, previewWidth);
  const renderH = Math.max(64, Math.round(renderW / aspect));

  const syncDomScrubber = (t: number) => {
    const str = `${t.toFixed(2)}s`;
    if (timeLabelRef.current) timeLabelRef.current.textContent = str;
    if (fsTimeLabelRef.current) fsTimeLabelRef.current.textContent = str;
    if (scrubberRef.current) scrubberRef.current.value = String(t);
    if (fsScrubberRef.current) fsScrubberRef.current.value = String(t);
  };

  useEffect(() => {
    let rafId = 0;
    let lastTimestamp = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastTimestamp) / 1000);
      lastTimestamp = now;

      const proj = projectRef.current;
      const duration = getEffectiveProjectDuration(proj);
      const shouldLoop = proj.alternating?.enabled
        ? proj.alternating.loop
        : proj.animation.loop;

      if (playingRef.current) {
        let nextTime = timeRef.current + dt;
        if (nextTime >= duration) {
          if (shouldLoop) {
            nextTime = nextTime % duration;
          } else {
            nextTime = duration;
            playingRef.current = false;
            onSetPlaying(false);
          }
        }
        timeRef.current = nextTime;
      }

      syncDomScrubber(Math.min(duration, timeRef.current));

      const drawTo = (el: HTMLCanvasElement | null) => {
        if (!el) return;
        const ctx = el.getContext('2d', { alpha: true });
        if (!ctx) return;
        renderOverlayFrame(
          ctx,
          el.width,
          el.height,
          proj,
          timeRef.current,
          avatarRef.current
        );
      };

      drawTo(canvasRef.current);
      if (isFullscreen) {
        drawTo(fullscreenCanvasRef.current);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isFullscreen, onSetPlaying, timeRef]);

  const handleManualScrub = (val: number) => {
    timeRef.current = val;
    syncDomScrubber(val);
    const el = canvasRef.current;
    if (el) {
      const ctx = el.getContext('2d', { alpha: true });
      if (ctx) {
        renderOverlayFrame(ctx, el.width, el.height, project, val, avatarRef.current);
      }
    }
  };

  const templateMeta = getTemplateMetadata(project.templateId);
  const duration = getEffectiveProjectDuration(project);

  const getStageBackdropStyle = (): { className: string; style?: React.CSSProperties } => {
    switch (backdropMode) {
      case 'checkerboard':
        return { className: 'checkerboard-backdrop' };
      case 'black':
        return { className: 'bg-black' };
      case 'white':
        return { className: 'bg-white' };
      case 'custom':
        return { className: '', style: { backgroundColor: customColor } };
    }
  };

  const backdropAttr = getStageBackdropStyle();

  const renderControlsBar = (fullscreenView = false) => (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#101418] px-4 py-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onSetPlaying(!isPlaying)}
          data-testid="preview-play-pause"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#53FC18] px-3 py-1.5 text-xs font-bold text-[#090B0D] hover:bg-[#64ff2e] transition cursor-pointer"
          aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{isPlaying ? 'Pause' : 'Play'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onReplay();
            syncDomScrubber(0);
          }}
          data-testid="preview-replay"
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 transition cursor-pointer"
          aria-label="Replay animation"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#53FC18]" />
          <span>Replay</span>
        </button>
      </div>

      <div className="flex flex-1 min-w-[160px] items-center gap-2.5">
        <span
          ref={fullscreenView ? fsTimeLabelRef : timeLabelRef}
          data-testid={fullscreenView ? 'fs-preview-timecode' : 'preview-timecode'}
          className="font-mono text-[11px] text-slate-300 w-12 text-right tabular-nums"
        >
          {timeRef.current.toFixed(2)}s
        </span>
        <input
          ref={fullscreenView ? fsScrubberRef : scrubberRef}
          type="range"
          min={0}
          max={duration}
          step={0.01}
          defaultValue={timeRef.current}
          onChange={(e) => handleManualScrub(parseFloat(e.target.value))}
          className="studio-slider flex-1"
          aria-label="Animation timeline scrubber"
        />
        <span className="font-mono text-[11px] text-slate-500 w-10 tabular-nums">
          {duration.toFixed(1)}s
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        {!fullscreenView && (
          <>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))}
              className="rounded-lg bg-white/5 border border-white/10 p-1.5 text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              title="Zoom Out"
              aria-label="Zoom out preview"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="rounded-lg bg-white/5 border border-white/10 px-2 py-1 text-[11px] font-mono text-slate-300 hover:text-white cursor-pointer"
              title="Reset zoom"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}
              className="rounded-lg bg-white/5 border border-white/10 p-1.5 text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              title="Zoom In"
              aria-label="Zoom in preview"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => setIsFullscreen((f) => !f)}
          className="rounded-lg bg-white/5 border border-white/10 p-1.5 text-slate-300 hover:text-[#53FC18] hover:border-[#53FC18]/40 cursor-pointer"
          title={fullscreenView ? 'Exit Fullscreen' : 'Fullscreen Preview'}
          aria-label={fullscreenView ? 'Exit Fullscreen' : 'Fullscreen Preview'}
        >
          {fullscreenView ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div className="rounded-2xl bg-[#14191D] border border-white/10 overflow-hidden shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 bg-[#111519]">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#53FC18] shadow-[0_0_10px_#53FC18]" />
            <div>
              <h2 className="text-sm font-bold text-white leading-tight">
                Live Preview Studio
              </h2>
              <p className="text-[11px] text-slate-400">
                {templateMeta.name} • {previewWidth}×{previewHeight}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-medium text-slate-400 mr-1">
              Backdrop:
            </span>
            {(
              [
                { id: 'checkerboard', label: 'Transparent' },
                { id: 'black', label: 'Black' },
                { id: 'white', label: 'White' },
                { id: 'custom', label: 'Custom' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeBackdrop(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  backdropMode === opt.id
                    ? 'bg-[#53FC18]/20 text-[#53FC18] border border-[#53FC18]/50'
                    : 'bg-white/5 text-slate-400 border border-white/10 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}

            {backdropMode === 'custom' && (
              <label className="inline-flex items-center gap-1 cursor-pointer ml-1">
                <input
                  type="color"
                  value={customColor}
                  onChange={(e) => onChangeBackdrop('custom', e.target.value)}
                  className="h-6 w-7 rounded border border-white/20 bg-transparent cursor-pointer"
                  aria-label="Custom backdrop color"
                />
              </label>
            )}
          </div>
        </div>

        <div
          data-testid="preview-stage"
          className={`relative flex items-center justify-center overflow-hidden p-4 sm:p-6 min-h-[290px] sm:min-h-[380px] ${backdropAttr.className}`}
          style={backdropAttr.style}
        >
          <div className="pointer-events-none absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-[#090B0D]/80 backdrop-blur-md border border-white/15 px-2.5 py-1 text-[10px] font-semibold text-slate-200">
            <CheckCircle2 className="h-3 w-3 text-[#53FC18]" />
            <span>Transparent Canvas (Checkerboard Not Exported)</span>
          </div>

          <div
            className="relative flex items-center justify-center transition-transform duration-150"
            style={{
              transform: `scale(${zoom})`,
              width: '100%',
              maxHeight: '460px',
              aspectRatio: `${previewWidth} / ${previewHeight}`,
            }}
          >
            <canvas
              ref={canvasRef}
              width={renderW}
              height={renderH}
              data-testid="live-preview-canvas"
              className="w-full h-full object-contain"
            />
          </div>
        </div>

        {renderControlsBar(false)}
      </div>

      {isFullscreen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#090B0D]/95 backdrop-blur-md">
          <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#53FC18]" />
              <span className="text-sm font-bold text-white">
                {templateMeta.name} — Fullscreen Transparency Preview
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
            >
              Close
            </button>
          </div>
          <div
            className={`flex-1 flex items-center justify-center p-8 overflow-hidden ${backdropAttr.className}`}
            style={backdropAttr.style}
          >
            <canvas
              ref={fullscreenCanvasRef}
              width={renderW}
              height={renderH}
              className="max-w-full max-h-full object-contain"
            />
          </div>
          {renderControlsBar(true)}
        </div>
      )}
    </>
  );
};
