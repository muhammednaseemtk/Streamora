import React, { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  renderIntroFrame,
  type IntroRenderAssets,
} from '../../engine/intro/introRenderer';
import { IntroLiveAudioController } from '../../engine/intro/introAudioEngine';
import { loadImage } from '../../utils/imageUtils';
import { getMediaBlob } from '../../utils/introMediaDb';
import type { IntroProject } from '../../types/intro';

type PreviewQuality = 'draft' | 'balanced' | 'full';

interface IntroLivePreviewProps {
  project: IntroProject;
  width: number;
  height: number;
  timeRef: React.MutableRefObject<number>;
  isPlaying: boolean;
  onSetPlaying: (playing: boolean) => void;
  onReplay: () => void;
  onToggleMasterMute: () => void;
}

export const IntroLivePreview: React.FC<IntroLivePreviewProps> = ({
  project,
  width,
  height,
  timeRef,
  isPlaying,
  onSetPlaying,
  onReplay,
  onToggleMasterMute,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const timeLabelRef = useRef<HTMLSpanElement | null>(null);

  const assetsRef = useRef<IntroRenderAssets>({
    logoImage: null,
    profileImage: null,
    bgImage: null,
    bgVideo: null,
  });

  const audioCtrlRef = useRef<IntroLiveAudioController | null>(null);
  const projectRef = useRef(project);
  const playingRef = useRef(isPlaying);
  projectRef.current = project;
  playingRef.current = isPlaying;

  const [zoom, setZoom] = useState(1);
  const [quality, setQuality] = useState<PreviewQuality>('balanced');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Load logo, profile, background image
  useEffect(() => {
    let active = true;
    const loadImg = async (
      dataUrl: string | null,
      mediaId: string | null
    ): Promise<HTMLImageElement | null> => {
      if (dataUrl) {
        try {
          return await loadImage(dataUrl);
        } catch {
          // fallback
        }
      }
      if (mediaId) {
        const rec = await getMediaBlob(mediaId);
        if (rec) {
          const url = URL.createObjectURL(rec.blob);
          try {
            return await loadImage(url);
          } finally {
            URL.revokeObjectURL(url);
          }
        }
      }
      return null;
    };

    Promise.all([
      loadImg(project.logo.dataUrl, project.logo.mediaId),
      loadImg(project.branding.profileDataUrl, project.branding.profileMediaId),
      loadImg(project.background.imageDataUrl, project.background.imageMediaId),
    ]).then(([logoImage, profileImage, bgImage]) => {
      if (!active) return;
      assetsRef.current.logoImage = logoImage;
      assetsRef.current.profileImage = profileImage;
      assetsRef.current.bgImage = bgImage;
    });

    return () => {
      active = false;
    };
  }, [
    project.logo.dataUrl,
    project.logo.mediaId,
    project.branding.profileDataUrl,
    project.branding.profileMediaId,
    project.background.imageDataUrl,
    project.background.imageMediaId,
  ]);

  // Load background video if selected
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    const mediaId = project.background.videoMediaId;

    if (!mediaId) {
      assetsRef.current.bgVideo = null;
      return;
    }

    getMediaBlob(mediaId).then((rec) => {
      if (!active || !rec) return;
      objectUrl = URL.createObjectURL(rec.blob);
      const vid = document.createElement('video');
      vid.src = objectUrl;
      vid.muted = true;
      vid.loop = true;
      vid.playsInline = true;
      vid.preload = 'auto';
      vid.onloadeddata = () => {
        if (active) {
          assetsRef.current.bgVideo = vid;
          if (playingRef.current) {
            void vid.play().catch(() => {});
          }
        }
      };
    });

    return () => {
      active = false;
      if (assetsRef.current.bgVideo) {
        assetsRef.current.bgVideo.pause();
        assetsRef.current.bgVideo = null;
      }
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [project.background.videoMediaId]);

  // Sync audio playback with Play/Pause
  useEffect(() => {
    if (!audioCtrlRef.current) {
      audioCtrlRef.current = new IntroLiveAudioController();
    }
    const ctrl = audioCtrlRef.current;

    if (isPlaying) {
      void ctrl.playMixedFrom(projectRef.current, timeRef.current);
      if (assetsRef.current.bgVideo) {
        assetsRef.current.bgVideo.currentTime = timeRef.current % Math.max(0.1, assetsRef.current.bgVideo.duration || 1);
        void assetsRef.current.bgVideo.play().catch(() => {});
      }
    } else {
      ctrl.stop();
      if (assetsRef.current.bgVideo) {
        assetsRef.current.bgVideo.pause();
      }
    }

    return () => {
      ctrl.stop();
    };
  }, [isPlaying, project.audio.masterMuted, timeRef]);

  useEffect(() => {
    return () => {
      audioCtrlRef.current?.dispose();
      audioCtrlRef.current = null;
    };
  }, []);

  const aspect = width / Math.max(1, height);
  const maxDim =
    quality === 'draft' ? 640 : quality === 'balanced' ? 1280 : 1920;
  const renderW = aspect >= 1 ? Math.min(maxDim, width) : Math.min(Math.round(maxDim * 0.65), width);
  const renderH = Math.max(64, Math.round(renderW / aspect));

  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastNow) / 1000);
      lastNow = now;

      const proj = projectRef.current;
      const dur = Math.max(1, proj.duration);

      if (playingRef.current) {
        let nextT = timeRef.current + dt;
        if (nextT >= dur) {
          nextT = nextT % dur;
          void audioCtrlRef.current?.playMixedFrom(proj, 0);
        }
        timeRef.current = nextT;
      }

      const t = timeRef.current;
      if (timeLabelRef.current) {
        timeLabelRef.current.textContent = `${t.toFixed(2)}s / ${dur.toFixed(1)}s`;
      }

      const mainCanvas = canvasRef.current;
      if (mainCanvas) {
        const ctx = mainCanvas.getContext('2d');
        if (ctx) {
          renderIntroFrame(ctx, renderW, renderH, proj, t, assetsRef.current);
        }
      }

      if (isFullscreen && fsCanvasRef.current) {
        const fsCtx = fsCanvasRef.current.getContext('2d');
        if (fsCtx) {
          renderIntroFrame(fsCtx, renderW, renderH, proj, t, assetsRef.current);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [renderW, renderH, isFullscreen, timeRef]);

  const isTransparent = project.background.mode === 'transparent';

  return (
    <div className="rounded-2xl bg-[#14191D] border border-white/10 overflow-hidden flex flex-col">
      {/* Top Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10 bg-[#0F1317]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSetPlaying(!isPlaying)}
            data-testid="intro-preview-play-btn"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#53FC18] px-3 py-1.5 text-xs font-extrabold text-[#090B0D] hover:bg-[#66ff30] cursor-pointer"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Play</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onReplay}
            data-testid="intro-preview-replay-btn"
            className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Replay</span>
          </button>

          <button
            type="button"
            onClick={onToggleMasterMute}
            className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
            title={project.audio.masterMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {project.audio.masterMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-red-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[#53FC18]" />
            )}
          </button>

          <span
            ref={timeLabelRef}
            className="ml-1 font-mono text-xs text-slate-300"
          >
            0.00s / {project.duration.toFixed(1)}s
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={quality}
            onChange={(e) => setQuality(e.target.value as PreviewQuality)}
            aria-label="Preview quality"
            className="rounded-lg bg-[#14191D] border border-white/15 px-2 py-1 text-[11px] font-semibold text-slate-200 focus:outline-none focus:border-[#53FC18]"
          >
            <option value="draft">Draft (Fast)</option>
            <option value="balanced">Balanced (720p)</option>
            <option value="full">Full (1080p)</option>
          </select>

          <div className="flex items-center rounded-lg bg-[#14191D] border border-white/10">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
              className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 text-[11px] font-mono text-slate-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, +(z + 0.25).toFixed(2)))}
              className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Fullscreen</span>
          </button>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div
        className={`relative flex items-center justify-center overflow-auto p-4 min-h-[300px] sm:min-h-[380px] max-h-[540px] ${
          isTransparent ? 'checkerboard-backdrop' : 'bg-[#07090B]'
        }`}
      >
        <div
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
          }}
          className="transition-transform duration-150 shadow-2xl border border-white/10 rounded-lg overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            width={renderW}
            height={renderH}
            data-testid="intro-live-canvas"
            className="block max-w-full max-h-[460px] w-auto h-auto"
          />
        </div>

        {isTransparent && (
          <span className="absolute bottom-3 left-3 rounded-full bg-black/70 border border-[#53FC18]/40 px-2.5 py-0.5 text-[10px] font-bold text-[#53FC18]">
            Transparent Alpha Mode
          </span>
        )}
      </div>

      {/* Fullscreen Modal */}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col">
          <div className="flex items-center justify-between px-6 py-3 border-b border-white/10">
            <span className="text-sm font-bold text-white">
              {project.name} — Fullscreen Preview
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSetPlaying(!isPlaying)}
                className="rounded-lg bg-[#53FC18] px-3 py-1.5 text-xs font-extrabold text-[#090B0D] cursor-pointer"
              >
                {isPlaying ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>Exit</span>
              </button>
            </div>
          </div>
          <div
            className={`flex-1 flex items-center justify-center p-6 ${
              isTransparent ? 'checkerboard-backdrop' : ''
            }`}
          >
            <canvas
              ref={fsCanvasRef}
              width={renderW}
              height={renderH}
              className="max-w-full max-h-full rounded-lg border border-white/10 shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
};
