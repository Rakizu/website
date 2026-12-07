// SPDX-License-Identifier: MIT
'use client';

import React, { useRef, useState } from 'react';
import { FolderOpen, FolderSync, Plus, Trash2, Upload, X } from 'lucide-react';
import type { CanvasFrameSpec } from '@/lib/excat/core/types';
import type { ExcatProjectManifest } from '@/lib/excat/host/project-session';

interface ExcatProjectModalProps {
  readonly open: boolean;
  readonly recents: readonly ExcatProjectManifest[];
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
  { id: '1:1', label: '1:1 Feed Persegi (1080x1080)', w: 1080, h: 1080 },
];

export function ExcatProjectModal(p: ExcatProjectModalProps) {
  const [name, setName] = useState('Video Sekolah Baru');
  const [tplId, setTplId] = useState('16:9');
  const zipRef = useRef<HTMLInputElement>(null);
  const ccRef = useRef<HTMLInputElement>(null);

  if (!p.open) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const tpl = FRAME_TEMPLATES.find((t) => t.id === tplId) ?? FRAME_TEMPLATES[0];
    p.onCreateProject(name.trim() || 'Proyek EXCat', {
      width: tpl.w,
      height: tpl.h,
      rate: { num: 30, den: 1 },
      background: '#000000',
    });
    p.onClose();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Kelola Proyek Lokal EXCat" className="fixed inset-0 z-[220] bg-[#040A1A]/70 flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-xl border border-[#0B1E4D]/20 bg-[#FDFCFA] text-[#141D33] shadow-2xl overflow-hidden text-xs">
        <div className="px-4 py-3 bg-[#F8F7F4] border-b border-[#0B1E4D]/12 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#0B1E4D]">Proyek Lokal &amp; Sinkronisasi Perangkat</h2>
          <button type="button" onClick={p.onClose} aria-label="Tutup dialog proyek" className="w-8 h-8 rounded-lg hover:bg-[#E6EAF2] inline-flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[78vh] overflow-y-auto">
          <form onSubmit={handleCreate} className="p-3 rounded-lg bg-[#F8F7F4] border border-[#0B1E4D]/12 space-y-2.5">
            <div className="font-bold text-[#0B1E4D]">Buat Proyek Baru</div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama proyek..." className="flex-1 h-8 px-2.5 rounded border border-[#0B1E4D]/20 bg-[#FDFCFA]" />
              <select value={tplId} onChange={(e) => setTplId(e.target.value)} className="h-8 px-2 rounded border border-[#0B1E4D]/20 bg-[#FDFCFA] font-semibold">
                {FRAME_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
              <button type="submit" className="h-8 px-3 rounded bg-[#1B45B4] text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                <Plus className="w-3.5 h-3.5" aria-hidden="true" /><span>Buat</span>
              </button>
            </div>
          </form>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button type="button" onClick={p.onSaveLocalFolder} className="h-8 px-2 rounded border border-[#0B1E4D]/20 bg-[#F8F7F4] hover:bg-[#E6EAF2] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
              <FolderSync className="w-3.5 h-3.5 text-[#1B45B4]" /><span>Simpan Folder</span>
            </button>
            <button type="button" onClick={p.onLoadLocalFolder} className="h-8 px-2 rounded border border-[#0B1E4D]/20 bg-[#F8F7F4] hover:bg-[#E6EAF2] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
              <FolderOpen className="w-3.5 h-3.5 text-[#1B45B4]" /><span>Buka Folder</span>
            </button>
            <button type="button" onClick={() => p.onExportZip(true)} className="h-8 px-2 rounded border border-[#0B1E4D]/20 bg-[#F8F7F4] hover:bg-[#E6EAF2] font-semibold cursor-pointer">
              Ekspor .excat.zip
            </button>
            <button type="button" onClick={() => zipRef.current?.click()} className="h-8 px-2 rounded border border-[#0B1E4D]/20 bg-[#F8F7F4] hover:bg-[#E6EAF2] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /><span>Impor .zip</span>
            </button>
          </div>

          <button type="button" onClick={() => ccRef.current?.click()} className="w-full h-8 rounded border border-dashed border-[#0B1E4D]/25 bg-[#F8F7F4] hover:bg-[#E6EAF2] font-semibold text-[#0B1E4D] cursor-pointer">
            Impor Read-Only Draft CapCut (draft_content.json)
          </button>

          <input ref={zipRef} type="file" accept=".zip" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { p.onImportZip(f); p.onClose(); } e.target.value = ''; }} />
          <input ref={ccRef} type="file" accept=".json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { p.onImportCapCut(f); p.onClose(); } e.target.value = ''; }} />

          <div className="space-y-1.5">
            <div className="font-bold text-[#0B1E4D]">Proyek Tersimpan di Browser (OPFS Auto-Recovery)</div>
            {p.recents.length === 0 ? (
              <p className="text-[#4D5B7C] py-3">Belum ada proyek tersimpan di OPFS.</p>
            ) : p.recents.map((item) => (
              <div key={item.id} className="p-2.5 rounded-lg border border-[#0B1E4D]/12 bg-[#F8F7F4] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-[#141D33] truncate">{item.name}</div>
                  <div className="text-[10px] text-[#4D5B7C]">{item.frame.width}x{item.frame.height} · {item.updatedAt.slice(0, 16).replace('T', ' ')}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" onClick={() => { p.onOpenProject(item.id); p.onClose(); }} className="h-7 px-2.5 rounded bg-[#0B1E4D] text-white font-bold cursor-pointer">Buka</button>
                  <button type="button" onClick={() => p.onDeleteProject(item.id)} aria-label={`Hapus ${item.name}`} className="w-7 h-7 rounded border border-[#0B1E4D]/15 hover:bg-red-50 text-red-700 inline-flex items-center justify-center cursor-pointer">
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
