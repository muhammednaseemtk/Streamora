import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkPlus,
  CheckCircle2,
  Copy,
  Download,
  Eraser,
  FolderOpen,
  History,
  Loader2,
  Music,
  Palette,
  Sparkles,
  Trash2,
  Upload,
  User,
  Wand2,
  XCircle,
} from 'lucide-react';
import {
  AI_COLOR_THEMES,
  AI_VISUAL_STYLES,
  EXAMPLE_INTRO_PROMPTS,
  createDefaultAiIntroProject,
  generateScenesFromPrompt,
  regenerateSingleScene,
  scaleSceneDurations,
} from '../../engine/intro/aiPromptParser';
import { runAiIntroExport } from '../../engine/intro/aiSceneExportEngine';
import { computeSceneTimeline } from '../../engine/intro/aiSceneRenderer';
import type {
  IntroExportProgress,
  IntroExportResult,
} from '../../engine/intro/introExportEngine';
import type {
  AiColorThemeId,
  AiExportHistoryItem,
  AiGenerationMode,
  AiIntroProject,
  AiProviderConfig,
  AiVisualStyleId,
  SavedPromptEntry,
} from '../../types/aiIntro';
import type {
  IntroExportConfig,
  IntroExportFormat,
  IntroExportQuality,
  IntroResolutionPreset,
} from '../../types/intro';
import {
  deleteAiProjectFromDb,
  deletePromptEntryFromDb,
  listAiExportHistory,
  listPromptEntries,
  listSavedAiProjects,
  saveAiExportToDb,
  saveAiProjectToDb,
  savePromptEntryToDb,
} from '../../utils/aiProjectDb';
import { formatBytes, processProfileImageFile } from '../../utils/imageUtils';
import { saveMediaBlob } from '../../utils/introMediaDb';
import { AiScenePreview } from './AiScenePreview';
import { AiStoryboardEditor } from './AiStoryboardEditor';

const PROMPT_PLACEHOLDER = `Describe your gaming intro...

Example: Create a cinematic 3D gaming intro for my channel DARKKINGGAMING. Start with a black screen, blue lightning, electric particles and cinematic smoke. Reveal a mysterious gaming warrior, then display my channel name with metallic 3D typography and glowing blue effects. End with STREAM STARTING SOON.`;

interface AiIntroGeneratorViewProps {
  showToast: (msg: string) => void;
}

export const AiIntroGeneratorView: React.FC<AiIntroGeneratorViewProps> = ({
  showToast,
}) => {
  const [project, setProject] = useState<AiIntroProject>(() =>
    createDefaultAiIntroProject()
  );
  const [savedProjects, setSavedProjects] = useState<AiIntroProject[]>([]);
  const [promptHistory, setPromptHistory] = useState<SavedPromptEntry[]>([]);
  const [exportHistory, setExportHistory] = useState<AiExportHistoryItem[]>([]);

  const [showExamples, setShowExamples] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showProjects, setShowProjects] = useState(false);
  const [settingsTab, setSettingsTab] = useState<
    'channel' | 'style' | 'audio' | 'provider'
  >('channel');

  const [providerConfig, setProviderConfig] = useState<AiProviderConfig>({
    providerName: 'External AI Video API',
    endpointUrl: '',
    apiKey: '',
  });

  const [isPlaying, setIsPlaying] = useState(true);
  const timeRef = useRef<number>(0);

  const [exportConfig, setExportConfig] = useState<IntroExportConfig>({
    format: 'mp4',
    resolution: '1920x1080',
    width: 1920,
    height: 1080,
    fps: 30,
    duration: 15,
    quality: 'high',
    bitrateKbps: 8000,
    includeAudio: true,
  });

  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<IntroExportProgress | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastExport, setLastExport] = useState<{
    result: IntroExportResult;
    url: string;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Load IndexedDB projects, prompt history, and export history on mount
  useEffect(() => {
    void listSavedAiProjects().then(setSavedProjects);
    void listPromptEntries().then(setPromptHistory);
    void listAiExportHistory().then(setExportHistory);
  }, []);

  const updateProject = (updater: (p: AiIntroProject) => AiIntroProject) => {
    setProject((prev) => ({
      ...updater(prev),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleGenerateFromPrompt = async () => {
    if (!project.prompt.trim()) {
      showToast('Please enter a gaming intro prompt first.');
      return;
    }

    const { scenes, resolvedBranding, resolvedStyle } =
      generateScenesFromPrompt(
        project.prompt,
        project.totalDuration,
        project.branding,
        project.style,
        false
      );

    updateProject((p) => ({
      ...p,
      branding: resolvedBranding,
      style: resolvedStyle,
      scenes,
    }));

    const entry: SavedPromptEntry = {
      id: `prompt_${Date.now()}`,
      prompt: project.prompt.trim(),
      createdAt: new Date().toISOString(),
      isStarred: false,
    };
    await savePromptEntryToDb(entry);
    setPromptHistory(await listPromptEntries());

    timeRef.current = 0;
    setIsPlaying(true);
    showToast(`Generated ${scenes.length} scenes from your prompt!`);
  };

  const handleSavePrompt = async () => {
    if (!project.prompt.trim()) return;
    const entry: SavedPromptEntry = {
      id: `saved_prompt_${Date.now()}`,
      prompt: project.prompt.trim(),
      createdAt: new Date().toISOString(),
      isStarred: true,
    };
    await savePromptEntryToDb(entry);
    setPromptHistory(await listPromptEntries());
    showToast('Prompt saved locally');
  };

  const handleSaveProject = async () => {
    const toSave: AiIntroProject = {
      ...project,
      updatedAt: new Date().toISOString(),
    };
    await saveAiProjectToDb(toSave);
    setSavedProjects(await listSavedAiProjects());
    showToast(`Saved "${toSave.name}" to IndexedDB`);
  };

  const handleDuplicateProject = async (proj: AiIntroProject) => {
    const copy: AiIntroProject = {
      ...proj,
      id: `ai_intro_${Date.now()}`,
      name: `${proj.name} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    await saveAiProjectToDb(copy);
    setSavedProjects(await listSavedAiProjects());
    showToast(`Duplicated "${proj.name}"`);
  };

  const handleDeleteProject = async (id: string) => {
    await deleteAiProjectFromDb(id);
    setSavedProjects(await listSavedAiProjects());
    showToast('Project deleted');
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const mediaId = `ai_logo_${Date.now()}`;
    await saveMediaBlob(mediaId, file, file.name);
    const { dataUrl } = await processProfileImageFile(file, 1024);
    updateProject((p) => ({
      ...p,
      branding: {
        ...p.branding,
        logoDataUrl: dataUrl,
        logoMediaId: mediaId,
        logoFileName: file.name,
      },
    }));
  };

  const handleUploadProfile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const mediaId = `ai_prof_${Date.now()}`;
    await saveMediaBlob(mediaId, file, file.name);
    const { dataUrl } = await processProfileImageFile(file, 640);
    updateProject((p) => ({
      ...p,
      branding: {
        ...p.branding,
        profileDataUrl: dataUrl,
        profileMediaId: mediaId,
        profileFileName: file.name,
      },
    }));
  };

  const handleUploadMusic = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const mediaId = `ai_music_${Date.now()}`;
    await saveMediaBlob(mediaId, file, file.name);
    updateProject((p) => ({
      ...p,
      audio: {
        ...p.audio,
        musicMediaId: mediaId,
        musicFileName: file.name,
      },
    }));
    showToast(`Loaded music: ${file.name}`);
  };

  const handleStartExport = async () => {
    setExportError(null);
    setIsExporting(true);
    setProgress({
      phase: 'preparing',
      percent: 1,
      message: 'Starting AI scene video render...',
    });

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const { totalDuration } = computeSceneTimeline(project.scenes);
      const cfg: IntroExportConfig = {
        ...exportConfig,
        duration: totalDuration,
      };
      const result = await runAiIntroExport(
        project,
        cfg,
        (p) => setProgress(p),
        ctrl.signal
      );
      const url = URL.createObjectURL(result.blob);
      setLastExport({ result, url });

      const histItem: AiExportHistoryItem = {
        id: `ai_exp_${Date.now()}`,
        projectId: project.id,
        projectName: project.name,
        format: cfg.format,
        width: result.width,
        height: result.height,
        fps: result.fps,
        duration: result.duration,
        fileSizeBytes: result.blob.size,
        alphaVerified: result.alphaVerified,
        hasAudio: result.hasAudio,
        engineUsed: result.engineUsed,
        filename: result.filename,
        createdAt: new Date().toISOString(),
        downloadUrl: url,
      };
      await saveAiExportToDb(histItem);
      setExportHistory(await listAiExportHistory());
      showToast(`Exported ${result.filename}`);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setExportError('Rendering cancelled.');
      } else {
        setExportError(
          err instanceof Error ? err.message : 'Video rendering failed.'
        );
      }
    } finally {
      setIsExporting(false);
      abortRef.current = null;
    }
  };

  const triggerDownload = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="space-y-5" data-testid="ai-intro-generator-view">
      {/* 1. AI INTRO GENERATOR PROMPT CARD */}
      <div className="rounded-2xl bg-[#14191D] border border-white/10 p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#53FC18]/15 border border-[#53FC18]/40 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#53FC18]">
                <Wand2 className="h-3 w-3" />
                AI INTRO GENERATOR
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white mt-1.5">
              AI INTRO GENERATOR
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Describe your dream gaming intro. Streamora transforms your creative idea into a cinematic gaming video.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowProjects((v) => !v)}
              data-testid="ai-toggle-projects-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs font-bold text-white hover:border-[#53FC18]/50 cursor-pointer"
            >
              <FolderOpen className="h-3.5 w-3.5 text-[#53FC18]" />
              <span>Projects ({savedProjects.length})</span>
            </button>

            <button
              type="button"
              onClick={handleSaveProject}
              data-testid="ai-save-project-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs font-bold text-white hover:border-[#53FC18]/50 cursor-pointer"
            >
              <BookmarkPlus className="h-3.5 w-3.5 text-[#53FC18]" />
              <span>Save Project</span>
            </button>
          </div>
        </div>

        {/* Saved Projects Drawer */}
        {showProjects && (
          <div className="rounded-xl bg-[#0F1317] border border-white/10 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">
                Saved AI Intro Projects (IndexedDB)
              </span>
              <input
                type="text"
                value={project.name}
                onChange={(e) =>
                  updateProject((p) => ({ ...p, name: e.target.value }))
                }
                className="rounded-lg bg-[#14191D] border border-white/15 px-2.5 py-1 text-xs text-white"
                placeholder="Project name"
              />
            </div>

            {savedProjects.length === 0 ? (
              <p className="text-xs text-slate-400">
                No saved projects yet. Click &ldquo;Save Project&rdquo; to store this intro locally.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {savedProjects.map((sp) => (
                  <div
                    key={sp.id}
                    data-testid={`ai-saved-project-${sp.id}`}
                    className="rounded-lg bg-[#14191D] border border-white/10 p-2.5 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-white truncate">
                        {sp.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {sp.scenes.length} scenes • {sp.totalDuration}s
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setProject(sp);
                          setShowProjects(false);
                          timeRef.current = 0;
                          showToast(`Loaded "${sp.name}"`);
                        }}
                        className="rounded bg-[#53FC18]/15 border border-[#53FC18]/40 px-2 py-1 text-[11px] font-bold text-[#53FC18] cursor-pointer"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateProject(sp)}
                        className="p-1 rounded bg-white/5 text-slate-300 hover:text-white cursor-pointer"
                        title="Duplicate"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProject(sp.id)}
                        className="p-1 rounded bg-white/5 text-slate-300 hover:text-red-400 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Prompt Textarea */}
        <div className="space-y-2">
          <textarea
            rows={4}
            value={project.prompt}
            onChange={(e) =>
              updateProject((p) => ({ ...p, prompt: e.target.value }))
            }
            placeholder={PROMPT_PLACEHOLDER}
            data-testid="ai-prompt-textarea"
            className="w-full rounded-xl bg-[#090B0D] border border-white/15 p-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#53FC18] leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleGenerateFromPrompt}
                data-testid="ai-generate-intro-btn"
                className="inline-flex items-center gap-2 rounded-xl bg-[#53FC18] px-4 py-2 text-xs font-extrabold text-[#090B0D] shadow-[0_0_20px_rgba(83,252,24,0.28)] hover:bg-[#66ff30] cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                <span>Generate Intro</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  updateProject((p) => ({ ...p, prompt: '' }))
                }
                data-testid="ai-clear-prompt-btn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Clear Prompt</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowExamples((v) => !v);
                  setShowHistory(false);
                }}
                data-testid="ai-example-prompts-btn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-[#53FC18]/50 cursor-pointer"
              >
                <Wand2 className="h-3.5 w-3.5 text-[#53FC18]" />
                <span>Example Prompts</span>
              </button>

              <button
                type="button"
                onClick={handleSavePrompt}
                data-testid="ai-save-prompt-btn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-[#53FC18]/50 cursor-pointer"
              >
                <Bookmark className="h-3.5 w-3.5 text-[#53FC18]" />
                <span>Save Prompt</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowHistory((v) => !v);
                  setShowExamples(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-white/30 cursor-pointer"
              >
                <History className="h-3.5 w-3.5" />
                <span>History ({promptHistory.length})</span>
              </button>
            </div>

            <span className="text-[11px] font-mono text-slate-400">
              {project.prompt.length} characters
            </span>
          </div>
        </div>

        {/* Example Prompts Picker */}
        {showExamples && (
          <div className="rounded-xl bg-[#0F1317] border border-white/10 p-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {EXAMPLE_INTRO_PROMPTS.map((ex) => (
              <button
                key={ex.title}
                type="button"
                onClick={() => {
                  updateProject((p) => ({ ...p, prompt: ex.prompt }));
                  setShowExamples(false);
                }}
                className="text-left rounded-lg bg-[#14191D] border border-white/10 p-2.5 hover:border-[#53FC18]/60 cursor-pointer"
              >
                <div className="text-xs font-bold text-[#53FC18]">
                  {ex.title}
                </div>
                <div className="text-[11px] text-slate-300 mt-1 line-clamp-2">
                  {ex.prompt}
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Prompt History */}
        {showHistory && (
          <div className="rounded-xl bg-[#0F1317] border border-white/10 p-3 space-y-2 max-h-48 overflow-y-auto">
            {promptHistory.length === 0 ? (
              <p className="text-xs text-slate-400">No prompt history yet.</p>
            ) : (
              promptHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[#14191D] border border-white/10 p-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      updateProject((p) => ({ ...p, prompt: item.prompt }));
                      setShowHistory(false);
                    }}
                    className="text-left text-xs text-slate-200 hover:text-[#53FC18] truncate flex-1 cursor-pointer"
                  >
                    {item.isStarred ? '★ ' : ''}
                    {item.prompt}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deletePromptEntryFromDb(item.id);
                      setPromptHistory(await listPromptEntries());
                    }}
                    className="p-1 text-slate-400 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* 2. PREVIEW + CHANNEL / VISUAL STYLE / AUDIO / MODE SETTINGS */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7">
          <AiScenePreview
            project={project}
            width={exportConfig.width}
            height={exportConfig.height}
            timeRef={timeRef}
            isPlaying={isPlaying}
            onSetPlaying={setIsPlaying}
            onReplay={() => {
              timeRef.current = 0;
              setIsPlaying(true);
            }}
            onSeek={(t, play) => {
              timeRef.current = t;
              if (typeof play === 'boolean') setIsPlaying(play);
            }}
            onToggleMute={() =>
              updateProject((p) => ({
                ...p,
                audio: { ...p.audio, masterMuted: !p.audio.masterMuted },
              }))
            }
          />
        </div>

        {/* Right Customization Tabs */}
        <div className="xl:col-span-5 rounded-2xl bg-[#14191D] border border-white/10 overflow-hidden">
          <div className="flex overflow-x-auto border-b border-white/10 bg-[#0F1317] px-2 pt-2 gap-1">
            {(
              [
                ['channel', 'Channel Info', User],
                ['style', 'Visual Style', Palette],
                ['audio', 'Audio & SFX', Music],
                ['provider', 'Engine Mode', Sparkles],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSettingsTab(id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-t-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                  settingsTab === id
                    ? 'bg-[#14191D] text-[#53FC18] border-t border-x border-white/10'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="p-4 space-y-4 max-h-[540px] overflow-y-auto">
            {settingsTab === 'channel' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex items-center gap-2.5 rounded-xl bg-[#0F1317] border border-dashed border-white/20 p-2.5 cursor-pointer hover:border-[#53FC18]/60">
                    <Upload className="h-4 w-4 text-[#53FC18] shrink-0" />
                    <span className="text-xs text-slate-200 truncate">
                      {project.branding.logoFileName || 'Upload Channel Logo'}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleUploadLogo}
                      data-testid="ai-logo-upload"
                      className="hidden"
                    />
                  </label>

                  <label className="flex items-center gap-2.5 rounded-xl bg-[#0F1317] border border-dashed border-white/20 p-2.5 cursor-pointer hover:border-[#53FC18]/60">
                    <User className="h-4 w-4 text-slate-400 shrink-0" />
                    <span className="text-xs text-slate-200 truncate">
                      {project.branding.profileFileName || 'Profile Picture'}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleUploadProfile}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Channel Name
                    </label>
                    <input
                      type="text"
                      value={project.branding.channelName}
                      onChange={(e) =>
                        updateProject((p) => ({
                          ...p,
                          branding: {
                            ...p.branding,
                            channelName: e.target.value,
                          },
                        }))
                      }
                      className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Username
                    </label>
                    <input
                      type="text"
                      value={project.branding.username}
                      onChange={(e) =>
                        updateProject((p) => ({
                          ...p,
                          branding: { ...p.branding, username: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Custom Title
                    </label>
                    <input
                      type="text"
                      value={project.branding.customTitle}
                      onChange={(e) =>
                        updateProject((p) => ({
                          ...p,
                          branding: {
                            ...p.branding,
                            customTitle: e.target.value,
                          },
                        }))
                      }
                      className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Subtitle
                    </label>
                    <input
                      type="text"
                      value={project.branding.subtitle}
                      onChange={(e) =>
                        updateProject((p) => ({
                          ...p,
                          branding: { ...p.branding, subtitle: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Ending Text
                  </label>
                  <input
                    type="text"
                    value={project.branding.endingText}
                    onChange={(e) =>
                      updateProject((p) => ({
                        ...p,
                        branding: { ...p.branding, endingText: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
              </div>
            )}

            {settingsTab === 'style' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1.5">
                    Color Theme
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {AI_COLOR_THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          updateProject((p) => ({
                            ...p,
                            style: {
                              ...p.style,
                              colorTheme: t.id as AiColorThemeId,
                              primaryColor:
                                t.id === 'custom'
                                  ? p.style.primaryColor
                                  : t.primary,
                              secondaryColor:
                                t.id === 'custom'
                                  ? p.style.secondaryColor
                                  : t.secondary,
                            },
                          }))
                        }
                        className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold border cursor-pointer ${
                          project.style.colorTheme === t.id
                            ? 'bg-[#53FC18]/15 border-[#53FC18] text-white'
                            : 'bg-[#0F1317] border-white/10 text-slate-300'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full shrink-0"
                          style={{ backgroundColor: t.primary }}
                        />
                        <span className="truncate">{t.name}</span>
                      </button>
                    ))}
                  </div>
                  {project.style.colorTheme === 'custom' && (
                    <div className="flex items-center gap-3 mt-2">
                      <label className="text-xs text-slate-300 flex items-center gap-1.5">
                        Primary
                        <input
                          type="color"
                          value={project.style.primaryColor}
                          onChange={(e) =>
                            updateProject((p) => ({
                              ...p,
                              style: {
                                ...p.style,
                                primaryColor: e.target.value,
                              },
                            }))
                          }
                          className="h-7 w-9 bg-transparent border border-white/20 rounded"
                        />
                      </label>
                      <label className="text-xs text-slate-300 flex items-center gap-1.5">
                        Secondary
                        <input
                          type="color"
                          value={project.style.secondaryColor}
                          onChange={(e) =>
                            updateProject((p) => ({
                              ...p,
                              style: {
                                ...p.style,
                                secondaryColor: e.target.value,
                              },
                            }))
                          }
                          className="h-7 w-9 bg-transparent border border-white/20 rounded"
                        />
                      </label>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1.5">
                    Visual Style
                  </label>
                  <select
                    value={project.style.visualStyle}
                    onChange={(e) =>
                      updateProject((p) => ({
                        ...p,
                        style: {
                          ...p.style,
                          visualStyle: e.target.value as AiVisualStyleId,
                        },
                      }))
                    }
                    className="w-full rounded-lg bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white"
                  >
                    {AI_VISUAL_STYLES.map((vs) => (
                      <option key={vs.id} value={vs.id}>
                        {vs.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1.5">
                    Scene Effects
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    {(
                      [
                        ['lightning', 'Lightning'],
                        ['electricParticles', 'Electric Particles'],
                        ['smoke', 'Smoke'],
                        ['fire', 'Fire'],
                        ['energyExplosion', 'Energy Explosion'],
                        ['glitch', 'Glitch'],
                        ['neonGlow', 'Neon Glow'],
                        ['digitalDistortion', 'Digital Distortion'],
                        ['lightStreaks', 'Light Streaks'],
                        ['cinematicLens', 'Cinematic Lens'],
                      ] as const
                    ).map(([k, label]) => (
                      <label
                        key={k}
                        className="flex items-center gap-2 rounded-lg bg-[#0F1317] border border-white/10 px-2.5 py-1.5 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={project.style.effects[k]}
                          onChange={(e) =>
                            updateProject((p) => ({
                              ...p,
                              style: {
                                ...p.style,
                                effects: {
                                  ...p.style.effects,
                                  [k]: e.target.checked,
                                },
                              },
                            }))
                          }
                          className="accent-[#53FC18]"
                        />
                        <span className="text-[11px] text-slate-200">
                          {label}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {settingsTab === 'audio' && (
              <div className="space-y-3">
                <label className="flex items-center gap-2.5 rounded-xl bg-[#0F1317] border border-dashed border-white/20 p-3 cursor-pointer hover:border-[#53FC18]/60">
                  <Music className="h-4 w-4 text-[#53FC18]" />
                  <span className="text-xs text-slate-200 truncate">
                    {project.audio.musicFileName ||
                      'Upload Background Music (MP3 / WAV)'}
                  </span>
                  <input
                    type="file"
                    accept="audio/mpeg,audio/wav,audio/mp3,audio/*"
                    onChange={handleUploadMusic}
                    data-testid="ai-music-upload"
                    className="hidden"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span>Music Volume</span>
                      <span>{Math.round(project.audio.musicVolume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={project.audio.musicVolume}
                      onChange={(e) =>
                        updateProject((p) => ({
                          ...p,
                          audio: {
                            ...p.audio,
                            musicVolume: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full studio-slider"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span>SFX Volume</span>
                      <span>{Math.round(project.audio.sfxVolume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={project.audio.sfxVolume}
                      onChange={(e) =>
                        updateProject((p) => ({
                          ...p,
                          audio: {
                            ...p.audio,
                            sfxVolume: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full studio-slider"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span>Fade In</span>
                      <span>{project.audio.fadeIn}s</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={3}
                      step={0.1}
                      value={project.audio.fadeIn}
                      onChange={(e) =>
                        updateProject((p) => ({
                          ...p,
                          audio: { ...p.audio, fadeIn: Number(e.target.value) },
                        }))
                      }
                      className="w-full studio-slider"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span>Fade Out</span>
                      <span>{project.audio.fadeOut}s</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={3}
                      step={0.1}
                      value={project.audio.fadeOut}
                      onChange={(e) =>
                        updateProject((p) => ({
                          ...p,
                          audio: {
                            ...p.audio,
                            fadeOut: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full studio-slider"
                    />
                  </div>
                </div>
              </div>
            )}

            {settingsTab === 'provider' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateProject((p) => ({
                        ...p,
                        generationMode: 'template-engine' as AiGenerationMode,
                      }))
                    }
                    className={`text-left rounded-xl p-3 border cursor-pointer ${
                      project.generationMode === 'template-engine'
                        ? 'bg-[#18211A] border-[#53FC18]'
                        : 'bg-[#0F1317] border-white/10'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-[#53FC18]">
                      MODE A – Template-Based Engine (Free, Local)
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1">
                      Converts prompts into editable multi-scene animations rendered locally with WebCodecs & FFmpeg.wasm. No paid API required.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updateProject((p) => ({
                        ...p,
                        generationMode:
                          'external-ai-provider' as AiGenerationMode,
                      }))
                    }
                    className={`text-left rounded-xl p-3 border cursor-pointer ${
                      project.generationMode === 'external-ai-provider'
                        ? 'bg-[#18211A] border-[#53FC18]'
                        : 'bg-[#0F1317] border-white/10'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-amber-300">
                      MODE B – External AI Video Provider (Optional API)
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1">
                      Connect your own external AI video generation API endpoint. Requires external API key & provider credits.
                    </p>
                  </button>
                </div>

                {project.generationMode === 'external-ai-provider' && (
                  <div className="rounded-xl bg-[#0F1317] border border-amber-500/30 p-3 space-y-2">
                    <div className="flex items-start gap-2 text-[11px] text-amber-300">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        External AI video generation requires your own provider API endpoint and paid credits. Mode A remains 100% free.
                      </span>
                    </div>
                    <input
                      type="text"
                      value={providerConfig.endpointUrl}
                      onChange={(e) =>
                        setProviderConfig((c) => ({
                          ...c,
                          endpointUrl: e.target.value,
                        }))
                      }
                      placeholder="https://api.your-video-provider.com/v1/generate"
                      className="w-full rounded-lg bg-[#14191D] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      type="password"
                      value={providerConfig.apiKey}
                      onChange={(e) =>
                        setProviderConfig((c) => ({
                          ...c,
                          apiKey: e.target.value,
                        }))
                      }
                      placeholder="Provider API Key (stored in memory only)"
                      className="w-full rounded-lg bg-[#14191D] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. EDITABLE SCENE STORYBOARD */}
      <AiStoryboardEditor
        scenes={project.scenes}
        onChangeScenes={(scenes) => updateProject((p) => ({ ...p, scenes }))}
        onRegenerateScene={(idx) => {
          updateProject((p) => ({
            ...p,
            scenes: p.scenes.map((sc, i) =>
              i === idx
                ? regenerateSingleScene(sc, i, p.prompt, p.branding, p.style)
                : sc
            ),
          }));
          showToast(`Regenerated Scene ${idx + 1}`);
        }}
        onPreviewScene={(startTime) => {
          timeRef.current = startTime;
          setIsPlaying(true);
        }}
      />

      {/* 4. EXPORT PANEL */}
      <div
        className="rounded-2xl bg-[#14191D] border border-white/10 p-4 sm:p-5 space-y-4"
        data-testid="ai-export-panel"
      >
        <h3 className="text-sm font-extrabold text-white">
          Render & Export AI Intro Video
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Format
            </label>
            <select
              value={exportConfig.format}
              data-testid="ai-export-format"
              onChange={(e) =>
                setExportConfig((c) => ({
                  ...c,
                  format: e.target.value as IntroExportFormat,
                }))
              }
              className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white"
            >
              <option value="mp4">MP4 (H.264)</option>
              <option value="webm">WebM (VP9)</option>
              <option value="webm-alpha">Transparent WebM (VP9 Alpha)</option>
              <option value="png-sequence">PNG Sequence (.zip)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Resolution
            </label>
            <select
              value={exportConfig.resolution}
              data-testid="ai-export-resolution"
              onChange={(e) => {
                const map: Record<IntroResolutionPreset, [number, number]> = {
                  '1920x1080': [1920, 1080],
                  '2560x1440': [2560, 1440],
                  '3840x2160': [3840, 2160],
                  '1080x1920': [1080, 1920],
                  '1080x1080': [1080, 1080],
                };
                const r = e.target.value as IntroResolutionPreset;
                const [w, h] = map[r];
                setExportConfig((c) => ({
                  ...c,
                  resolution: r,
                  width: w,
                  height: h,
                }));
              }}
              className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white"
            >
              <option value="1920x1080">1920 × 1080 (Full HD)</option>
              <option value="2560x1440">2560 × 1440 (2K)</option>
              <option value="3840x2160">3840 × 2160 (4K)</option>
              <option value="1080x1920">1080 × 1920 (Vertical)</option>
              <option value="1080x1080">1080 × 1080 (Square)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Frame Rate
            </label>
            <select
              value={exportConfig.fps}
              data-testid="ai-export-fps"
              onChange={(e) =>
                setExportConfig((c) => ({
                  ...c,
                  fps: Number(e.target.value) as 24 | 30 | 60,
                }))
              }
              className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white"
            >
              <option value={24}>24 FPS</option>
              <option value={30}>30 FPS</option>
              <option value={60}>60 FPS</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Total Duration
            </label>
            <select
              value={project.totalDuration}
              onChange={(e) => {
                const dur = Number(e.target.value);
                updateProject((p) => ({
                  ...p,
                  totalDuration: dur,
                  scenes: scaleSceneDurations(p.scenes, dur),
                }));
                setExportConfig((c) => ({ ...c, duration: dur }));
              }}
              className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white"
            >
              <option value={5}>5 Seconds</option>
              <option value={10}>10 Seconds</option>
              <option value={15}>15 Seconds</option>
              <option value={30}>30 Seconds</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Quality
            </label>
            <select
              value={exportConfig.quality}
              onChange={(e) =>
                setExportConfig((c) => ({
                  ...c,
                  quality: e.target.value as IntroExportQuality,
                }))
              }
              className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white"
            >
              <option value="standard">Standard</option>
              <option value="high">High</option>
              <option value="ultra">Ultra</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isExporting ? (
            <button
              type="button"
              onClick={handleStartExport}
              data-testid="ai-start-export-btn"
              className="inline-flex items-center gap-2 rounded-xl bg-[#53FC18] px-5 py-2.5 text-xs font-extrabold text-[#090B0D] shadow-[0_0_20px_rgba(83,252,24,0.28)] hover:bg-[#66ff30] cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Render & Export Video</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="inline-flex items-center gap-2 rounded-xl bg-red-500/20 border border-red-500/40 px-4 py-2.5 text-xs font-bold text-red-300 cursor-pointer"
            >
              <XCircle className="h-4 w-4" />
              <span>Cancel</span>
            </button>
          )}

          {lastExport && !isExporting && (
            <button
              type="button"
              onClick={() =>
                triggerDownload(lastExport.url, lastExport.result.filename)
              }
              data-testid="ai-download-result-btn"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 border border-[#53FC18]/50 px-4 py-2.5 text-xs font-bold text-[#53FC18] cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>
                Download {lastExport.result.filename} (
                {formatBytes(lastExport.result.blob.size)})
              </span>
            </button>
          )}
        </div>

        {isExporting && progress && (
          <div className="rounded-xl bg-[#0F1317] border border-white/10 p-3 space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="flex items-center gap-2 text-white font-semibold">
                <Loader2 className="h-4 w-4 animate-spin text-[#53FC18]" />
                {progress.message}
              </span>
              <span className="font-mono font-bold text-[#53FC18]">
                {progress.percent}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#53FC18]"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        )}

        {exportError && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-300">
            {exportError}
          </div>
        )}

        {lastExport && !isExporting && (
          <div className="rounded-xl bg-[#0F1317] border border-[#53FC18]/30 p-3 text-xs space-y-1">
            <div className="flex items-center gap-2 font-bold text-[#53FC18]">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {lastExport.result.engineUsed} • {lastExport.result.width}×
                {lastExport.result.height} @ {lastExport.result.fps}fps
              </span>
            </div>
            <p className="text-slate-400">
              {lastExport.result.verificationDetails}
            </p>
          </div>
        )}

        {exportHistory.length > 0 && (
          <div className="pt-2 border-t border-white/10 space-y-1.5">
            <div className="text-[11px] font-bold text-slate-400">
              Recent AI Intro Exports
            </div>
            <div className="space-y-1">
              {exportHistory.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between text-xs rounded-lg bg-[#0F1317] px-3 py-1.5"
                >
                  <span className="text-slate-200 truncate">
                    {item.filename} ({item.width}×{item.height})
                  </span>
                  {item.downloadUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        triggerDownload(item.downloadUrl!, item.filename)
                      }
                      className="text-[#53FC18] font-bold hover:underline cursor-pointer"
                    >
                      Download
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
