import React from 'react';
import {
  FolderHeart,
  History,
  LayoutDashboard,
  Layers,
  Settings,
  ShieldCheck,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { NavSection } from '../types/overlay';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  savedDesignsCount: number;
  exportCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'templates', label: 'Kick Banner Generator', icon: Layers },
  { id: 'intro-creator', label: 'Intro Video Creator', icon: Video },
  { id: 'designs', label: 'My Designs', icon: FolderHeart },
  { id: 'exports', label: 'Export History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  savedDesignsCount,
  exportCount,
  mobileOpen,
  onCloseMobile,
}) => {
  const content = (
    <div className="flex h-full flex-col justify-between bg-[#0D1013] border-r border-white/10 p-4 select-none">
      <div>
        {/* Brand Logo: STREAMFX */}
        <div className="flex items-center justify-between px-2 py-2 mb-6">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-[#53FC18]/15 border border-[#53FC18]/50 shadow-[0_0_20px_rgba(83,252,24,0.25)]">
              <Sparkles className="h-5 w-5 text-[#53FC18]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-extrabold tracking-tight text-white">
                  STREAM<span className="text-[#53FC18]">FX</span>
                </span>
              </div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                Kick Overlay Studio
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1.5" aria-label="Main Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            const badge =
              item.id === 'designs' && savedDesignsCount > 0
                ? savedDesignsCount
                : item.id === 'exports' && exportCount > 0
                  ? exportCount
                  : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile();
                }}
                className={`relative w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="sidebar-active-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-[#14191D] border border-[#53FC18]/35 shadow-[0_0_18px_rgba(83,252,24,0.12)]"
                  />
                )}
                <span className="relative z-10 flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 ${isActive ? 'text-[#53FC18]' : 'text-slate-400'}`}
                  />
                  <span>{item.label}</span>
                </span>
                {badge !== null && (
                  <span
                    className={`relative z-10 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      isActive
                        ? 'bg-[#53FC18]/20 text-[#53FC18]'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Zero-paywall trust panel */}
      <div className="rounded-xl bg-[#14191D] border border-white/10 p-3.5 space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#53FC18]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>100% Free & Client-Side</span>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-400">
          No watermarks, no subscriptions, and no uploads to external servers. All exports render directly in your browser with genuine alpha transparency.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {content}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-68 max-w-[82vw] h-full">{content}</div>
        </div>
      )}
    </>
  );
};
