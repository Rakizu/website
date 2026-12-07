'use client';

import React from 'react';
import { ChevronDown, ChevronUp, FolderOpen, ImagePlus, PanelLeft, Scissors } from 'lucide-react';
import type { CmsMediaDomain } from '@/lib/cloudinary/naming';
import { openAdminNavDrawer } from '@/components/admin/nav/AdminShell';

interface StudioTopNavControlsProps {
  tab: 'editor' | 'library';
  hasSource: boolean;
  domain: CmsMediaDomain;
  entitySlug: string;
  targetOpen: boolean;
  onSelectTab: (tab: 'editor' | 'library') => void;
  onToggleTarget: () => void;
  onPickFile: () => void;
}

export function StudioTopNavControls({
  tab,
  hasSource,
  domain,
  entitySlug,
  targetOpen,
  onSelectTab,
  onToggleTarget,
  onPickFile,
}: StudioTopNavControlsProps) {
  return (
    <div className="flex items-center gap-1.5 min-w-0">
      <button
        type="button"
        onClick={openAdminNavDrawer}
        aria-label="Buka panel navigasi admin"
        title="Panel Navigasi Admin"
        className="h-8 px-2 rounded-md border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-xs font-bold text-[#0B1E4D] inline-flex items-center gap-1.5 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
      >
        <PanelLeft className="w-4 h-4" aria-hidden="true" />
        <span className="hidden xl:inline">Menu</span>
      </button>

      <span aria-hidden="true" className="w-px h-4 bg-[#0B1E4D]/15 shrink-0" />

      <div className="inline-flex rounded-md border border-[#0B1E4D]/15 bg-[#F8F7F4] p-0.5 gap-0.5 shrink-0">
        <button
          type="button"
          onClick={() => onSelectTab('editor')}
          aria-pressed={tab === 'editor'}
          className={`h-7 px-2 rounded text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
            tab === 'editor' ? 'bg-[#0B1E4D] text-white' : 'text-[#4D5B7C] hover:text-[#141D33]'
          }`}
        >
          <Scissors className="w-3 h-3" aria-hidden="true" />
          <span>Editor</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('library')}
          aria-pressed={tab === 'library'}
          className={`h-7 px-2 rounded text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
            tab === 'library' ? 'bg-[#0B1E4D] text-white' : 'text-[#4D5B7C] hover:text-[#141D33]'
          }`}
        >
          <FolderOpen className="w-3 h-3" aria-hidden="true" />
          <span>Pustaka</span>
        </button>
      </div>

      {tab === 'editor' && (
        <>
          <button
            type="button"
            onClick={onToggleTarget}
            aria-expanded={targetOpen}
            title="Atur target folder & penamaan CMS"
            className="hidden sm:inline-flex h-8 px-2 rounded-md border border-[#0B1E4D]/12 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-[#141D33] items-center gap-1 min-w-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
          >
            <span className="max-w-[120px] sm:max-w-[160px] truncate font-mono text-[11px] font-semibold">
              {domain}/{entitySlug}
            </span>
            {targetOpen ? <ChevronUp className="w-3 h-3 shrink-0" aria-hidden="true" /> : <ChevronDown className="w-3 h-3 shrink-0" aria-hidden="true" />}
          </button>

          {hasSource && (
            <button
              type="button"
              onClick={onPickFile}
              title="Ganti foto dari perangkat"
              aria-label="Ganti foto dari perangkat"
              className="h-8 px-2 rounded-md border border-[#0B1E4D]/15 bg-[#FDFCFA] hover:bg-[#E6EAF2] text-xs font-semibold text-[#1B45B4] inline-flex items-center gap-1 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
            >
              <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Ganti</span>
            </button>
          )}
        </>
      )}
    </div>
  );
}
