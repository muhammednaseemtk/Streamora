import React, { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, RefreshCw, Settings, Trash2 } from 'lucide-react';
import {
  detectExportCapabilities,
  type ExportCapabilities,
} from '../engine/exportEngine';
import { ObsGuideSection } from './ObsGuideSection';
import type {
  ExportQuality,
  ResolutionPreset,
  UserSettings,
  WebMEnginePreference,
} from '../types/overlay';

interface SettingsPageProps {
  settings: UserSettings;
  onUpdateSettings: (updater: (prev: UserSettings) => UserSettings) => void;
  onResetAllData: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  onUpdateSettings,
  onResetAllData,
}) => {
  const [caps, setCaps] = useState<ExportCapabilities | null>(null);
  const [confirmedReset, setConfirmedReset] = useState(false);

  const probe = () => {
    detectExportCapabilities(1920, 1080).then(setCaps);
  };

  useEffect(() => {
    probe();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
          Studio Settings & Diagnostics
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Configure default export settings, inspect WebM alpha codec support, and manage local browser storage.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Default Export Preferences */}
        <section className="rounded-2xl bg-[#14191D] border border-white/10 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-[#53FC18]" />
            <h2 className="text-sm font-bold text-white">Default Export Settings</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Default Resolution
              </label>
              <select
                value={settings.defaultResolution}
                onChange={(e) =>
                  onUpdateSettings((s) => ({
                    ...s,
                    defaultResolution: e.target.value as ResolutionPreset,
                  }))
                }
                className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white"
              >
                <option value="1920x1080">1920 × 1080 (Full HD)</option>
                <option value="1280x720">1280 × 720 (HD)</option>
                <option value="1080x1080">1080 × 1080 (Square)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Default Frame Rate
              </label>
              <select
                value={settings.defaultFps}
                onChange={(e) =>
                  onUpdateSettings((s) => ({
                    ...s,
                    defaultFps: Number(e.target.value) === 30 ? 30 : 60,
                  }))
                }
                className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white"
              >
                <option value={60}>60 FPS (Smooth Broadcast)</option>
                <option value={30}>30 FPS (Faster Export)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Default Quality
              </label>
              <select
                value={settings.defaultQuality}
                onChange={(e) =>
                  onUpdateSettings((s) => ({
                    ...s,
                    defaultQuality: e.target.value as ExportQuality,
                  }))
                }
                className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white"
              >
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="ultra">Ultra</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                WebM Alpha Engine
              </label>
              <select
                value={settings.defaultEngine}
                onChange={(e) =>
                  onUpdateSettings((s) => ({
                    ...s,
                    defaultEngine: e.target.value as WebMEnginePreference,
                  }))
                }
                className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-xs text-white"
              >
                <option value="auto">Auto (WebCodecs → FFmpeg)</option>
                <option value="webcodecs">WebCodecs VP9 Alpha</option>
                <option value="ffmpeg">FFmpeg.wasm yuva420p Alpha</option>
              </select>
            </div>
          </div>

          <label className="flex items-center justify-between rounded-xl bg-[#0F1317] border border-white/10 p-3 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-white">
                Auto-Verify Alpha Channel After Export
              </div>
              <div className="text-[11px] text-slate-400">
                Decodes exported WebM frames to confirm genuine transparent background pixels
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.autoVerifyAlpha}
              onChange={(e) =>
                onUpdateSettings((s) => ({
                  ...s,
                  autoVerifyAlpha: e.target.checked,
                }))
              }
              className="h-4 w-4 accent-[#53FC18]"
            />
          </label>
        </section>

        {/* Browser Codec Diagnostics & Storage */}
        <section className="rounded-2xl bg-[#14191D] border border-white/10 p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[#53FC18]" />
                <h2 className="text-sm font-bold text-white">
                  Client-Side Rendering Diagnostics
                </h2>
              </div>
              <button
                type="button"
                onClick={probe}
                className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                Re-check
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-[#0F1317] border border-white/10 p-3">
                <span className="text-slate-300">WebCodecs VideoEncoder API</span>
                <span
                  className={`font-bold ${
                    caps?.webCodecsAvailable ? 'text-[#53FC18]' : 'text-amber-300'
                  }`}
                >
                  {caps?.webCodecsAvailable ? 'Supported' : 'Unavailable'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#0F1317] border border-white/10 p-3">
                <span className="text-slate-300">VP9 Alpha Dual-Stream Export</span>
                <span
                  className={`font-bold ${
                    caps?.vp9EncodeSupported ? 'text-[#53FC18]' : 'text-amber-300'
                  }`}
                >
                  {caps?.vp9EncodeSupported ? 'Verified Ready' : 'Fallback Mode'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#0F1317] border border-white/10 p-3">
                <span className="text-slate-300">Local FFmpeg.wasm VP9 Core</span>
                <span
                  className={`font-bold ${
                    caps?.ffmpegAssetsReachable ? 'text-[#53FC18]' : 'text-slate-400'
                  }`}
                >
                  {caps?.ffmpegAssetsReachable ? 'Bundled & Ready' : 'Unavailable'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#0F1317] border border-white/10 p-3">
                <span className="text-slate-300">PNG Sequence & GIF Export</span>
                <span className="inline-flex items-center gap-1 font-bold text-[#53FC18]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Always Available
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-400">
              Clear saved designs, export log & studio preferences
            </span>
            {!confirmedReset ? (
              <button
                type="button"
                onClick={() => setConfirmedReset(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-500/15 border border-red-500/30 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/25 cursor-pointer shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Reset Storage
              </button>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onResetAllData();
                    setConfirmedReset(false);
                  }}
                  className="rounded-xl bg-red-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmedReset(false)}
                  className="rounded-xl bg-white/10 px-2.5 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      <ObsGuideSection />
    </div>
  );
};
