import React, { useEffect, useRef } from 'react';
import { Check, Sparkles, Wand2 } from 'lucide-react';
import {
  INTRO_PRESETS,
  INTRO_TEMPLATES,
  createDefaultIntroProject,
  type IntroTemplateMeta,
} from '../../data/introTemplates';
import { renderIntroFrame } from '../../engine/intro/introRenderer';
import type { IntroPresetId, IntroTemplateId } from '../../types/intro';

interface LiveTemplateThumbProps {
  meta: IntroTemplateMeta;
  username: string;
}

const LiveTemplateThumb: React.FC<LiveTemplateThumbProps> = ({
  meta,
  username,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const previewProject = createDefaultIntroProject(meta.id, meta.name);
    previewProject.branding.username = username || 'DARKKINGGAMING';
    previewProject.texts.mainTitle.text = username || 'DARKKINGGAMING';

    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const elapsed = ((now - start) / 1000) % 4.5;
      renderIntroFrame(ctx, 320, 180, previewProject, elapsed, {
        logoImage: null,
        profileImage: null,
        bgImage: null,
        bgVideo: null,
      });
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [meta.id, meta.name, username]);

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={180}
      className="w-full h-full object-cover checkerboard-backdrop-sm"
    />
  );
};

interface IntroTemplateGalleryProps {
  selectedTemplateId: IntroTemplateId;
  username: string;
  onSelectTemplate: (id: IntroTemplateId) => void;
  onApplyPreset: (id: IntroPresetId) => void;
}

export const IntroTemplateGallery: React.FC<IntroTemplateGalleryProps> = ({
  selectedTemplateId,
  username,
  onSelectTemplate,
  onApplyPreset,
}) => {
  return (
    <div className="space-y-6">
      {/* Ready-to-use Editable Presets */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
          <Wand2 className="h-4 w-4 text-[#53FC18]" />
          <span>Ready-to-Use Editable Presets</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {INTRO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyPreset(preset.id)}
              data-testid={`intro-preset-${preset.id}`}
              className="text-left rounded-xl bg-[#0F1317] border border-white/10 p-3.5 hover:border-[#53FC18]/60 transition group cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-extrabold text-white group-hover:text-[#53FC18] transition">
                  {preset.name}
                </span>
                <span className="rounded-full bg-[#53FC18]/15 border border-[#53FC18]/30 px-2 py-0.5 text-[10px] font-bold text-[#53FC18]">
                  {preset.badge}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {preset.description}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* 12 Animated Templates */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
          <Sparkles className="h-4 w-4 text-[#53FC18]" />
          <span>Gaming Intro Templates ({INTRO_TEMPLATES.length})</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {INTRO_TEMPLATES.map((tpl) => {
            const active = selectedTemplateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onSelectTemplate(tpl.id)}
                data-testid={`intro-template-${tpl.id}`}
                className={`group text-left rounded-xl overflow-hidden border transition cursor-pointer ${
                  active
                    ? 'bg-[#18211A] border-[#53FC18] shadow-[0_0_20px_rgba(83,252,24,0.2)]'
                    : 'bg-[#0F1317] border-white/10 hover:border-white/30'
                }`}
              >
                <div className="relative aspect-video w-full overflow-hidden bg-black">
                  <LiveTemplateThumb meta={tpl} username={username} />
                  <span className="absolute top-2 left-2 rounded-md bg-black/75 border border-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-200">
                    {tpl.category}
                  </span>
                  {active && (
                    <span className="absolute top-2 right-2 h-6 w-6 rounded-full bg-[#53FC18] text-[#090B0D] flex items-center justify-center shadow">
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className="p-3">
                  <div className="text-xs font-bold text-white group-hover:text-[#53FC18] transition">
                    {tpl.name}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                    {tpl.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
