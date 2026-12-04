import React from 'react';
import {
  CheckCircle2,
  Download,
  FileArchive,
  Film,
  History,
  Image as ImageIcon,
  Layers,
  Trash2,
} from 'lucide-react';
import { getTemplateMetadata } from '../data/templates';
import { formatBytes } from '../utils/imageUtils';
import type { ExportFormat, ExportHistoryItem } from '../types/overlay';

interface ExportHistoryPageProps {
  history: ExportHistoryItem[];
  onClearHistory: () => void;
  onGoToStudioExport: () => void;
}

function FormatIcon({ format }: { format: ExportFormat }) {
  switch (format) {
    case 'webm':
      return <Film className="h-4 w-4 text-[#53FC18]" />;
    case 'png-sequence':
      return <FileArchive className="h-4 w-4 text-sky-400" />;
    case 'gif':
      return <Layers className="h-4 w-4 text-amber-400" />;
    case 'png':
      return <ImageIcon className="h-4 w-4 text-emerald-400" />;
  }
}

export const ExportHistoryPage: React.FC<ExportHistoryPageProps> = ({
  history,
  onClearHistory,
  onGoToStudioExport,
}) => {
  const triggerDownload = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Export History
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Recent overlay renders generated locally in your browser. Session exports can be re-downloaded directly below.
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 border border-white/10 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-red-300 hover:border-red-500/40 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="rounded-2xl bg-[#14191D] border border-dashed border-white/15 p-10 text-center space-y-3">
          <History className="h-9 w-9 text-slate-500 mx-auto" />
          <h3 className="text-sm font-bold text-white">No exports rendered yet</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Head to the Dashboard Export tab to generate your first transparent VP9 WebM or PNG Sequence overlay.
          </p>
          <button
            type="button"
            onClick={onGoToStudioExport}
            className="rounded-xl bg-[#53FC18] px-4 py-2 text-xs font-extrabold text-[#090B0D] hover:bg-[#66ff30] cursor-pointer"
          >
            Go to Export Studio
          </button>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#14191D] border border-white/10 overflow-hidden">
          <div className="divide-y divide-white/10">
            {history.map((item) => {
              const template = getTemplateMetadata(item.templateId);
              return (
                <div
                  key={item.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.02]"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="h-10 w-10 shrink-0 rounded-xl bg-[#0F1317] border border-white/10 flex items-center justify-center">
                      <FormatIcon format={item.format} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-white truncate">
                          {item.filename}
                        </span>
                        {item.alphaVerified && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#53FC18]/15 border border-[#53FC18]/35 px-2 py-0.5 text-[10px] font-bold text-[#53FC18]">
                            <CheckCircle2 className="h-3 w-3" />
                            Alpha Verified
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {template.name} • {item.width}×{item.height} @ {item.fps}fps •{' '}
                        {formatBytes(item.fileSizeBytes)} • {item.engineUsed}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-[11px] text-slate-500">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                    {item.downloadUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          triggerDownload(item.downloadUrl!, item.filename)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#53FC18] px-3 py-1.5 text-xs font-extrabold text-[#090B0D] hover:bg-[#66ff30] cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onGoToStudioExport}
                        className="rounded-xl bg-white/5 border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                      >
                        Re-render
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
