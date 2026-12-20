import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Download,
  Layers,
  Menu,
  MonitorPlay,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  createDefaultExportConfig,
  createDefaultProject,
  getTemplateMetadata,
  TEMPLATES,
} from './data/templates';
import {
  getAlternatingCycleDuration,
  getEffectiveProjectDuration,
} from './engine/timeline';
import {
  clearAllStoredData,
  loadActiveProject,
  loadBackdropPreference,
  loadExportHistory,
  loadSavedDesigns,
  loadUserSettings,
  normalizeProject,
  saveActiveProject,
  saveBackdropPreference,
  saveDesignsList,
  saveExportHistory,
  saveUserSettings,
} from './utils/storage';
import type {
  ExportConfig,
  ExportHistoryItem,
  NavSection,
  OverlayProject,
  PreviewBackdropMode,
  TemplateId,
  UserSettings,
} from './types/overlay';
import type { ExportResult } from './engine/exportEngine';
import { Sidebar } from './components/Sidebar';
import { LivePreviewStudio } from './components/LivePreviewStudio';
import {
  CustomizationPanel,
  type EditorTab,
} from './components/CustomizationPanel';
import { ExportPanel } from './components/ExportPanel';
import { TemplateLibrary } from './components/TemplateLibrary';
import { MyDesignsPage } from './components/MyDesignsPage';
import { ExportHistoryPage } from './components/ExportHistoryPage';
import { SettingsPage } from './components/SettingsPage';
import { ObsGuideSection } from './components/ObsGuideSection';
import { IntroStudioPage } from './components/intro/IntroStudioPage';
import { createDefaultIntroProject } from './data/introTemplates';
import type { IntroExportResult } from './engine/intro/introExportEngine';
import type {
  IntroExportConfig,
  IntroExportHistoryItem,
  IntroProject,
} from './types/intro';
import { clearAllIntroMedia } from './utils/introMediaDb';
import {
  clearIntroStoredData,
  loadActiveIntroProject,
  loadIntroExportHistory,
  loadSavedIntroProjects,
  normalizeIntroProject,
  saveActiveIntroProject,
  saveIntroExportHistory,
  saveIntroProjectsList,
} from './utils/introStorage';

export const App: React.FC = () => {
  const [settings, setSettings] = useState<UserSettings>(() => loadUserSettings());
  const [project, setProject] = useState<OverlayProject>(() => loadActiveProject());
  const [savedDesigns, setSavedDesigns] = useState<OverlayProject[]>(() =>
    loadSavedDesigns()
  );
  const [exportHistory, setExportHistory] = useState<ExportHistoryItem[]>(() =>
    loadExportHistory()
  );

  // Independent Intro Video Creator state
  const [introProject, setIntroProject] = useState<IntroProject>(() =>
    loadActiveIntroProject()
  );
  const [savedIntroProjects, setSavedIntroProjects] = useState<IntroProject[]>(
    () => loadSavedIntroProjects()
  );
  const [introExportHistory, setIntroExportHistory] = useState<
    IntroExportHistoryItem[]
  >(() => loadIntroExportHistory());

  const initialBackdrop = loadBackdropPreference();
  const [backdropMode, setBackdropMode] = useState<PreviewBackdropMode>(
    initialBackdrop.mode
  );
  const [customColor, setCustomColor] = useState<string>(initialBackdrop.customColor);

  const [exportConfig, setExportConfig] = useState<ExportConfig>(() =>
    createDefaultExportConfig(
      loadUserSettings(),
      getEffectiveProjectDuration(loadActiveProject())
    )
  );

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [editorTab, setEditorTab] = useState<EditorTab>('identity');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [isPlaying, setIsPlaying] = useState(true);
  const timeRef = useRef<number>(1.3);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  // Persist active project and settings automatically
  useEffect(() => {
    saveActiveProject(project);
  }, [project]);

  useEffect(() => {
    saveDesignsList(savedDesigns);
  }, [savedDesigns]);

  useEffect(() => {
    saveExportHistory(exportHistory);
  }, [exportHistory]);

  useEffect(() => {
    saveUserSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveActiveIntroProject(introProject);
  }, [introProject]);

  useEffect(() => {
    saveIntroProjectsList(savedIntroProjects);
  }, [savedIntroProjects]);

  useEffect(() => {
    saveIntroExportHistory(introExportHistory);
  }, [introExportHistory]);

  useEffect(() => {
    saveBackdropPreference({ mode: backdropMode, customColor });
  }, [backdropMode, customColor]);

  const altSyncKey = project.alternating.enabled
    ? `on:${getAlternatingCycleDuration(project.alternating)}`
    : 'off';
  const prevAltSyncKeyRef = useRef(altSyncKey);
  useEffect(() => {
    if (prevAltSyncKeyRef.current === altSyncKey) return;
    prevAltSyncKeyRef.current = altSyncKey;
    setExportConfig((c) => ({
      ...c,
      duration: getEffectiveProjectDuration(project),
    }));
  }, [altSyncKey, project]);

  const handleUpdateProject = useCallback(
    (updater: (prev: OverlayProject) => OverlayProject) => {
      setProject((prev) => ({
        ...updater(prev),
        updatedAt: new Date().toISOString(),
      }));
    },
    []
  );

  const handleSelectTemplate = useCallback(
    (templateId: TemplateId, navigateToStudio = false) => {
      const meta = getTemplateMetadata(templateId);
      setProject((prev) => ({
        ...prev,
        templateId,
        animation: {
          ...prev.animation,
          entrance: meta.defaultEntrance,
          exit: meta.defaultExit,
          effects: {
            ...prev.animation.effects,
            ...meta.defaultEffects,
          },
        },
        updatedAt: new Date().toISOString(),
      }));
      timeRef.current = 0;
      setIsPlaying(true);
      if (navigateToStudio) {
        setActiveSection('dashboard');
      }
      showToast(`Switched to ${meta.name}`);
    },
    [showToast]
  );

  const handleReplay = useCallback(() => {
    timeRef.current = 0;
    setIsPlaying(true);
  }, []);

  const handleSeekPreview = useCallback((timeSeconds: number, pause = true) => {
    timeRef.current = timeSeconds;
    setIsPlaying(!pause);
  }, []);

  const handleSaveCurrentDesign = useCallback(
    (customName?: string) => {
      const now = new Date().toISOString();
      const targetName = customName?.trim() || project.name || 'My Kick Overlay';
      const newDesign: OverlayProject = {
        ...project,
        id: crypto.randomUUID ? crypto.randomUUID() : `design_${Date.now()}`,
        name: targetName,
        updatedAt: now,
      };
      setProject((p) => ({ ...p, name: targetName, updatedAt: now }));
      setSavedDesigns((prev) => [newDesign, ...prev]);
      showToast(`Saved "${targetName}" to My Designs`);
    },
    [project, showToast]
  );

  const handleOpenDesign = useCallback(
    (design: OverlayProject) => {
      const normalized = normalizeProject(design);
      setProject(normalized);
      setExportConfig((c) => ({ ...c, duration: getEffectiveProjectDuration(normalized) }));
      timeRef.current = 0;
      setIsPlaying(true);
      setActiveSection('dashboard');
      showToast(`Loaded "${normalized.name}"`);
    },
    [showToast]
  );

  const handleRenameDesign = useCallback((id: string, newName: string) => {
    setSavedDesigns((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, name: newName, updatedAt: new Date().toISOString() } : d
      )
    );
  }, []);

  const handleDuplicateDesign = useCallback(
    (id: string) => {
      const found = savedDesigns.find((d) => d.id === id);
      if (!found) return;
      const copy: OverlayProject = {
        ...found,
        id: crypto.randomUUID ? crypto.randomUUID() : `design_${Date.now()}`,
        name: `${found.name} (Copy)`,
        updatedAt: new Date().toISOString(),
      };
      setSavedDesigns((prev) => [copy, ...prev]);
      showToast(`Duplicated "${found.name}"`);
    },
    [savedDesigns, showToast]
  );

  const handleDeleteDesign = useCallback(
    (id: string) => {
      setSavedDesigns((prev) => prev.filter((d) => d.id !== id));
      showToast('Design removed');
    },
    [showToast]
  );

  const handleExportDesignDirect = useCallback((design: OverlayProject) => {
    const normalized = normalizeProject(design);
    setProject(normalized);
    setExportConfig((c) => ({ ...c, duration: getEffectiveProjectDuration(normalized) }));
    setActiveSection('dashboard');
    setEditorTab('export');
  }, []);

  const handleExportComplete = useCallback(
    (result: ExportResult, downloadUrl: string) => {
      const item: ExportHistoryItem = {
        id: crypto.randomUUID ? crypto.randomUUID() : `exp_${Date.now()}`,
        projectName: project.name,
        templateId: project.templateId,
        format: exportConfig.format,
        width: result.width,
        height: result.height,
        fps: result.fps,
        duration: result.duration,
        fileSizeBytes: result.blob.size,
        alphaVerified: result.alphaVerified,
        engineUsed: result.engineUsed,
        createdAt: new Date().toISOString(),
        filename: result.filename,
        downloadUrl,
      };
      setExportHistory((prev) => [item, ...prev]);
      showToast(`Rendered ${result.filename}`);
    },
    [exportConfig.format, project.name, project.templateId, showToast]
  );

  const handleResetAllData = useCallback(() => {
    clearAllStoredData();
    clearIntroStoredData();
    void clearAllIntroMedia();
    const fresh = createDefaultProject();
    setProject(fresh);
    setSavedDesigns([]);
    setExportHistory([]);
    setIntroProject(createDefaultIntroProject());
    setSavedIntroProjects([]);
    setIntroExportHistory([]);
    showToast('Local storage cleared');
  }, [showToast]);

  const handleUpdateIntroProject = useCallback(
    (updater: (prev: IntroProject) => IntroProject) => {
      setIntroProject((prev) => ({
        ...updater(prev),
        updatedAt: new Date().toISOString(),
      }));
    },
    []
  );

  const handleSaveIntroProject = useCallback(
    (customName?: string) => {
      const now = new Date().toISOString();
      const name = customName?.trim() || introProject.name || 'My Gaming Intro';
      const copy: IntroProject = {
        ...introProject,
        id: crypto.randomUUID ? crypto.randomUUID() : `intro_${Date.now()}`,
        name,
        updatedAt: now,
      };
      setIntroProject((p) => ({ ...p, name, updatedAt: now }));
      setSavedIntroProjects((prev) => [copy, ...prev]);
      showToast(`Saved "${name}" to Intro Projects`);
    },
    [introProject, showToast]
  );

  const handleRenameIntroProject = useCallback((id: string, name: string) => {
    setSavedIntroProjects((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, name, updatedAt: new Date().toISOString() } : p
      )
    );
  }, []);

  const handleDuplicateIntroProject = useCallback(
    (id: string) => {
      const found = savedIntroProjects.find((p) => p.id === id);
      if (!found) return;
      const copy: IntroProject = {
        ...found,
        id: crypto.randomUUID ? crypto.randomUUID() : `intro_${Date.now()}`,
        name: `${found.name} (Copy)`,
        updatedAt: new Date().toISOString(),
      };
      setSavedIntroProjects((prev) => [copy, ...prev]);
      showToast(`Duplicated "${found.name}"`);
    },
    [savedIntroProjects, showToast]
  );

  const handleDeleteIntroProject = useCallback(
    (id: string) => {
      setSavedIntroProjects((prev) => prev.filter((p) => p.id !== id));
      showToast('Intro project removed');
    },
    [showToast]
  );

  const handleIntroExportComplete = useCallback(
    (
      result: IntroExportResult,
      downloadUrl: string,
      cfg: IntroExportConfig
    ) => {
      const item: IntroExportHistoryItem = {
        id: crypto.randomUUID ? crypto.randomUUID() : `intro_exp_${Date.now()}`,
        projectId: introProject.id,
        projectName: introProject.name,
        templateId: introProject.templateId,
        format: cfg.format,
        width: result.width,
        height: result.height,
        fps: result.fps,
        duration: result.duration,
        fileSizeBytes: result.blob.size,
        alphaVerified: result.alphaVerified,
        hasAudio: result.hasAudio,
        engineUsed: result.engineUsed,
        createdAt: new Date().toISOString(),
        filename: result.filename,
        downloadUrl,
      };
      setIntroExportHistory((prev) => [item, ...prev]);
      showToast(`Exported ${result.filename}`);
    },
    [introProject.id, introProject.name, introProject.templateId, showToast]
  );

  return (
    <div className="min-h-screen bg-[#090B0D] text-white flex">
      {/* Left Navigation Sidebar */}
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        savedDesignsCount={savedDesigns.length}
        exportCount={exportHistory.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-[#0D1013]/95 backdrop-blur-md px-4 py-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[#53FC18]" />
              <span className="font-extrabold tracking-tight text-white">
                STREAM<span className="text-[#53FC18]">FX</span>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveSection('dashboard');
              setEditorTab('export');
            }}
            className="rounded-lg bg-[#53FC18] px-3 py-1.5 text-xs font-extrabold text-[#090B0D]"
          >
            Export
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto space-y-6">
          {activeSection === 'dashboard' && (
            <>
              {/* Hero Header */}
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                    Create Your Kick Overlay
                  </h1>
                  <p className="text-sm text-slate-400 mt-1">
                    Customize your identity and create professional animated streaming overlays for free.
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleSaveCurrentDesign()}
                    data-testid="quick-save-design-btn"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#14191D] border border-white/15 px-3.5 py-2 text-xs font-bold text-white hover:border-[#53FC18]/50 transition cursor-pointer"
                  >
                    <BookmarkPlus className="h-4 w-4 text-[#53FC18]" />
                    <span>Save Design</span>
                  </button>

                  <a
                    href="#obs-guide"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#14191D] border border-white/15 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-white/30 transition"
                  >
                    <MonitorPlay className="h-4 w-4 text-[#53FC18]" />
                    <span>OBS Guide</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setEditorTab('export')}
                    data-testid="quick-export-tab-btn"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#53FC18] px-4 py-2 text-xs font-extrabold text-[#090B0D] shadow-[0_0_20px_rgba(83,252,24,0.28)] hover:bg-[#66ff30] transition cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                    <span>Export Transparent</span>
                  </button>
                </div>
              </div>

              {/* Template Selection Strip */}
              <div className="rounded-2xl bg-[#14191D] border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Layers className="h-4 w-4 text-[#53FC18]" />
                    <span>Templates ({TEMPLATES.length})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection('templates')}
                    className="text-xs font-semibold text-[#53FC18] hover:underline cursor-pointer"
                  >
                    Open Live Template Gallery →
                  </button>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {TEMPLATES.map((tpl) => {
                    const active = project.templateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleSelectTemplate(tpl.id, false)}
                        data-testid={`quick-template-${tpl.id}`}
                        className={`shrink-0 rounded-xl px-3.5 py-2 text-left border transition cursor-pointer ${
                          active
                            ? 'bg-[#53FC18]/15 border-[#53FC18] text-white shadow-[0_0_16px_rgba(83,252,24,0.16)]'
                            : 'bg-[#0F1317] border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              active ? 'bg-[#53FC18]' : 'bg-slate-600'
                            }`}
                          />
                          <span className="text-xs font-bold whitespace-nowrap">
                            {tpl.name}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Studio Split: Editor + Live Preview */}
              <div className="grid grid-cols-1 xl:grid-cols-[430px_minmax(0,1fr)] gap-6 items-start">
                <CustomizationPanel
                  project={project}
                  onUpdateProject={handleUpdateProject}
                  activeTab={editorTab}
                  onSelectTab={setEditorTab}
                  onSeekPreview={handleSeekPreview}
                  onReplayPreview={handleReplay}
                  exportSlot={
                    <ExportPanel
                      project={project}
                      exportConfig={exportConfig}
                      onChangeExportConfig={setExportConfig}
                      settings={settings}
                      playheadRef={timeRef}
                      onExportComplete={handleExportComplete}
                    />
                  }
                />

                <div className="xl:sticky xl:top-6 space-y-6">
                  <LivePreviewStudio
                    project={project}
                    backdropMode={backdropMode}
                    customColor={customColor}
                    onChangeBackdrop={(mode, custom) => {
                      setBackdropMode(mode);
                      if (custom) setCustomColor(custom);
                    }}
                    previewWidth={exportConfig.width}
                    previewHeight={exportConfig.height}
                    timeRef={timeRef}
                    isPlaying={isPlaying}
                    onSetPlaying={setIsPlaying}
                    onReplay={handleReplay}
                  />
                </div>
              </div>

              {/* OBS Compatibility Guide */}
              <ObsGuideSection />
            </>
          )}

          {activeSection === 'templates' && (
            <TemplateLibrary
              project={project}
              onSelectTemplate={handleSelectTemplate}
            />
          )}

          {activeSection === 'intro-creator' && (
            <IntroStudioPage
              project={introProject}
              savedProjects={savedIntroProjects}
              onUpdateProject={handleUpdateIntroProject}
              onReplaceProject={(next) =>
                setIntroProject(normalizeIntroProject(next))
              }
              onSaveProject={handleSaveIntroProject}
              onRenameProject={handleRenameIntroProject}
              onDuplicateProject={handleDuplicateIntroProject}
              onDeleteProject={handleDeleteIntroProject}
              onExportComplete={handleIntroExportComplete}
              showToast={showToast}
            />
          )}

          {activeSection === 'designs' && (
            <MyDesignsPage
              currentProject={project}
              designs={savedDesigns}
              onSaveCurrentDesign={handleSaveCurrentDesign}
              onOpenDesign={handleOpenDesign}
              onRenameDesign={handleRenameDesign}
              onDuplicateDesign={handleDuplicateDesign}
              onDeleteDesign={handleDeleteDesign}
              onExportDesignDirect={handleExportDesignDirect}
            />
          )}

          {activeSection === 'exports' && (
            <ExportHistoryPage
              history={exportHistory}
              onClearHistory={() => {
                setExportHistory([]);
                showToast('Export history cleared');
              }}
              onGoToStudioExport={() => {
                setActiveSection('dashboard');
                setEditorTab('export');
              }}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsPage
              settings={settings}
              onUpdateSettings={setSettings}
              onResetAllData={handleResetAllData}
            />
          )}
        </main>
      </div>

      {/* Subtle Floating Status Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-xl bg-[#14191D] border border-[#53FC18]/50 px-4 py-2.5 text-xs font-bold text-white shadow-[0_0_25px_rgba(83,252,24,0.22)]"
          >
            <Check className="h-4 w-4 text-[#53FC18]" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default App;
