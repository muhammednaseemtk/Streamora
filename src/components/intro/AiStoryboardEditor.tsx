import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type {
  AiIntroScene,
  AiSceneAnimation,
  AiSceneAudioSfx,
  AiSceneBackground,
  AiSceneCamera,
  AiSceneSubject,
  AiSceneTransition,
} from '../../types/aiIntro';

interface AiStoryboardEditorProps {
  scenes: AiIntroScene[];
  onChangeScenes: (scenes: AiIntroScene[]) => void;
  onRegenerateScene: (index: number) => void;
  onPreviewScene: (startTime: number) => void;
}

export const AiStoryboardEditor: React.FC<AiStoryboardEditorProps> = ({
  scenes,
  onChangeScenes,
  onRegenerateScene,
  onPreviewScene,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(
    scenes[0]?.id || null
  );

  let cursor = 0;
  const startTimes = scenes.map((s) => {
    const st = cursor;
    cursor += Math.max(0.5, s.duration);
    return st;
  });

  const updateScene = (
    idx: number,
    updater: (s: AiIntroScene) => AiIntroScene
  ) => {
    onChangeScenes(scenes.map((s, i) => (i === idx ? updater(s) : s)));
  };

  const moveScene = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= scenes.length) return;
    const copy = [...scenes];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    onChangeScenes(copy);
  };

  const addScene = () => {
    const newScene: AiIntroScene = {
      id: `scene_${Date.now()}`,
      title: `Scene ${scenes.length + 1} – Custom Scene`,
      duration: 3,
      description: 'Custom gaming scene with neon glow and dynamic camera.',
      background: 'neon-arena',
      subject: 'channel-title',
      camera: 'slow-push',
      animation: 'zoom-reveal',
      effects: {
        lightning: false,
        electricParticles: true,
        smoke: false,
        fire: false,
        energyExplosion: false,
        glitch: false,
        neonGlow: true,
        digitalDistortion: false,
        lightStreaks: true,
        cinematicLens: true,
      },
      primaryText: 'STREAMORA',
      secondaryText: '',
      audioSfx: 'whoosh',
      transition: 'crossfade',
    };
    onChangeScenes([...scenes, newScene]);
    setExpandedId(newScene.id);
  };

  const deleteScene = (idx: number) => {
    if (scenes.length <= 1) return;
    onChangeScenes(scenes.filter((_, i) => i !== idx));
  };

  return (
    <div
      className="rounded-2xl bg-[#14191D] border border-white/10 p-4 sm:p-5 space-y-4"
      data-testid="ai-storyboard-editor"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-white">
            Generated Scene Storyboard ({scenes.length} Scenes •{' '}
            {cursor.toFixed(1)}s)
          </h3>
          <p className="text-xs text-slate-400">
            Edit descriptions, durations, effects, audio SFX, or regenerate any individual scene.
          </p>
        </div>

        <button
          type="button"
          onClick={addScene}
          data-testid="ai-add-scene-btn"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#53FC18]/15 border border-[#53FC18]/40 px-3 py-1.5 text-xs font-bold text-[#53FC18] hover:bg-[#53FC18]/25 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Scene</span>
        </button>
      </div>

      <div className="space-y-3">
        {scenes.map((scene, idx) => {
          const isOpen = expandedId === scene.id;
          const st = startTimes[idx];
          const en = st + scene.duration;

          return (
            <div
              key={scene.id}
              data-testid={`ai-scene-card-${idx}`}
              className="rounded-xl bg-[#0F1317] border border-white/10 overflow-hidden"
            >
              {/* Scene Header */}
              <div className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="h-7 w-7 rounded-lg bg-[#53FC18]/15 border border-[#53FC18]/40 text-[#53FC18] font-extrabold text-xs flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {scene.title}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {st.toFixed(1)}s–{en.toFixed(1)}s ({scene.duration}s) •{' '}
                      {scene.background} • {scene.subject} • {scene.audioSfx}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onPreviewScene(st)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#53FC18]/15 border border-[#53FC18]/30 px-2.5 py-1 text-[11px] font-bold text-[#53FC18] hover:bg-[#53FC18]/25 cursor-pointer"
                    title="Preview this scene"
                  >
                    <Play className="h-3 w-3" />
                    <span>Preview</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRegenerateScene(idx)}
                    data-testid={`ai-regen-scene-${idx}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-[#53FC18]/50 cursor-pointer"
                    title="Regenerate this scene"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Regenerate</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => moveScene(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-lg bg-white/5 text-slate-300 disabled:opacity-30 cursor-pointer"
                    title="Move Up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => moveScene(idx, 1)}
                    disabled={idx === scenes.length - 1}
                    className="p-1.5 rounded-lg bg-white/5 text-slate-300 disabled:opacity-30 cursor-pointer"
                    title="Move Down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteScene(idx)}
                    disabled={scenes.length <= 1}
                    className="p-1.5 rounded-lg bg-white/5 text-slate-300 hover:text-red-400 disabled:opacity-30 cursor-pointer"
                    title="Delete Scene"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : scene.id)}
                    data-testid={`ai-edit-scene-${idx}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                  >
                    <span>Edit</span>
                    {isOpen ? (
                      <ChevronUp className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>

              {/* Expanded Scene Editor */}
              {isOpen && (
                <div className="border-t border-white/10 p-3.5 space-y-3 bg-[#12171B]">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Scene Title
                      </label>
                      <input
                        type="text"
                        value={scene.title}
                        onChange={(e) =>
                          updateScene(idx, (s) => ({ ...s, title: e.target.value }))
                        }
                        className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Duration (s)
                      </label>
                      <input
                        type="number"
                        min={0.5}
                        max={20}
                        step={0.5}
                        value={scene.duration}
                        onChange={(e) =>
                          updateScene(idx, (s) => ({
                            ...s,
                            duration: Math.max(0.5, Number(e.target.value) || 1),
                          }))
                        }
                        className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Scene Description
                    </label>
                    <textarea
                      rows={2}
                      value={scene.description}
                      onChange={(e) =>
                        updateScene(idx, (s) => ({
                          ...s,
                          description: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        Background
                      </label>
                      <select
                        value={scene.background}
                        onChange={(e) =>
                          updateScene(idx, (s) => ({
                            ...s,
                            background: e.target.value as AiSceneBackground,
                          }))
                        }
                        className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2 py-1.5 text-[11px] text-white"
                      >
                        <option value="dark-void">Dark Void</option>
                        <option value="cyber-grid">Cyber Grid</option>
                        <option value="neon-arena">Neon Arena</option>
                        <option value="smoke-chamber">Smoke Chamber</option>
                        <option value="fire-ember">Fire Ember</option>
                        <option value="transparent">Transparent</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        Subject
                      </label>
                      <select
                        value={scene.subject}
                        onChange={(e) =>
                          updateScene(idx, (s) => ({
                            ...s,
                            subject: e.target.value as AiSceneSubject,
                          }))
                        }
                        className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2 py-1.5 text-[11px] text-white"
                      >
                        <option value="none">Atmosphere Only</option>
                        <option value="warrior-silhouette">Warrior Reveal</option>
                        <option value="cyber-emblem">Cyber Emblem</option>
                        <option value="channel-logo">Channel Logo</option>
                        <option value="channel-title">Channel Title</option>
                        <option value="ending-screen">Ending Screen</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        Camera
                      </label>
                      <select
                        value={scene.camera}
                        onChange={(e) =>
                          updateScene(idx, (s) => ({
                            ...s,
                            camera: e.target.value as AiSceneCamera,
                          }))
                        }
                        className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2 py-1.5 text-[11px] text-white"
                      >
                        <option value="static">Static</option>
                        <option value="slow-push">Slow Push</option>
                        <option value="pan-left">Pan Left</option>
                        <option value="pan-right">Pan Right</option>
                        <option value="cinematic-orbit">Cinematic Orbit</option>
                        <option value="shake-impact">Shake Impact</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        Animation
                      </label>
                      <select
                        value={scene.animation}
                        onChange={(e) =>
                          updateScene(idx, (s) => ({
                            ...s,
                            animation: e.target.value as AiSceneAnimation,
                          }))
                        }
                        className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2 py-1.5 text-[11px] text-white"
                      >
                        <option value="fade-in">Fade In</option>
                        <option value="zoom-reveal">Zoom Reveal</option>
                        <option value="metallic-3d">Metallic 3D</option>
                        <option value="glitch">Glitch</option>
                        <option value="rgb-split">RGB Split</option>
                        <option value="energy-burst">Energy Burst</option>
                        <option value="smoke-reveal">Smoke Reveal</option>
                        <option value="slide-up">Slide Up</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        Audio SFX
                      </label>
                      <select
                        value={scene.audioSfx}
                        onChange={(e) =>
                          updateScene(idx, (s) => ({
                            ...s,
                            audioSfx: e.target.value as AiSceneAudioSfx,
                          }))
                        }
                        className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2 py-1.5 text-[11px] text-white"
                      >
                        <option value="none">None</option>
                        <option value="bass-impact">Bass Impact</option>
                        <option value="electric-zap">Electric Zap</option>
                        <option value="whoosh">Whoosh</option>
                        <option value="explosion">Explosion</option>
                        <option value="neon-hum">Neon Hum</option>
                        <option value="energy-rise">Energy Rise</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        Transition
                      </label>
                      <select
                        value={scene.transition}
                        onChange={(e) =>
                          updateScene(idx, (s) => ({
                            ...s,
                            transition: e.target.value as AiSceneTransition,
                          }))
                        }
                        className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2 py-1.5 text-[11px] text-white"
                      >
                        <option value="crossfade">Crossfade</option>
                        <option value="flash">Energy Flash</option>
                        <option value="zoom-cut">Zoom Cut</option>
                        <option value="glitch-cut">Glitch Cut</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        Primary Text Overlay
                      </label>
                      <input
                        type="text"
                        value={scene.primaryText}
                        onChange={(e) =>
                          updateScene(idx, (s) => ({
                            ...s,
                            primaryText: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        Secondary Text Overlay
                      </label>
                      <input
                        type="text"
                        value={scene.secondaryText}
                        onChange={(e) =>
                          updateScene(idx, (s) => ({
                            ...s,
                            secondaryText: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
