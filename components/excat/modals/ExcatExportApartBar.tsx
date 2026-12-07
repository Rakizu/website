// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import type { Tick } from '@/lib/excat/core/ticks';
import type { ExcatDocument } from '@/lib/excat/core/types';
import { captureFrameStill, encodeStereoWav16, exportCaptionTrackSubtitle } from '@/lib/excat/export/export-apart';
import type { ExcatMessages } from '@/lib/excat/i18n/index';
import { collectAudioClipSpecs, mixAudioBuffersOffline } from '@/lib/excat/media/audio-graph';
import type { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { triggerBlobDownload } from '@/hooks/excat/session-helpers';

interface ExcatExportApartBarProps {
  readonly doc: ExcatDocument;
  readonly cleanName: string;
  readonly durSec: number;
  readonly playhead: Tick;
  readonly framePool: MediaFramePool;
  readonly pcmMap: Map<string, Float32Array>;
  readonly t: ExcatMessages;
}

export function ExcatExportApartBar({
  doc,
  cleanName,
  durSec,
  playhead,
  framePool,
  pcmMap,
  t,
}: ExcatExportApartBarProps) {
  const handleExportWav = () => {
    const pcmObj: Record<string, Float32Array> = Object.fromEntries(pcmMap.entries());
    const mixed = mixAudioBuffersOffline(collectAudioClipSpecs(doc), pcmObj, Math.max(0.5, durSec), 48_000);
    const wavBytes = encodeStereoWav16(mixed.left, mixed.right, 48_000);
    const copy = new Uint8Array(wavBytes.byteLength);
    copy.set(wavBytes);
    triggerBlobDownload(new Blob([copy], { type: 'audio/wav' }), `${cleanName}.wav`);
  };

  const handleExportSub = (fmt: 'srt' | 'vtt') => {
    const text = exportCaptionTrackSubtitle(doc, fmt);
    triggerBlobDownload(new Blob([text], { type: 'text/plain;charset=utf-8' }), `${cleanName}.${fmt}`);
  };

  const handleExportCover = async () => {
    const blob = await captureFrameStill(doc, framePool, playhead, 'image/png');
    if (blob) triggerBlobDownload(blob, `${cleanName}-cover.png`);
  };

  return (
    <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-1.5">
      <span className="text-[11px] font-semibold text-[#A1A1AA]">{t.modals.exportApartLabel}</span>
      <div className="flex gap-1.5">
        <button type="button" onClick={handleExportWav} className="h-7 px-2 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] text-white font-semibold cursor-pointer">WAV</button>
        <button type="button" onClick={() => handleExportSub('srt')} className="h-7 px-2 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] text-white font-semibold cursor-pointer">SRT</button>
        <button type="button" onClick={() => handleExportSub('vtt')} className="h-7 px-2 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] text-white font-semibold cursor-pointer">VTT</button>
        <button type="button" onClick={() => { void handleExportCover(); }} className="h-7 px-2 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] text-white font-semibold cursor-pointer">PNG</button>
      </div>
    </div>
  );
}
