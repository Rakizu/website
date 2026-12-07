import React from 'react';
import { AlertCircle } from 'lucide-react';
import type { BackgroundSpec } from '@/lib/studio/core/types';
import type { BgRemovalStatus } from '@/hooks/studio/useBackgroundRemoval';
import { CheckerboardSplitPreview } from '../StudioIcons';
import { CutoutBackgroundSwatches } from './CutoutBackgroundSwatches';

interface CutoutBgPanelProps {
  background: BackgroundSpec;
  hasCutout: boolean;
  aiStatus: BgRemovalStatus;
  aiError: string | null;
  onRunCutout: () => void;
  onRestoreOriginal: () => void;
  onChangeBg: (patch: Partial<BackgroundSpec>) => void;
}

export function CutoutBgPanel({
  background,
  hasCutout,
  aiStatus,
  aiError,
  onRunCutout,
  onRestoreOriginal,
  onChangeBg,
}: CutoutBgPanelProps) {
  const isOriginal = background.mode === 'original' || !hasCutout;

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#4D5B7C] mb-2">
          1. Hapus &amp; Ganti Latar
        </h3>
        <button
          type="button"
          onClick={onRunCutout}
          disabled={aiStatus === 'running'}
          className="w-full p-2.5 rounded-xl border-2 border-[#1B45B4] bg-[#F8F7F4] hover:bg-[#E6EAF2] text-left flex items-center gap-3 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
        >
          <CheckerboardSplitPreview />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-[#0B1E4D]">
              {hasCutout ? 'Background Sudah Dihapus' : 'Hapus Background Otomatis'}
            </div>
            <div className="text-[11px] text-[#4D5B7C]">
              {hasCutout
                ? 'Pilih warna pas foto atau latar transparan di bawah'
                : '1 klik pisahkan subjek dari latar belakang'}
            </div>
          </div>
        </button>

        {aiError && (
          <div role="alert" className="mt-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
            <span>{aiError}</span>
          </div>
        )}
      </div>

      {hasCutout && (
        <CutoutBackgroundSwatches
          background={background}
          isOriginal={isOriginal}
          onRestoreOriginal={onRestoreOriginal}
          onChangeBg={onChangeBg}
        />
      )}
    </div>
  );
}
