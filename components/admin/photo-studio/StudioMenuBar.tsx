import React, { useState } from 'react';
import {
  Check,
  Download,
  Eye,
  HelpCircle,
  Loader2,
  Redo2,
  RotateCcw,
  Undo2,
  X,
} from 'lucide-react';
import { StudioGuidePopover } from './StudioGuidePopover';

interface StudioMenuBarProps {
  profileLabel: string;
  defaultAspectLabel: string;
  canUndo: boolean;
  canRedo: boolean;
  isComparing: boolean;
  isSaving: boolean;
  isBusy: boolean;
  mode: 'modal' | 'standalone';
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onCompareStart: () => void;
  onCompareEnd: () => void;
  onDownload: () => void;
  onSave: () => void;
  onCancel?: () => void;
}

export function StudioMenuBar({
  profileLabel,
  defaultAspectLabel,
  canUndo,
  canRedo,
  isComparing,
  isSaving,
  isBusy,
  mode,
  onUndo,
  onRedo,
  onReset,
  onCompareStart,
  onCompareEnd,
  onDownload,
  onSave,
  onCancel,
}: StudioMenuBarProps) {
  const [guideOpen, setGuideOpen] = useState(false);

  return (
    <header className="relative flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#FDFCFA] border-b border-[#0B1E4D]/12 text-[#141D33]">
      <div className="flex items-center gap-2.5 min-w-0">
        {mode === 'modal' && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup studio foto"
            className="w-9 h-9 rounded-lg border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-[#0B1E4D] truncate">
            Studio Foto: {profileLabel}
          </h2>
          <p className="text-xs text-[#4D5B7C] truncate">
            Rekomendasi: {defaultAspectLabel} · Standar WebP
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo || isBusy}
          title="Urungkan (Ctrl+Z)"
          aria-label="Urungkan perubahan"
          className="min-h-9 px-2.5 rounded-lg border border-[#0B1E4D]/15 bg-[#FDFCFA] hover:bg-[#E6EAF2] text-xs font-semibold text-[#141D33] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
        >
          <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Undo</span>
        </button>

        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo || isBusy}
          title="Ulangi (Ctrl+Shift+Z)"
          aria-label="Ulangi perubahan"
          className="min-h-9 px-2.5 rounded-lg border border-[#0B1E4D]/15 bg-[#FDFCFA] hover:bg-[#E6EAF2] text-xs font-semibold text-[#141D33] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
        >
          <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Redo</span>
        </button>

        <button
          type="button"
          onClick={onReset}
          disabled={isBusy}
          title="Kembalikan ke foto asli"
          className="min-h-9 px-2.5 rounded-lg border border-[#0B1E4D]/15 bg-[#FDFCFA] hover:bg-[#E6EAF2] text-xs font-semibold text-[#4D5B7C] hover:text-[#141D33] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden md:inline">Reset Asli</span>
        </button>

        <button
          type="button"
          onPointerDown={onCompareStart}
          onPointerUp={onCompareEnd}
          onPointerLeave={onCompareEnd}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onCompareStart();
          }}
          onKeyUp={onCompareEnd}
          aria-pressed={isComparing}
          title="Tahan untuk melihat foto asli (atau tahan tombol Spasi)"
          className={`min-h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
            isComparing
              ? 'bg-[#0B1E4D] text-white border-[#0B1E4D]'
              : 'bg-[#F8F7F4] text-[#141D33] border-[#0B1E4D]/20 hover:bg-[#E6EAF2]'
          }`}
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Lihat Asli</span>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setGuideOpen((v) => !v)}
            aria-expanded={guideOpen}
            aria-label="Panduan penggunaan studio foto"
            className="min-h-9 px-2.5 rounded-lg border border-[#0B1E4D]/15 bg-[#FDFCFA] hover:bg-[#E6EAF2] text-xs font-semibold text-[#141D33] inline-flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#1B45B4]" aria-hidden="true" />
            <span className="hidden lg:inline">Panduan</span>
          </button>
          <StudioGuidePopover open={guideOpen} onClose={() => setGuideOpen(false)} />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onDownload}
          disabled={isBusy || isSaving}
          className="min-h-9 px-3 rounded-lg border border-[#0B1E4D]/20 bg-[#FDFCFA] hover:bg-[#E6EAF2] text-xs font-semibold text-[#141D33] inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Unduh</span>
        </button>

        <button
          type="button"
          onClick={onSave}
          disabled={isBusy || isSaving}
          className="min-h-9 px-4 rounded-lg bg-[#1B45B4] hover:bg-[#1C429E] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#0B1E4D] focus-visible:outline-offset-2"
        >
          {isSaving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{isSaving ? 'Mengunggah...' : 'Simpan ke CMS'}</span>
        </button>
      </div>
    </header>
  );
}
