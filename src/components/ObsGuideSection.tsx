import React from 'react';
import { CheckCircle2, MonitorPlay, Radio, Tv } from 'lucide-react';

const OBS_STEPS = [
  'Download your Transparent WebM (VP9 Alpha) overlay from the Export tab.',
  'Open OBS Studio and select your active live scene.',
  'In the Sources dock, click + and choose Media Source.',
  'Click Browse and select your downloaded .webm file.',
  'Enable "Loop" if you want continuous looping (or leave unchecked for one-shot alerts).',
  'Move the Media Source above your Gameplay / Display Capture source in the Sources list.',
  'Drag the corner handles in the OBS canvas to resize and position your Kick banner.',
];

export const ObsGuideSection: React.FC = () => {
  return (
    <section
      id="obs-guide"
      className="rounded-2xl bg-[#14191D] border border-white/10 p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#53FC18]/15 border border-[#53FC18]/40">
            <MonitorPlay className="h-5 w-5 text-[#53FC18]" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              OBS Studio Transparent Overlay Guide
            </h2>
            <p className="text-xs text-slate-400">
              How to float your exported WebM directly above gameplay with zero black box
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#53FC18]/15 border border-[#53FC18]/35 px-3 py-1 text-[11px] font-bold text-[#53FC18]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          OBS 28+ / Streamlabs Native Alpha
        </span>
      </div>

      {/* 7-Step Walkthrough */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {OBS_STEPS.map((step, index) => (
          <div
            key={index}
            className="flex items-start gap-3 rounded-xl bg-[#0F1317] border border-white/10 p-3.5"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#53FC18] text-xs font-extrabold text-[#090B0D]">
              {index + 1}
            </span>
            <p className="text-xs leading-relaxed text-slate-200">{step}</p>
          </div>
        ))}
      </div>

      {/* Recommended Platform Settings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
        <div className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#53FC18]">
            <Radio className="h-4 w-4" />
            <span>Recommended for Kick Streaming</span>
          </div>
          <ul className="space-y-1 text-xs text-slate-300">
            <li>• Canvas & Export: 1920 × 1080 @ 60 FPS (VP9 Alpha WebM)</li>
            <li>• OBS Color Format: NV12 / Color Space: Rec. 709</li>
            <li>• Media Source: Check &ldquo;Restart playback when source becomes active&rdquo;</li>
            <li>• Bitrate headroom: 8,000 kbps CBR (Kick 1080p60)</li>
          </ul>
        </div>

        <div className="rounded-xl bg-[#0F1317] border border-white/10 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-sky-400">
            <Tv className="h-4 w-4" />
            <span>Recommended for YouTube & Multi-Stream</span>
          </div>
          <ul className="space-y-1 text-xs text-slate-300">
            <li>• Canvas & Export: 1920 × 1080 @ 60 FPS or 1080 × 1080 Corner Card</li>
            <li>• Hardware Decoding: Leave unchecked in OBS Media Source if alpha glitches on older GPUs</li>
            <li>• Backup Workflow: PNG Sequence (.zip) imports cleanly into Premiere, DaVinci, or OBS Slideshow</li>
          </ul>
        </div>
      </div>
    </section>
  );
};
