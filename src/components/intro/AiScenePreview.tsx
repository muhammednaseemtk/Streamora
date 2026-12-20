import React, { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { mixAiIntroAudioToBuffer } from '../../engine/intro/aiSceneExportEngine';
import {
  computeSceneTimeline,
  renderAiIntroFrame,
  type AiSceneRenderAssets,
} from '../../engine/intro/aiSceneRenderer';
import type { AiIntroProject } from '../../types/aiIntro';
import { loadImage } from '../../utils/imageUtils';
import { getMediaBlob } from '../../utils/introMediaDb';

type PreviewQuality = 'draft' | 'balanced' | 'full';

interface AiScenePreviewProps {
  project: AiIntroProject;
  width: number;
  height: number;
  timeRef: React.MutableRefObject<number>;
  isPlaying: boolean;
  onSetPlaying: (playing: boolean) => void;
  onReplay: () => void;
  onSeek: (time: number, play?: boolean) => void;
  onToggleMute: () => void;
}

export const AiScenePreview: React.FC<AiScenePreviewProps> = ({
  project,
  width,
  height,
  timeRef,
  isPlaying,
  onSetPlaying,
  onReplay,
  onSeek,
  onToggleMute,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrubberRef = useRef<HTMLInputElement | null>(null);
  const timeLabelRef = useRef<HTMLSpanElement | null>(null);
  const assetsRef = useRef<AiSceneRenderAssets>({
    logoImage: null,
    profileImage: null,
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const projectRef = useRef(project);
  const playingRef = useRef(isPlaying);
  projectRef.current = project;
  playingRef.current = isPlaying;

  const [quality, setQuality] = useState<PreviewQuality>('balanced');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const { slots, totalDuration } = computeSceneTimeline(project.scenes);

  useEffect(() => {
    let active = true;
    const loadOpt = async (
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
          const u = URL.createObjectURL(rec.blob);
          try {
            return await loadImage(u);
          } finally {
            URL.revokeObjectURL(u);
          }
        }
      }
      return null;
    };

    Promise.all([
      loadOpt(project.branding.logoDataUrl, project.branding.logoMediaId),
      loadOpt(project.branding.profileDataUrl, project.branding.profileMediaId),
    ]).then(([logoImage, profileImage]) => {
      if (!active) return;
      assetsRef.current = { logoImage, profileImage };
    });

    return () => {
      active = false;
    };
  }, [
    project.branding.logoDataUrl,
    project.branding.logoMediaId,
    project.branding.profileDataUrl,
    project.branding.profileMediaId,
  ]);

  const stopAudio = () => {
    if (audioSrcRef.current) {
      try {
        audioSrcRef.current.stop();
        audioSrcRef.current.disconnect();
      } catch {
        // ignore
      }
      audioSrcRef.current = null;
    }
  };

  const playAudioFrom = async (offset: number) => {
    stopAudio();
    if (projectRef.current.audio.masterMuted) return;
    const buf = await mixAiIntroAudioToBuffer(
      projectRef.current,
      totalDuration,
      44100
    );
    if (!buf || !playingRef.current) return;
    if (!audioCtxRef.current) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      audioCtxRef.current = new AC();
    }
    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }
    const src = audioCtxRef.current.createBufferSource();
    src.buffer = buf;
    src.connect(audioCtxRef.current.destination);
    src.start(0, Math.max(0, Math.min(buf.duration - 0.05, offset)));
    audioSrcRef.current = src;
  };

  useEffect(() => {
    if (isPlaying) {
      void playAudioFrom(timeRef.current);
    } else {
      stopAudio();
    }
    return () => stopAudio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, project.audio.masterMuted]);

  useEffect(() => {
    return () => {
      stopAudio();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    };
  }, []);

  const aspect = width / Math.max(1, height);
  const maxDim =
    quality === 'draft' ? 640 : quality === 'balanced' ? 1280 : 1920;
  const renderW =
    aspect >= 1
      ? Math.min(maxDim, width)
      : Math.min(Math.round(maxDim * 0.65), width);
  const renderH = Math.max(64, Math.round(renderW / aspect));

  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastNow) / 1000);
      lastNow = now;

      const proj = projectRef.current;
      const { totalDuration: dur } = computeSceneTimeline(proj.scenes);

      if (playingRef.current) {
        let next = timeRef.current + dt;
        if (next >= dur) {
          next = next % dur;
          void playAudioFrom(0);
        }
        timeRef.current = next;
      }

      const t = timeRef.current;
      if (timeLabelRef.current) {
        timeLabelRef.current.textContent = `${t.toFixed(2)}s / ${dur.toFixed(1)}s`;
      }
      if (scrubberRef.current) {
        scrubberRef.current.value = String(t);
      }

      const c = canvasRef.current;
      if (c) {
        const ctx = c.getContext('2d');
        if (ctx) {
          renderAiIntroFrame(ctx, renderW, renderH, proj, t, assetsRef.current);
        }
      }

      if (isFullscreen && fsCanvasRef.current) {
        const fctx = fsCanvasRef.current.getContext('2d');
        if (fctx) {
          renderAiIntroFrame(fctx, renderW, renderH, proj, t, assetsRef.current);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renderW, renderH, isFullscreen, timeRef]);

  const hasTransparent = project.scenes.some(
    (s) => s.background === 'transparent'
  );

  return (
    <div className="rounded-2xl bg-[#14191D] border border-white/10 overflow-hidden flex flex-col">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10 bg-[#0F1317]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSetPlaying(!isPlaying)}
            data-testid="ai-preview-play-btn"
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
            className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Replay</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="rounded-lg bg-white/5 border border-white/10 p-1.5 text-slate-200 hover:bg-white/10 cursor-pointer"
            title={project.audio.masterMuted ? 'Unmute' : 'Mute'}
          >
            {project.audio.masterMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-red-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[#53FC18]" />
            )}
          </button>

          <span
            ref={timeLabelRef}
            className="font-mono text-xs text-slate-300 ml-1"
          >
            0.00s / {totalDuration.toFixed(1)}s
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={quality}
            onChange={(e) => setQuality(e.target.value as PreviewQuality)}
            aria-label="Preview quality"
            className="rounded-lg bg-[#14191D] border border-white/15 px-2 py-1 text-[11px] font-semibold text-slate-200"
          >
            <option value="draft">Draft</option>
            <option value="balanced">Balanced (720p)</option>
            <option value="full">Full (1080p)</option>
          </select>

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

      {/* Viewport */}
      <div
        className={`relative flex items-center justify-center p-4 min-h-[300px] sm:min-h-[380px] ${
          hasTransparent ? 'checkerboard-backdrop' : 'bg-[#07090B]'
        }`}
      >
        <canvas
          ref={canvasRef}
          width={renderW}
          height={renderH}
          data-testid="ai-intro-live-canvas"
          className="block max-w-full max-h-[440px] w-auto h-auto rounded-lg border border-white/10 shadow-2xl"
        />
      </div>

      {/* Scrubber & Scene Jump Pills */}
      <div className="px-4 py-3 bg-[#0F1317] border-t border-white/10 space-y-2.5">
        <input
          ref={scrubberRef}
          type="range"
          min={0}
          max={totalDuration}
          step={0.05}
          defaultValue={0}
          onChange={(e) => onSeek(Number(e.target.value), false)}
          className="w-full studio-slider"
          aria-label="Scrub intro timeline"
        />

        <div className="flex flex-wrap gap-1.5">
          {slots.map((slot) => (
            <button
              key={slot.scene.id}
              type="button"
              onClick={() => onSeek(slot.startTime, true)}
              className="rounded-lg bg-[#14191D] border border-white/10 hover:border-[#53FC18]/60 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition cursor-pointer"
            >
              #{slot.index + 1} {slot.scene.title.replace(/^Scene \d+\s*–\s*/i, '')} (
              {slot.startTime.toFixed(1)}s–{slot.endTime.toFixed(1)}s)
            </button>
          ))}
        </div>
      </div>

      {/* Fullscreen Modal */}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col">
          <div className="flex items-center justify-between px-6 py-3 border-b border-white/10">
            <span className="text-sm font-bold text-white">
              {project.name} — Fullscreen Preview
            </span>
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span>Exit</span>
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center p-6">
            <canvas
              ref={fsCanvasRef}
              width={renderW}
              height={renderH}
              className="max-w-full max-h-full rounded-lg border border-white/10"
            />
          </div>
        </div>
      )}
    </div>
  );
};
