// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import {
  CONTAINER_CODECS,
  EXPORT_FPS_OPTIONS,
  RESOLUTION_PRESETS,
  type ExportContainer,
  type ExportQualityPreset,
  type ExportRateMode,
  type ExportVideoCodec,
} from '@/lib/excat/export/export-capabilities';
import type { ExcatMessages } from '@/lib/excat/i18n/index';

interface ExcatExportSettingsGridProps {
  readonly longSide: number;
  readonly fpsIdx: number;
  readonly container: ExportContainer;
  readonly codec: ExportVideoCodec;
  readonly quality: ExportQualityPreset;
  readonly rateMode: ExportRateMode;
  readonly bitrateMbps: number;
  readonly includeAudio: boolean;
  readonly supported: Record<ExportVideoCodec, boolean> | null;
  readonly t: ExcatMessages;
  readonly onLongSide: (v: number) => void;
  readonly onFpsIdx: (v: number) => void;
  readonly onContainer: (c: ExportContainer) => void;
  readonly onCodec: (c: ExportVideoCodec) => void;
  readonly onQuality: (q: ExportQualityPreset) => void;
  readonly onRateMode: (r: ExportRateMode) => void;
  readonly onBitrateMbps: (b: number) => void;
  readonly onIncludeAudio: (v: boolean) => void;
}

export function ExcatExportSettingsGrid({
  longSide, fpsIdx, container, codec, quality, rateMode, bitrateMbps, includeAudio,
  supported, t, onLongSide, onFpsIdx, onContainer, onCodec, onQuality, onRateMode, onBitrateMbps, onIncludeAudio,
}: ExcatExportSettingsGridProps) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <label className="space-y-1">
        <span className="font-semibold text-[#A1A1AA]">{t.modals.resolutionLabel}</span>
        <select value={longSide} onChange={(e) => onLongSide(Number(e.target.value))} className="w-full h-8 px-2 rounded border border-white/12 bg-[#202026] text-white font-semibold">
          {RESOLUTION_PRESETS.map((r) => <option key={r.longSide} value={r.longSide}>{r.label}</option>)}
        </select>
      </label>
      <label className="space-y-1">
        <span className="font-semibold text-[#A1A1AA]">{t.inspector.fpsLabel}</span>
        <select value={fpsIdx} onChange={(e) => onFpsIdx(Number(e.target.value))} className="w-full h-8 px-2 rounded border border-white/12 bg-[#202026] text-white font-semibold">
          {EXPORT_FPS_OPTIONS.map((f, i) => <option key={f.label} value={i}>{f.label}</option>)}
        </select>
      </label>
      <label className="space-y-1">
        <span className="font-semibold text-[#A1A1AA]">{t.modals.formatLabel}</span>
        <select value={container} onChange={(e) => onContainer(e.target.value as ExportContainer)} className="w-full h-8 px-2 rounded border border-white/12 bg-[#202026] text-white font-semibold uppercase">
          <option value="mp4">MP4</option><option value="mov">MOV</option><option value="webm">WebM</option>
        </select>
      </label>
      <label className="space-y-1">
        <span className="font-semibold text-[#A1A1AA]">{t.modals.codecLabel}</span>
        <select value={codec} onChange={(e) => onCodec(e.target.value as ExportVideoCodec)} className="w-full h-8 px-2 rounded border border-white/12 bg-[#202026] text-white font-semibold uppercase">
          {CONTAINER_CODECS[container].map((c) => <option key={c} value={c}>{c.toUpperCase()} {supported && !supported[c] ? t.modals.checkBrowserTag : ''}</option>)}
        </select>
      </label>
      <label className="space-y-1">
        <span className="font-semibold text-[#A1A1AA]">{t.modals.qualityLabel}</span>
        <select value={rateMode === 'cbr' ? 'cbr' : quality} onChange={(e) => { if (e.target.value === 'cbr') onRateMode('cbr'); else { onRateMode('vbr'); onQuality(e.target.value as ExportQualityPreset); } }} className="w-full h-8 px-2 rounded border border-white/12 bg-[#202026] text-white font-semibold">
          <option value="draft">{t.modals.qualityDraft}</option><option value="standard">{t.modals.qualityStd}</option><option value="high">{t.modals.qualityHigh}</option><option value="master">{t.modals.qualityMaster}</option><option value="cbr">{t.modals.qualityCbr}</option>
        </select>
      </label>
      {rateMode === 'cbr' ? (
        <label className="space-y-1">
          <span className="font-semibold text-[#A1A1AA]">{t.modals.bitrateLabel}</span>
          <input type="number" min={1} max={80} value={bitrateMbps} onChange={(e) => onBitrateMbps(Math.max(1, Number(e.target.value) || 10))} className="w-full h-8 px-2 rounded border border-white/12 bg-[#202026] text-white font-mono" />
        </label>
      ) : (
        <label className="flex items-end pb-1.5 gap-2 font-medium text-[#E4E4E7] cursor-pointer">
          <input type="checkbox" checked={includeAudio} onChange={(e) => onIncludeAudio(e.target.checked)} className="accent-[#00D4DA]" />
          <span>{t.modals.includeAudioLabel}</span>
        </label>
      )}
    </div>
  );
}
