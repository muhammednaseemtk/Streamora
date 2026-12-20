import React, { useCallback, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Copy,
  Download,
  Edit3,
  FolderOpen,
  Layers,
  Trash2,
  Video,
  Wand2,
} from 'lucide-react';
import { AiIntroGeneratorView } from './AiIntroGeneratorView';
import {
  applyIntroPreset,
  applyIntroTemplate,
  getIntroTemplateMeta,
} from '../../data/introTemplates';
import type { IntroExportResult } from '../../engine/intro/introExportEngine';
import type {
  IntroExportConfig,
  IntroPresetId,
  IntroProject,
  IntroTemplateId,
  TimelineTrackConfig,
  TimelineTrackId,
} from '../../types/intro';
import {
  IntroCustomizationPanel,
  type IntroEditorTab,
} from './IntroCustomizationPanel';
import { IntroExportPanel } from './IntroExportPanel';
import { IntroLivePreview } from './IntroLivePreview';
import { IntroTemplateGallery } from './IntroTemplateGallery';
import { IntroTimelineEditor } from './IntroTimelineEditor';

interface IntroStudioPageProps {
  project: IntroProject;
  savedProjects: IntroProject[];
  onUpdateProject: (updater: (prev: IntroProject) => IntroProject) => void;
  onReplaceProject: (next: IntroProject) => void;
  onSaveProject: (name?: string) => void;
  onRenameProject: (id: string, name: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onExportComplete: (
    result: IntroExportResult,
    downloadUrl: string,
    config: IntroExportConfig
  ) => void;
  showToast: (msg: string) => void;
}

export const IntroStudioPage: React.FC<IntroStudioPageProps> = ({
  project,
  savedProjects,
  onUpdateProject,
  onReplaceProject,
  onSaveProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onExportComplete,
  showToast,
}) => {
  const [studioMode, setStudioMode] = useState<'ai-prompt' | 'timeline-studio'>(
    'ai-prompt'
  );
  const [editorTab, setEditorTab] = useState<IntroEditorTab>('branding');
  const [showTemplates, setShowTemplates] = useState(false);
  const [showProjects, setShowProjects] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const timeRef = useRef<number>(0.8);
  const exportSectionRef = useRef<HTMLDivElement | null>(null);

  const [exportConfig, setExportConfig] = useState<IntroExportConfig>({
    format: 'mp4',
    resolution: '1920x1080',
    width: 1920,
    height: 1080,
    fps: 30,
    duration: project.duration,
    quality: 'high',
    bitrateKbps: 8000,
    includeAudio: true,
  });

  const handleReplay = useCallback(() => {
    timeRef.current = 0;
    setIsPlaying(true);
  }, []);

  const handleSeek = useCallback((t: number) => {
    timeRef.current = t;
    setIsPlaying(false);
  }, []);

  const handleSelectTemplate = useCallback(
    (templateId: IntroTemplateId) => {
      onUpdateProject((prev) => applyIntroTemplate(prev, templateId));
      timeRef.current = 0;
      setIsPlaying(true);
      setShowTemplates(false);
      showToast(`Applied ${getIntroTemplateMeta(templateId).name}`);
    },
    [onUpdateProject, showToast]
  );

  const handleApplyPreset = useCallback(
    (presetId: IntroPresetId) => {
      onUpdateProject((prev) => applyIntroPreset(prev, presetId));
      timeRef.current = 0;
      setIsPlaying(true);
      setShowTemplates(false);
      showToast('Applied intro preset');
    },
    [onUpdateProject, showToast]
  );

  const handleUpdateTrack = useCallback(
    (
      trackId: TimelineTrackId,
      updater: (track: TimelineTrackConfig) => TimelineTrackConfig
    ) => {
      onUpdateProject((prev) => ({
        ...prev,
        timeline: prev.timeline.map((t) =>
          t.id === trackId ? updater(t) : t
        ),
      }));
    },
    [onUpdateProject]
  );

  const handleUpdateDuration = useCallback(
    (newDur: number) => {
      onUpdateProject((prev) => ({
        ...prev,
        duration: newDur,
        timeline: prev.timeline.map((t) =>
          t.id === 'background' || t.id === 'effects' || t.id === 'music'
            ? { ...t, duration: Math.max(0.5, newDur - t.startTime) }
            : {
                ...t,
                startTime: Math.min(t.startTime, Math.max(0, newDur - 0.5)),
                duration: Math.min(t.duration, Math.max(0.5, newDur - t.startTime)),
              }
        ),
      }));
    },
    [onUpdateProject]
  );

  return (
    <div className="space-y-5" data-testid="intro-studio-page">
      {/* Mode Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#14191D] border border-white/10 p-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStudioMode('ai-prompt')}
            data-testid="intro-mode-ai-btn"
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition cursor-pointer ${
              studioMode === 'ai-prompt'
                ? 'bg-[#53FC18] text-[#090B0D] shadow-[0_0_16px_rgba(83,252,24,0.25)]'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>AI Intro Generator (Prompt)</span>
          </button>

          <button
            type="button"
            onClick={() => setStudioMode('timeline-studio')}
            data-testid="intro-mode-timeline-btn"
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition cursor-pointer ${
              studioMode === 'timeline-studio'
                ? 'bg-[#53FC18] text-[#090B0D] shadow-[0_0_16px_rgba(83,252,24,0.25)]'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Timeline & Template Studio</span>
          </button>
        </div>

        <span className="text-[11px] text-slate-400 px-2">
          100% Free • Client-Side Rendering • No Watermarks
        </span>
      </div>

      {studioMode === 'ai-prompt' ? (
        <AiIntroGeneratorView showToast={showToast} />
      ) : (
        <>
      {/* Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#53FC18]/15 border border-[#53FC18]/40 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#53FC18]">
              <Video className="h-3 w-3" />
              Intro Video Creator
            </span>
          </div>
          <div className="flex items-center gap-2 mt-1.5">
            <input
              type="text"
              value={project.name}
              onChange={(e) =>
                onUpdateProject((p) => ({ ...p, name: e.target.value }))
              }
              aria-label="Intro project name"
              className="text-xl sm:text-2xl font-extrabold tracking-tight text-white bg-transparent border-b border-transparent hover:border-white/20 focus:border-[#53FC18] focus:outline-none px-0.5"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setShowTemplates((v) => !v);
              setShowProjects(false);
            }}
            data-testid="intro-toggle-templates-btn"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
              showTemplates
                ? 'bg-[#53FC18]/20 border-[#53FC18] text-[#53FC18]'
                : 'bg-[#14191D] border-white/15 text-white hover:border-[#53FC18]/50'
            }`}
          >
            <Layers className="h-4 w-4 text-[#53FC18]" />
            <span>Templates & Presets (12)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowProjects((v) => !v);
              setShowTemplates(false);
            }}
            data-testid="intro-toggle-projects-btn"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
              showProjects
                ? 'bg-[#53FC18]/20 border-[#53FC18] text-[#53FC18]'
                : 'bg-[#14191D] border-white/15 text-white hover:border-white/30'
            }`}
          >
            <FolderOpen className="h-4 w-4 text-[#53FC18]" />
            <span>My Intro Projects ({savedProjects.length})</span>
          </button>

          <button
            type="button"
            onClick={() => onSaveProject(project.name)}
            data-testid="intro-save-project-btn"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#14191D] border border-white/15 px-3.5 py-2 text-xs font-bold text-white hover:border-[#53FC18]/50 transition cursor-pointer"
          >
            <BookmarkPlus className="h-4 w-4 text-[#53FC18]" />
            <span>Save Project</span>
          </button>

          <button
            type="button"
            onClick={() =>
              exportSectionRef.current?.scrollIntoView({ behavior: 'smooth' })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#53FC18] px-4 py-2 text-xs font-extrabold text-[#090B0D] shadow-[0_0_20px_rgba(83,252,24,0.28)] hover:bg-[#66ff30] transition cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Export Video</span>
          </button>
        </div>
      </div>

      {/* Collapsible Template & Preset Library */}
      {showTemplates && (
        <div className="rounded-2xl bg-[#14191D] border border-white/10 p-4 sm:p-5">
          <IntroTemplateGallery
            selectedTemplateId={project.templateId}
            username={project.branding.username}
            onSelectTemplate={handleSelectTemplate}
            onApplyPreset={handleApplyPreset}
          />
        </div>
      )}

      {/* Collapsible Saved Intro Projects */}
      {showProjects && (
        <div className="rounded-2xl bg-[#14191D] border border-white/10 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-white">
              Saved Intro Projects (Stored Locally)
            </h3>
            <button
              type="button"
              onClick={() => onSaveProject(project.name)}
              className="rounded-lg bg-[#53FC18] px-3 py-1.5 text-xs font-extrabold text-[#090B0D] cursor-pointer"
            >
              + Save Current
            </button>
          </div>

          {savedProjects.length === 0 ? (
            <p className="text-xs text-slate-400">
              No saved intro projects yet. Click &ldquo;Save Project&rdquo; to store your intro locally.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {savedProjects.map((sp) => (
                <div
                  key={sp.id}
                  data-testid={`intro-saved-card-${sp.id}`}
                  className="rounded-xl bg-[#0F1317] border border-white/10 p-3 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    {editingId === sp.id ? (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="flex-1 rounded-lg bg-[#14191D] border border-[#53FC18] px-2 py-1 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (editName.trim()) {
                              onRenameProject(sp.id, editName.trim());
                            }
                            setEditingId(null);
                          }}
                          className="rounded-lg bg-[#53FC18] px-2 py-1 text-[11px] font-bold text-[#090B0D] cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs font-bold text-white truncate">
                        {sp.name}
                      </div>
                    )}
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {getIntroTemplateMeta(sp.templateId).name} • {sp.duration}s
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        onReplaceProject(sp);
                        setExportConfig((c) => ({ ...c, duration: sp.duration }));
                        setShowProjects(false);
                        showToast(`Opened "${sp.name}"`);
                      }}
                      className="rounded-lg bg-[#53FC18]/15 border border-[#53FC18]/40 px-2.5 py-1 text-[11px] font-bold text-[#53FC18] cursor-pointer"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(sp.id);
                        setEditName(sp.name);
                      }}
                      className="p-1.5 rounded-lg bg-white/5 text-slate-300 hover:text-white cursor-pointer"
                      title="Rename"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateProject(sp.id)}
                      className="p-1.5 rounded-lg bg-white/5 text-slate-300 hover:text-white cursor-pointer"
                      title="Duplicate"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(sp.id)}
                      className="p-1.5 rounded-lg bg-white/5 text-slate-300 hover:text-red-400 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Workspace: Live Preview + Customization */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 space-y-5">
          <IntroLivePreview
            project={project}
            width={exportConfig.width}
            height={exportConfig.height}
            timeRef={timeRef}
            isPlaying={isPlaying}
            onSetPlaying={setIsPlaying}
            onReplay={handleReplay}
            onToggleMasterMute={() =>
              onUpdateProject((p) => ({
                ...p,
                audio: { ...p.audio, masterMuted: !p.audio.masterMuted },
              }))
            }
          />
        </div>

        <div className="xl:col-span-5">
          <IntroCustomizationPanel
            project={project}
            activeTab={editorTab}
            onChangeTab={setEditorTab}
            onUpdateProject={onUpdateProject}
          />
        </div>
      </div>

      {/* Interactive Timeline Editor */}
      <IntroTimelineEditor
        project={project}
        timeRef={timeRef}
        isPlaying={isPlaying}
        onSetPlaying={setIsPlaying}
        onReplay={handleReplay}
        onSeek={handleSeek}
        onUpdateTrack={handleUpdateTrack}
      />

      {/* Export Studio */}
      <div ref={exportSectionRef}>
        <IntroExportPanel
          project={project}
          exportConfig={exportConfig}
          onChangeExportConfig={setExportConfig}
          onUpdateProjectDuration={handleUpdateDuration}
          onExportComplete={(res, url) =>
            onExportComplete(res, url, exportConfig)
          }
        />
      </div>
        </>
      )}
    </div>
  );
};
