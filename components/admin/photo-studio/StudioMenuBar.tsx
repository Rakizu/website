import React, { useState } from 'react';
import { Check, Download, Eye, HelpCircle, Loader2, Redo2, RotateCcw, Undo2, X } from 'lucide-react';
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
  leadingSlot?: React.ReactNode;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onCompareStart: () => void;
  onCompareEnd: () => void;
  onDownload: () => void;
  onSave: () => void;
  onCancel?: () => void;
}

export function StudioMenuBar(p: StudioMenuBarProps) {
  const [guideOpen, setGuideOpen] = useState(false);

  const historyButtons = [
    { label: 'Urungkan perubahan', title: 'Urungkan (Ctrl+Z)', disabled: !p.canUndo || p.isBusy, onClick: p.onUndo, Icon: Undo2, muted: false },
    { label: 'Ulangi perubahan', title: 'Ulangi (Ctrl+Shift+Z)', disabled: !p.canRedo || p.isBusy, onClick: p.onRedo, Icon: Redo2, muted: false },
    { label: 'Reset ke foto asli', title: 'Kembalikan ke foto asli', disabled: p.isBusy, onClick: p.onReset, Icon: RotateCcw, muted: true },
  ] as const;

  return (
    <header className="relative min-h-11 px-2.5 py-1 bg-[#FDFCFA] border-b border-[#0B1E4D]/12 text-[#141D33] flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        {p.leadingSlot ? p.leadingSlot : (
          <>
            {p.mode === 'modal' && p.onCancel && (
              <button
                type="button"
                onClick={p.onCancel}
                aria-label="Tutup studio foto"
                className="w-8 h-8 rounded-md border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-xs sm:text-sm font-bold text-[#0B1E4D] truncate">{p.profileLabel}</h2>
              <span className="hidden md:inline-block px-1.5 py-0.5 rounded bg-[#E6EAF2] text-[10px] font-semibold text-[#4D5B7C] shrink-0">
                {p.defaultAspectLabel} · WebP
              </span>
            </div>
          </>
        )}
      </div>

      <div className="flex items-center gap-0.5 rounded-md border border-[#0B1E4D]/12 bg-[#F8F7F4] p-0.5 shrink-0">
        {historyButtons.map((btn) => {
          const Icon = btn.Icon;
          return (
            <button
              key={btn.label}
              type="button"
              onClick={btn.onClick}
              disabled={btn.disabled}
              title={btn.title}
              aria-label={btn.label}
              className={`w-7 h-7 rounded hover:bg-[#E6EAF2] inline-flex items-center justify-center disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                btn.muted ? 'text-[#4D5B7C] hover:text-[#141D33]' : 'text-[#141D33]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          );
        })}

        <span aria-hidden="true" className="w-px h-4 bg-[#0B1E4D]/15 mx-0.5" />

        <button
          type="button"
          onPointerDown={p.onCompareStart}
          onPointerUp={p.onCompareEnd}
          onPointerLeave={p.onCompareEnd}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') p.onCompareStart(); }}
          onKeyUp={p.onCompareEnd}
          aria-pressed={p.isComparing}
          title="Tahan untuk melihat foto asli (atau tahan tombol Spasi)"
          className={`h-7 px-2 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
            p.isComparing ? 'bg-[#0B1E4D] text-white' : 'text-[#141D33] hover:bg-[#E6EAF2]'
          }`}
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Asli</span>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setGuideOpen((v) => !v)}
            aria-expanded={guideOpen}
            aria-label="Panduan penggunaan studio foto"
            title="Panduan Studio"
            className="w-7 h-7 rounded hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#1B45B4] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
          >
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <StudioGuidePopover open={guideOpen} onClose={() => setGuideOpen(false)} />
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={p.onDownload}
          disabled={p.isBusy || p.isSaving}
          title="Unduh hasil olahan"
          className="h-8 px-2.5 rounded-md border border-[#0B1E4D]/20 bg-[#FDFCFA] hover:bg-[#E6EAF2] text-xs font-semibold text-[#141D33] inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden md:inline">Unduh</span>
        </button>

        <button
          type="button"
          onClick={p.onSave}
          disabled={p.isBusy || p.isSaving}
          className="h-8 px-3 rounded-md bg-[#1B45B4] hover:bg-[#1C429E] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#0B1E4D] focus-visible:outline-offset-2"
        >
          {p.isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Check className="w-3.5 h-3.5" aria-hidden="true" />}
          <span className="xl:hidden">{p.isSaving ? 'Mengunggah...' : 'Simpan'}</span>
          <span className="hidden xl:inline">{p.isSaving ? 'Mengunggah...' : 'Simpan ke CMS'}</span>
        </button>
      </div>
    </header>
  );
}
