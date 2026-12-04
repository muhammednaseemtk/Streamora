import React, { useEffect, useRef, useState } from 'react';
import { Check, Layers, Play, Search, Sparkles } from 'lucide-react';
import { TEMPLATES } from '../data/templates';
import { renderOverlayFrame } from '../engine/renderer';
import { loadImage } from '../utils/imageUtils';
import type { OverlayProject, TemplateId, TemplateMetadata } from '../types/overlay';

interface LiveTemplatePreviewProps {
  template: TemplateMetadata;
  baseProject: OverlayProject;
  avatarImage: HTMLImageElement | null;
  animate: boolean;
}

const LiveTemplateCanvas: React.FC<LiveTemplatePreviewProps> = ({
  template,
  baseProject,
  avatarImage,
  animate,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const previewProject: OverlayProject = {
      ...baseProject,
      templateId: template.id,
      animation: {
        ...baseProject.animation,
        entrance: template.defaultEntrance,
        exit: template.defaultExit,
        effects: {
          ...baseProject.animation.effects,
          ...template.defaultEffects,
        },
      },
      appearance: {
        ...baseProject.appearance,
        scale: 1,
        positionX: 0,
        positionY: 0,
      },
    };

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    if (!animate) {
      const heroTime = Math.min(
        previewProject.animation.duration * 0.5,
        (previewProject.animation.delay || 0) + 1.45
      );
      renderOverlayFrame(
        ctx,
        canvas.width,
        canvas.height,
        previewProject,
        heroTime,
        avatarImage
      );
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      renderOverlayFrame(
        ctx,
        canvas.width,
        canvas.height,
        previewProject,
        t,
        avatarImage
      );
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [template, baseProject, avatarImage, animate]);

  return (
    <canvas
      ref={canvasRef}
      width={640}
      height={360}
      className="w-full h-full object-contain"
    />
  );
};

interface TemplateLibraryProps {
  project: OverlayProject;
  onSelectTemplate: (templateId: TemplateId, navigateToStudio?: boolean) => void;
}

const CATEGORIES = [
  'All',
  'Banners',
  'HUD & Gaming',
  'Minimal & Glass',
  'Interactive & Reveals',
] as const;

export const TemplateLibrary: React.FC<TemplateLibraryProps> = ({
  project,
  onSelectTemplate,
}) => {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [query, setQuery] = useState('');
  const [hoveredId, setHoveredId] = useState<TemplateId | null>(null);
  const [avatarImg, setAvatarImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    let active = true;
    if (!project.profile.dataUrl) {
      setAvatarImg(null);
      return;
    }
    loadImage(project.profile.dataUrl)
      .then((img) => {
        if (active) setAvatarImg(img);
      })
      .catch(() => {
        if (active) setAvatarImg(null);
      });
    return () => {
      active = false;
    };
  }, [project.profile.dataUrl]);

  const filtered = TEMPLATES.filter((t) => {
    const matchesCategory = category === 'All' || t.category === category;
    const q = query.trim().toLowerCase();
    const matchesSearch =
      !q ||
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#53FC18]/15 border border-[#53FC18]/35 px-3 py-1 text-[11px] font-bold text-[#53FC18] mb-2">
            <Layers className="h-3.5 w-3.5" />
            <span>12 Original Editable Animations</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Kick Overlay Template Library
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Every preview renders live using your uploaded profile image, username, and follower count. Hover any template to play its motion.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search templates..."
            className="w-full rounded-xl bg-[#14191D] border border-white/10 pl-10 pr-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#53FC18]"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 flex-wrap">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold border transition cursor-pointer ${
              category === cat
                ? 'bg-[#53FC18] text-[#090B0D] border-[#53FC18]'
                : 'bg-[#14191D] text-slate-300 border-white/10 hover:border-white/25'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Live Canvas Template Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filtered.map((template) => {
          const isSelected = project.templateId === template.id;
          const isHovered = hoveredId === template.id;

          return (
            <div
              key={template.id}
              data-testid={`template-card-${template.id}`}
              onMouseEnter={() => setHoveredId(template.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={`group rounded-2xl bg-[#14191D] border overflow-hidden transition flex flex-col ${
                isSelected
                  ? 'border-[#53FC18] shadow-[0_0_25px_rgba(83,252,24,0.16)]'
                  : 'border-white/10 hover:border-white/25'
              }`}
            >
              {/* Live Transparent Checkerboard Canvas */}
              <div className="relative aspect-video checkerboard-backdrop-sm border-b border-white/10 overflow-hidden p-3">
                <LiveTemplateCanvas
                  template={template}
                  baseProject={project}
                  avatarImage={avatarImg}
                  animate={isHovered}
                />
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <span className="rounded-md bg-[#090B0D]/85 border border-white/15 px-2 py-0.5 text-[10px] font-bold text-[#53FC18]">
                    {template.badge}
                  </span>
                </div>
                <div className="absolute top-2.5 right-2.5">
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#090B0D]/85 border border-white/15 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                    <Play className="h-2.5 w-2.5 text-[#53FC18]" />
                    {isHovered ? 'Playing' : 'Hover to Play'}
                  </span>
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">{template.name}</h3>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#53FC18]">
                        <Check className="h-3.5 w-3.5" />
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                    {template.description}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <span className="text-[11px] font-mono text-slate-400">
                    Best: {template.recommendedPreset}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectTemplate(template.id, true)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#53FC18]/20 text-[#53FC18] border border-[#53FC18]/50'
                        : 'bg-[#53FC18] text-[#090B0D] hover:bg-[#66ff30]'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{isSelected ? 'Edit Active' : 'Customize'}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
