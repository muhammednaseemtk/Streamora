import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  IntroProject,
  TimelineTrackConfig,
  TimelineTrackId,
} from '../../types/intro';

interface IntroTimelineEditorProps {
  project: IntroProject;
  timeRef: React.MutableRefObject<number>;
  isPlaying: boolean;
  onSetPlaying: (playing: boolean) => void;
  onReplay: () => void;
  onSeek: (timeSeconds: number) => void;
  onUpdateTrack: (
    trackId: TimelineTrackId,
    updater: (track: TimelineTrackConfig) => TimelineTrackConfig
  ) => void;
}

export const IntroTimelineEditor: React.FC<IntroTimelineEditorProps> = ({
  project,
  timeRef,
  isPlaying,
  onSetPlaying,
  onReplay,
  onSeek,
  onUpdateTrack,
}) => {
  const [timelineZoom, setTimelineZoom] = useState(1);
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const timeBadgeRef = useRef<HTMLSpanElement | null>(null);
  const tracksContainerRef = useRef<HTMLDivElement | null>(null);

  const dragStateRef = useRef<{
    trackId: TimelineTrackId;
    mode: 'move' | 'resize-left' | 'resize-right';
    startX: number;
    origStart: number;
    origDuration: number;
    containerWidth: number;
  } | null>(null);

  const duration = Math.max(1, project.duration);

  // Sync playhead needle smoothly without re-rendering React tree every frame
  useEffect(() => {
    let rafId = 0;
    const updateNeedle = () => {
      const t = Math.max(0, Math.min(duration, timeRef.current));
      const pct = (t / duration) * 100;
      if (playheadRef.current) {
        playheadRef.current.style.left = `${pct}%`;
      }
      if (timeBadgeRef.current) {
        timeBadgeRef.current.textContent = `${t.toFixed(2)}s`;
      }
      rafId = requestAnimationFrame(updateNeedle);
    };
    rafId = requestAnimationFrame(updateNeedle);
    return () => cancelAnimationFrame(rafId);
  }, [duration, timeRef]);

  // Global mouse move / up for clip dragging & resizing
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      const dt = (dx / Math.max(100, drag.containerWidth)) * duration;

      onUpdateTrack(drag.trackId, (track) => {
        if (track.locked) return track;
        if (drag.mode === 'move') {
          const nextStart = Math.max(
            0,
            Math.min(duration - track.duration, drag.origStart + dt)
          );
          return { ...track, startTime: +nextStart.toFixed(2) };
        }
        if (drag.mode === 'resize-right') {
          const maxDur = duration - track.startTime;
          const nextDur = Math.max(0.25, Math.min(maxDur, drag.origDuration + dt));
          return { ...track, duration: +nextDur.toFixed(2) };
        }
        // resize-left
        const maxShift = drag.origDuration - 0.25;
        const clampedDt = Math.max(-drag.origStart, Math.min(maxShift, dt));
        return {
          ...track,
          startTime: +(drag.origStart + clampedDt).toFixed(2),
          duration: +(drag.origDuration - clampedDt).toFixed(2),
        };
      });
    };

    const handleMouseUp = () => {
      dragStateRef.current = null;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [duration, onUpdateTrack]);

  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(+(ratio * duration).toFixed(2));
  };

  const tickStep = duration <= 6 ? 0.5 : duration <= 15 ? 1 : 2;
  const ticks: number[] = [];
  for (let s = 0; s <= duration + 0.001; s += tickStep) {
    ticks.push(+s.toFixed(1));
  }

  return (
    <div
      className="rounded-2xl bg-[#14191D] border border-white/10 overflow-hidden"
      data-testid="intro-timeline-editor"
    >
      {/* Timeline Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10 bg-[#0F1317]">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-white">
            Timeline Editor
          </span>
          <span
            ref={timeBadgeRef}
            className="rounded-md bg-[#53FC18]/15 border border-[#53FC18]/30 px-2 py-0.5 font-mono text-[11px] font-bold text-[#53FC18]"
          >
            0.00s
          </span>
          <span className="text-[11px] text-slate-400">
            / {duration.toFixed(1)}s
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSetPlaying(!isPlaying)}
            className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/10 cursor-pointer"
          >
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={onReplay}
            className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Replay</span>
          </button>

          <div className="flex items-center rounded-lg bg-[#14191D] border border-white/10 ml-1">
            <button
              type="button"
              onClick={() => setTimelineZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))}
              className="p-1 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Zoom out timeline"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 text-[11px] font-mono text-slate-300">
              {timelineZoom}x
            </span>
            <button
              type="button"
              onClick={() => setTimelineZoom((z) => Math.min(3, +(z + 0.5).toFixed(1)))}
              className="p-1 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Zoom in timeline"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Tracks Grid */}
      <div className="flex overflow-x-auto">
        {/* Left Track Labels */}
        <div className="w-44 sm:w-52 shrink-0 border-r border-white/10 bg-[#0D1013]">
          <div className="h-7 border-b border-white/10 px-3 flex items-center text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Tracks ({project.timeline.length})
          </div>
          {project.timeline.map((track) => {
            const isAudio = track.id === 'music' || track.id === 'sfx';
            return (
              <div
                key={track.id}
                className="h-9 border-b border-white/5 px-2.5 flex items-center justify-between gap-1 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: track.color }}
                  />
                  <span
                    className={`truncate text-[11px] font-semibold ${
                      track.visible ? 'text-slate-200' : 'text-slate-500 line-through'
                    }`}
                  >
                    {track.label}
                  </span>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  {isAudio && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTrack(track.id, (t) => ({ ...t, muted: !t.muted }))
                      }
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                      title={track.muted ? 'Unmute track' : 'Mute track'}
                    >
                      {track.muted ? (
                        <VolumeX className="h-3 w-3 text-red-400" />
                      ) : (
                        <Volume2 className="h-3 w-3 text-[#53FC18]" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTrack(track.id, (t) => ({ ...t, visible: !t.visible }))
                    }
                    data-testid={`timeline-vis-${track.id}`}
                    className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                    title={track.visible ? 'Hide layer' : 'Show layer'}
                  >
                    {track.visible ? (
                      <Eye className="h-3 w-3" />
                    ) : (
                      <EyeOff className="h-3 w-3 text-slate-600" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTrack(track.id, (t) => ({ ...t, locked: !t.locked }))
                    }
                    data-testid={`timeline-lock-${track.id}`}
                    className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                    title={track.locked ? 'Unlock layer' : 'Lock layer'}
                  >
                    {track.locked ? (
                      <Lock className="h-3 w-3 text-amber-400" />
                    ) : (
                      <Unlock className="h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Scrollable Clip Lanes */}
        <div className="flex-1 min-w-[460px] overflow-x-auto bg-[#0A0D10]">
          <div
            ref={tracksContainerRef}
            style={{ width: `${timelineZoom * 100}%` }}
            className="relative min-w-full"
          >
            {/* Time Ruler (click to scrub) */}
            <div
              onClick={handleRulerClick}
              data-testid="timeline-ruler"
              className="h-7 border-b border-white/10 relative cursor-pointer select-none bg-[#0F1317]"
              title="Click anywhere to scrub playhead"
            >
              {ticks.map((sec) => (
                <div
                  key={sec}
                  style={{ left: `${(sec / duration) * 100}%` }}
                  className="absolute top-0 bottom-0 border-l border-white/10 pl-1 text-[10px] font-mono text-slate-400 flex items-center"
                >
                  {sec}s
                </div>
              ))}
            </div>

            {/* Track Clips */}
            {project.timeline.map((track) => {
              const leftPct = (track.startTime / duration) * 100;
              const widthPct = Math.max(
                3,
                (Math.min(duration - track.startTime, track.duration) / duration) * 100
              );

              return (
                <div
                  key={track.id}
                  className="h-9 border-b border-white/5 relative flex items-center"
                >
                  <div
                    data-testid={`timeline-clip-${track.id}`}
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      backgroundColor: `${track.color}28`,
                      borderColor: track.locked ? '#F59E0B' : track.color,
                    }}
                    onMouseDown={(e) => {
                      if (track.locked) return;
                      const parentW =
                        tracksContainerRef.current?.getBoundingClientRect().width ||
                        500;
                      dragStateRef.current = {
                        trackId: track.id,
                        mode: 'move',
                        startX: e.clientX,
                        origStart: track.startTime,
                        origDuration: track.duration,
                        containerWidth: parentW,
                      };
                    }}
                    className={`absolute top-1 bottom-1 rounded-md border flex items-center justify-between px-2 select-none ${
                      track.locked
                        ? 'cursor-not-allowed opacity-70'
                        : 'cursor-grab active:cursor-grabbing'
                    } ${!track.visible ? 'opacity-35' : ''}`}
                  >
                    {/* Left resize handle */}
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        if (track.locked) return;
                        const parentW =
                          tracksContainerRef.current?.getBoundingClientRect().width ||
                          500;
                        dragStateRef.current = {
                          trackId: track.id,
                          mode: 'resize-left',
                          startX: e.clientX,
                          origStart: track.startTime,
                          origDuration: track.duration,
                          containerWidth: parentW,
                        };
                      }}
                      className="w-1.5 h-full -ml-2 cursor-ew-resize hover:bg-white/40 rounded-l"
                    />

                    <span className="text-[10px] font-bold text-white truncate pointer-events-none">
                      {track.label} ({track.startTime.toFixed(1)}s–
                      {(track.startTime + track.duration).toFixed(1)}s)
                    </span>

                    {/* Right resize handle */}
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        if (track.locked) return;
                        const parentW =
                          tracksContainerRef.current?.getBoundingClientRect().width ||
                          500;
                        dragStateRef.current = {
                          trackId: track.id,
                          mode: 'resize-right',
                          startX: e.clientX,
                          origStart: track.startTime,
                          origDuration: track.duration,
                          containerWidth: parentW,
                        };
                      }}
                      className="w-1.5 h-full -mr-2 cursor-ew-resize hover:bg-white/40 rounded-r"
                    />
                  </div>
                </div>
              );
            })}

            {/* Playhead Needle */}
            <div
              ref={playheadRef}
              style={{ left: '0%' }}
              className="absolute top-0 bottom-0 w-0.5 bg-[#53FC18] shadow-[0_0_8px_#53FC18] pointer-events-none z-20"
            >
              <div className="w-2.5 h-2.5 -ml-[4px] bg-[#53FC18] rotate-45 -mt-1" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
