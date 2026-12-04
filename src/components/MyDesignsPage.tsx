import React, { useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  FolderHeart,
  FolderOpen,
  Plus,
  Trash2,
} from 'lucide-react';
import { getTemplateMetadata } from '../data/templates';
import { formatFollowerNumber } from '../utils/imageUtils';
import type { OverlayProject } from '../types/overlay';

interface MyDesignsPageProps {
  currentProject: OverlayProject;
  designs: OverlayProject[];
  onSaveCurrentDesign: (customName?: string) => void;
  onOpenDesign: (design: OverlayProject) => void;
  onRenameDesign: (id: string, newName: string) => void;
  onDuplicateDesign: (id: string) => void;
  onDeleteDesign: (id: string) => void;
  onExportDesignDirect: (design: OverlayProject) => void;
}

export const MyDesignsPage: React.FC<MyDesignsPageProps> = ({
  currentProject,
  designs,
  onSaveCurrentDesign,
  onOpenDesign,
  onRenameDesign,
  onDuplicateDesign,
  onDeleteDesign,
  onExportDesignDirect,
}) => {
  const [newName, setNewName] = useState(currentProject.name);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCurrentDesign(newName.trim() || currentProject.name);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
          My Saved Designs
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          All projects and profile images stay stored locally in your browser&apos;s LocalStorage—never uploaded anywhere.
        </p>
      </div>

      {/* Save Current Project Card */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-[#14191D] border border-white/10 p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="h-10 w-10 shrink-0 rounded-xl bg-[#53FC18]/15 border border-[#53FC18]/40 flex items-center justify-center">
            <FolderHeart className="h-5 w-5 text-[#53FC18]" />
          </div>
          <div className="flex-1 min-w-0">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Save Current Studio Design
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Enter design name..."
              data-testid="save-design-name-input"
              className="w-full rounded-xl bg-[#0F1317] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#53FC18]"
            />
          </div>
        </div>
        <button
          type="submit"
          data-testid="save-design-submit-btn"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#53FC18] px-4 py-2.5 text-xs font-extrabold text-[#090B0D] hover:bg-[#66ff30] transition cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Save to My Designs</span>
        </button>
      </form>

      {/* Saved List */}
      {designs.length === 0 ? (
        <div className="rounded-2xl bg-[#14191D] border border-dashed border-white/15 p-10 text-center space-y-2">
          <FolderOpen className="h-9 w-9 text-slate-500 mx-auto" />
          <h3 className="text-sm font-bold text-white">No saved designs yet</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Customize your Kick banner in the Dashboard and click &ldquo;Save to My Designs&rdquo; above to keep reusable presets.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {designs.map((design) => {
            const template = getTemplateMetadata(design.templateId);
            const isRenaming = editingId === design.id;

            return (
              <div
                key={design.id}
                data-testid={`saved-design-card-${design.id}`}
                className="rounded-2xl bg-[#14191D] border border-white/10 p-4 flex flex-col justify-between space-y-4 hover:border-white/25 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="h-11 w-11 shrink-0 rounded-xl overflow-hidden checkerboard-backdrop-sm border border-[#53FC18]/40 flex items-center justify-center">
                        {design.profile.dataUrl ? (
                          <img
                            src={design.profile.dataUrl}
                            alt={design.username.text}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="text-xs font-extrabold text-[#53FC18]">
                            {(design.username.text || 'KX').slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        {isRenaming ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              onRenameDesign(design.id, editValue.trim() || design.name);
                              setEditingId(null);
                            }}
                            className="flex items-center gap-1"
                          >
                            <input
                              type="text"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              autoFocus
                              onBlur={() => {
                                onRenameDesign(
                                  design.id,
                                  editValue.trim() || design.name
                                );
                                setEditingId(null);
                              }}
                              className="w-full rounded-lg bg-[#090B0D] border border-[#53FC18] px-2 py-1 text-xs font-bold text-white"
                            />
                          </form>
                        ) : (
                          <h3 className="text-sm font-bold text-white truncate">
                            {design.name}
                          </h3>
                        )}
                        <p className="text-[11px] text-[#53FC18] font-medium truncate">
                          {template.name}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(design.id);
                        setEditValue(design.name);
                      }}
                      title="Rename design"
                      className="rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="rounded-xl bg-[#0F1317] border border-white/10 p-3 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Username:</span>
                      <span className="font-semibold text-white">
                        {design.username.text}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Followers:</span>
                      <span className="font-mono text-slate-200">
                        {formatFollowerNumber(
                          design.followers.count,
                          design.followers.commaFormat
                        )}{' '}
                        {design.followers.label}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Updated:</span>
                      <span className="text-slate-400">
                        {new Date(design.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenDesign(design)}
                    className="flex-1 rounded-xl bg-[#53FC18] px-3 py-2 text-xs font-extrabold text-[#090B0D] hover:bg-[#66ff30] transition cursor-pointer"
                  >
                    Open in Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => onExportDesignDirect(design)}
                    title="Export this design"
                    className="rounded-xl bg-white/5 border border-white/10 p-2 text-slate-200 hover:border-[#53FC18]/50 hover:text-[#53FC18] cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateDesign(design.id)}
                    title="Duplicate design"
                    className="rounded-xl bg-white/5 border border-white/10 p-2 text-slate-200 hover:bg-white/10 cursor-pointer"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDesign(design.id)}
                    title="Delete design"
                    className="rounded-xl bg-red-500/10 border border-red-500/25 p-2 text-red-300 hover:bg-red-500/20 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
