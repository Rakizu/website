// SPDX-License-Identifier: MIT
'use client';

import React, { useRef, useState } from 'react';
import { FolderOpen, FolderSync, Plus, Trash2, Upload, X } from 'lucide-react';
import type { CanvasFrameSpec } from '@/lib/excat/core/types';
import type { ExcatProjectManifest } from '@/lib/excat/host/project-session';
import type { ExcatMessages } from '@/lib/excat/i18n/index';

interface ExcatProjectModalProps {
  readonly open: boolean;
  readonly recents: readonly ExcatProjectManifest[];
  readonly t: ExcatMessages;
  readonly onClose: () => void;
  readonly onCreateProject: (name: string, frame: CanvasFrameSpec) => void;
  readonly onOpenProject: (id: string) => void;
  readonly onDeleteProject: (id: string) => void;
  readonly onSaveLocalFolder: () => void;
  readonly onLoadLocalFolder: () => void;
  readonly onExportZip: (includeMedia: boolean) => void;
  readonly onImportZip: (file: File) => void;
  readonly onImportCapCut: (file: File) => void;
}

const FRAME_TEMPLATES: readonly { id: string; label: string; w: number; h: number }[] = [
  { id: '16:9', label: '16:9 Full HD (1920x1080)', w: 1920, h: 1080 },
  { id: '9:16', label: '9:16 Reels / Shorts (1080x1920)', w: 1080, h: 1920 },
  { id: '1:1', label: '1:1 Square (1080x1080)', w: 1080, h: 1080 },
];

export function ExcatProjectModal(p: ExcatProjectModalProps) {
  const [name, setName] = useState('EXCat Project');
  const [tplId, setTplId] = useState('16:9');
  const zipRef = useRef<HTMLInputElement>(null);
  const ccRef = useRef<HTMLInputElement>(null);

  if (!p.open) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const tpl = FRAME_TEMPLATES.find((t) => t.id === tplId) ?? FRAME_TEMPLATES[0];
    p.onCreateProject(name.trim() || 'EXCat Project', {
      width: tpl.w, height: tpl.h, rate: { num: 30, den: 1 }, background: '#000000',
    });
    p.onClose();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={p.t.modals.projectTitle} className="fixed inset-0 z-[220] bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-xl border border-white/12 bg-[#161619] text-[#F4F4F5] shadow-2xl overflow-hidden text-xs">
        <div className="px-4 py-3 bg-[#1B1B20] border-b border-white/10 flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">{p.t.modals.projectTitle}</h2>
          <button type="button" onClick={p.onClose} aria-label={p.t.common.close} className="w-8 h-8 rounded-lg hover:bg-[#2B2B33] text-[#A1A1AA] hover:text-white inline-flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[78vh] overflow-y-auto">
          <form onSubmit={handleCreate} className="p-3 rounded-lg bg-[#202026] border border-white/10 space-y-2.5">
            <div className="font-bold text-[#00D4DA]">{p.t.modals.newProjectHeading}</div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={p.t.modals.projectNamePlaceholder} className="flex-1 h-8 px-2.5 rounded border border-white/12 bg-[#0E0E11] text-white" />
              <select value={tplId} onChange={(e) => setTplId(e.target.value)} className="h-8 px-2 rounded border border-white/12 bg-[#0E0E11] text-white font-semibold">
                {FRAME_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
              <button type="submit" className="h-8 px-3 rounded bg-[#00D4DA] hover:bg-[#24E3E8] text-[#071316] font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                <Plus className="w-3.5 h-3.5" aria-hidden="true" /><span>{p.t.common.create}</span>
              </button>
            </div>
          </form>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button type="button" onClick={p.onSaveLocalFolder} className="h-8 px-2 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
              <FolderSync className="w-3.5 h-3.5 text-[#00D4DA]" /><span>{p.t.modals.saveFolderBtn}</span>
            </button>
            <button type="button" onClick={p.onLoadLocalFolder} className="h-8 px-2 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
              <FolderOpen className="w-3.5 h-3.5 text-[#00D4DA]" /><span>{p.t.modals.openFolderBtn}</span>
            </button>
            <button type="button" onClick={() => p.onExportZip(true)} className="h-8 px-2 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] font-semibold cursor-pointer">
              {p.t.modals.exportZipBtn}
            </button>
            <button type="button" onClick={() => zipRef.current?.click()} className="h-8 px-2 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#00D4DA]" /><span>{p.t.modals.importZipBtn}</span>
            </button>
          </div>

          <button type="button" onClick={() => ccRef.current?.click()} className="w-full h-8 rounded border border-dashed border-[#00D4DA]/40 bg-[#202026] hover:bg-[#2B2B33] font-semibold text-[#00D4DA] cursor-pointer">
            {p.t.modals.importCapCutFull}
          </button>

          <input ref={zipRef} type="file" accept=".zip" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { p.onImportZip(f); p.onClose(); } e.target.value = ''; }} />
          <input ref={ccRef} type="file" accept=".json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { p.onImportCapCut(f); p.onClose(); } e.target.value = ''; }} />

          <div className="space-y-1.5">
            <div className="font-bold text-[#A1A1AA]">{p.t.modals.opfsRecentsHeading}</div>
            {p.recents.length === 0 ? (
              <p className="text-[#A1A1AA] py-3">{p.t.modals.opfsEmpty}</p>
            ) : p.recents.map((item) => (
              <div key={item.id} className="p-2.5 rounded-lg border border-white/10 bg-[#202026] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{item.name}</div>
                  <div className="text-[10px] text-[#A1A1AA]">{item.frame.width}x{item.frame.height} · {item.updatedAt.slice(0, 16).replace('T', ' ')}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" onClick={() => { p.onOpenProject(item.id); p.onClose(); }} className="h-7 px-2.5 rounded bg-[#00D4DA] text-[#071316] font-bold cursor-pointer">{p.t.common.open}</button>
                  <button type="button" onClick={() => p.onDeleteProject(item.id)} aria-label={`${p.t.common.delete} ${item.name}`} className="w-7 h-7 rounded border border-white/12 hover:bg-red-500/20 text-red-400 inline-flex items-center justify-center cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
