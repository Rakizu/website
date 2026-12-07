import React, { useSyncExternalStore } from 'react';
import { AlertCircle } from 'lucide-react';
import { getSyncDeviceNotice } from '@/lib/studio/ai/device-runtime';
import type { BackgroundSpec, BgEngineQuality } from '@/lib/studio/core/types';
import type { BgRemovalStatus } from '@/hooks/studio/useBackgroundRemoval';
import { CheckerboardSplitPreview } from '../StudioIcons';
import { CutoutBackgroundSwatches } from './CutoutBackgroundSwatches';
import { CutoutRefineControls } from './CutoutRefineControls';

interface CutoutBgPanelProps {
  background: BackgroundSpec;
  hasCutout: boolean;
  aiStatus: BgRemovalStatus;
  aiError: string | null;
  activeEngineUsed: BgEngineQuality;
  fallbackReason: string | null;
  maskBrushMode: 'erase' | 'restore' | null;
  maskBrushRadius: number;
  wandPickActive: boolean;
  onSetBrushMode: (mode: 'erase' | 'restore' | null) => void;
  onSetBrushRadius: (r: number) => void;
  onToggleWandPick: (active: boolean) => void;
  onRunCutout: () => void;
  onRestoreOriginal: () => void;
  onChangeBg: (patch: Partial<BackgroundSpec>) => void;
}

const subscribeNoop = () => () => {};

const ENGINE_OPTIONS: readonly {
  id: BgEngineQuality;
  label: string;
  hint: string;
  defaultCrispness: number;
}[] = [
  { id: 'cloud', label: 'Cloud HD', hint: 'Server GPU Cloudinary HD (Stabil & Semua HP)', defaultCrispness: 0 },
  { id: 'fast', label: 'AI Lokal', hint: 'ISNet FP16 Gratis Tanpa Kuota', defaultCrispness: 45 },
  { id: 'classic', label: 'Klasik', hint: 'Magic Wand Tanpa AI (Logo & Polos)', defaultCrispness: 45 },
];

const ENGINE_BADGES: Record<BgEngineQuality, string> = {
  cloud: 'Engine aktif: Cloud HD (Cloudinary AI GPU)',
  fast: 'Engine aktif: AI Lokal (ISNet FP16 Tanpa Kuota)',
  classic: 'Engine aktif: Klasik Magic Wand (Instan Tanpa AI)',
};

export function CutoutBgPanel({
  background,
  hasCutout,
  aiStatus,
  aiError,
  activeEngineUsed,
  fallbackReason,
  maskBrushMode,
  maskBrushRadius,
  wandPickActive,
  onSetBrushMode,
  onSetBrushRadius,
  onToggleWandPick,
  onRunCutout,
  onRestoreOriginal,
  onChangeBg,
}: CutoutBgPanelProps) {
  const isOriginal = background.mode === 'original' || !hasCutout;
  const activeHint = ENGINE_OPTIONS.find((o) => o.id === background.engineQuality)?.hint || '';
  const deviceNotice = useSyncExternalStore(subscribeNoop, getSyncDeviceNotice, () => null);

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#4D5B7C]">
          1. Hapus &amp; Ganti Latar
        </h3>

        <div className="grid grid-cols-3 gap-1.5">
          {ENGINE_OPTIONS.map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => onChangeBg({ engineQuality: mode.id, edgeCrispness: mode.defaultCrispness })}
              aria-pressed={background.engineQuality === mode.id}
              className={`py-2 px-2 rounded-lg border text-xs font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                background.engineQuality === mode.id
                  ? 'bg-[#0B1E4D] text-white border-[#0B1E4D]'
                  : 'bg-[#FDFCFA] text-[#4D5B7C] border-[#0B1E4D]/15 hover:text-[#141D33]'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onRunCutout}
          disabled={aiStatus === 'running'}
          className="w-full p-3 rounded-xl border-2 border-[#1B45B4] bg-[#F8F7F4] hover:bg-[#E6EAF2] text-left flex items-center gap-3 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
        >
          <CheckerboardSplitPreview />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-[#0B1E4D]">
              {hasCutout ? 'Proses Ulang Hapus BG' : 'Hapus Background'}
            </div>
            <div className="text-[11px] text-[#4D5B7C]">{activeHint}</div>
          </div>
        </button>

        {deviceNotice && background.engineQuality === 'fast' && (
          <div className="p-2.5 rounded-lg bg-[#F8F7F4] border border-[#0B1E4D]/12 text-xs text-[#4D5B7C]">
            Di HP/tablet, pilih mode <strong>Cloud HD</strong> agar lebih ringan dan stabil.
          </div>
        )}

        {hasCutout && (
          <div className="px-3 py-2 rounded-lg bg-[#E6EAF2]/70 border border-[#0B1E4D]/10 text-xs font-medium text-[#0B1E4D]">
            {ENGINE_BADGES[activeEngineUsed]}
          </div>
        )}

        {fallbackReason && (
          <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
            {fallbackReason}
          </div>
        )}

        {aiError && (
          <div role="alert" className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
            <span>{aiError}</span>
          </div>
        )}
      </div>

      {hasCutout && (
        <>
          <CutoutBackgroundSwatches
            background={background}
            isOriginal={isOriginal}
            onRestoreOriginal={onRestoreOriginal}
            onChangeBg={onChangeBg}
          />
          <CutoutRefineControls
            background={background}
            activeEngineUsed={activeEngineUsed}
            maskBrushMode={maskBrushMode}
            maskBrushRadius={maskBrushRadius}
            wandPickActive={wandPickActive}
            onSetBrushMode={onSetBrushMode}
            onSetBrushRadius={onSetBrushRadius}
            onToggleWandPick={onToggleWandPick}
            onChangeBg={onChangeBg}
          />
        </>
      )}
    </div>
  );
}
