// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import { Download, FolderOpen, Loader2, Magnet, Redo2, Save, Undo2 } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { Sequence } from '@/lib/excat/core/types';
import type { JobProgress } from '@/lib/excat/host/job-runner';

interface ExcatTopBarProps {
  readonly leadingNavSlot?: React.ReactNode;
  readonly projectName: string;
  readonly sequence: Sequence;
  readonly dispatcher: ExcatDispatcher;
  readonly jobProgress: JobProgress | null;
  readonly onOpenProjects: () => void;
  readonly onSaveProject: () => void;
  readonly onOpenExport: () => void;
}

const ASPECT_PRESETS: readonly { readonly id: string; readonly label: string; readonly w: number; readonly h: number }[] = [
  { id: '16:9', label: '16:9', w: 1920, h: 1080 },
  { id: '9:16', label: '9:16', w: 1080, h: 1920 },
  { id: '1:1', label: '1:1', w: 1080, h: 1080 },
  { id: '4:5', label: '4:5', w: 1080, h: 1350 },
];

export function ExcatTopBar({
  leadingNavSlot,
  projectName,
  sequence,
  dispatcher,
  jobProgress,
  onOpenProjects,
  onSaveProject,
  onOpenExport,
}: ExcatTopBarProps) {
  const curAspect = `${sequence.frame.width}:${sequence.frame.height}`;

  return (
    <header className="h-11 px-2.5 bg-[#FDFCFA] border-b border-[#0B1E4D]/12 text-[#141D33] flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-1.5 min-w-0">
        {leadingNavSlot}
        <span className="px-2 py-0.5 rounded bg-[#0B1E4D] text-white text-[11px] font-bold tracking-wide shrink-0">
          EXCat
        </span>
        <button
          type="button"
          onClick={onOpenProjects}
          title="Kelola proyek lokal, folder & impor"
          className="h-8 px-2.5 rounded-md border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-xs font-semibold text-[#141D33] inline-flex items-center gap-1.5 min-w-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
        >
          <FolderOpen className="w-3.5 h-3.5 text-[#1B45B4] shrink-0" aria-hidden="true" />
          <span className="max-w-[110px] sm:max-w-[180px] truncate">{projectName}</span>
        </button>
        <button
          type="button"
          onClick={onSaveProject}
          title="Simpan ke disk browser (Ctrl+S)"
          aria-label="Simpan proyek"
          className="w-8 h-8 rounded-md border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#0B1E4D] shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
        >
          <Save className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex items-center gap-1 rounded-md border border-[#0B1E4D]/12 bg-[#F8F7F4] p-0.5 shrink-0">
        <div className="hidden md:flex items-center gap-0.5 pr-1 border-r border-[#0B1E4D]/12">
          {ASPECT_PRESETS.map((preset) => {
            const active = curAspect === `${preset.w}:${preset.h}`;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => dispatcher.dispatch({ op: 'sequenceSetFrame', frame: { width: preset.w, height: preset.h } })}
                aria-pressed={active}
                className={`h-7 px-2 rounded text-[11px] font-bold cursor-pointer ${
                  active ? 'bg-[#0B1E4D] text-white' : 'text-[#4D5B7C] hover:text-[#141D33] hover:bg-[#E6EAF2]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => dispatcher.undo()}
          disabled={!dispatcher.canUndo}
          title="Urungkan (Ctrl+Z)"
          aria-label="Undo"
          className="w-7 h-7 rounded hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => dispatcher.redo()}
          disabled={!dispatcher.canRedo}
          title="Ulangi (Ctrl+Shift+Z)"
          aria-label="Redo"
          className="w-7 h-7 rounded hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => dispatcher.dispatch({ op: 'sequenceSetLinkage', magnetic: !sequence.magnetic })}
          aria-pressed={sequence.magnetic}
          title="Timeline Magnetik (Auto-Ripple)"
          className={`h-7 px-2 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
            sequence.magnetic ? 'bg-[#C79A45] text-[#0B1E4D]' : 'text-[#4D5B7C] hover:bg-[#E6EAF2]'
          }`}
        >
          <Magnet className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Magnet</span>
        </button>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {jobProgress && (
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md bg-[#E6EAF2] border border-[#0B1E4D]/15 text-[11px] font-semibold text-[#0B1E4D]">
            <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
            <span className="max-w-[140px] truncate">{jobProgress.stage}</span>
            <span className="font-mono">{jobProgress.percent}%</span>
          </div>
        )}
        <button
          type="button"
          onClick={onOpenExport}
          className="h-8 px-3 rounded-md bg-[#1B45B4] hover:bg-[#1C429E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0B1E4D] focus-visible:outline-offset-2"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Ekspor</span>
        </button>
      </div>
    </header>
  );
}
