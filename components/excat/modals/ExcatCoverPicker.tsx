// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useState } from 'react';
import { ticksToSeconds, type Tick } from '@/lib/excat/core/ticks';
import type { ExcatDocument } from '@/lib/excat/core/types';
import { captureFrameStill } from '@/lib/excat/export/export-apart';
import type { ExportColorDepth, ExportHdrTransfer } from '@/lib/excat/export/export-capabilities';
import type { ExcatLocale } from '@/lib/excat/i18n/index';
import type { MediaFramePool } from '@/lib/excat/media/frame-decoder';

interface ExcatCoverPickerProps {
  readonly doc: ExcatDocument;
  readonly framePool: MediaFramePool;
  readonly durSec: number;
  readonly initialTick: Tick;
  readonly colorDepth: ExportColorDepth;
  readonly hdrTransfer: ExportHdrTransfer;
  readonly hdr10Supported: boolean;
  readonly locale: ExcatLocale;
  readonly onChangeColorDepth: (d: ExportColorDepth) => void;
  readonly onChangeHdrTransfer: (h: ExportHdrTransfer) => void;
}

export function ExcatCoverPicker({
  doc,
  framePool,
  durSec,
  initialTick,
  colorDepth,
  hdrTransfer,
  hdr10Supported,
  locale,
  onChangeColorDepth,
  onChangeHdrTransfer,
}: ExcatCoverPickerProps) {
  const [coverSec, setCoverSec] = useState(() => ticksToSeconds(initialTick));
  const [coverUrl, setCoverUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    const seq = doc.sequences[doc.activeSequenceId];
    const ticks = Math.round(coverSec * 705_600_000) as Tick;
    void captureFrameStill(doc, framePool, ticks, 'image/webp', seq.id).then((blob) => {
      if (cancelled || !blob) return;
      url = URL.createObjectURL(blob);
      setCoverUrl(url);
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc, framePool, coverSec]);

  return (
    <div className="p-2.5 rounded-lg bg-[#202026] border border-white/10 flex items-center gap-3">
      <div className="w-20 h-12 rounded bg-[#0B0B0E] border border-white/10 shrink-0 bg-cover bg-center flex items-center justify-center text-[9px] text-[#71717A]" style={coverUrl ? { backgroundImage: `url(${coverUrl})` } : undefined}>
        {!coverUrl && 'Cover'}
      </div>
      <div className="flex-1 min-w-0 space-y-1.5 text-[10px]">
        <div className="flex items-center justify-between text-[#E4E4E7]">
          <span>{locale === 'en' ? 'Cover Frame' : 'Frame Sampul'}</span>
          <span className="font-mono text-[#00D4DA]">{coverSec.toFixed(1)}s</span>
        </div>
        <input type="range" min={0} max={Math.max(0.5, durSec)} step={0.1} value={coverSec} onChange={(e) => setCoverSec(Number(e.target.value))} className="w-full accent-[#00D4DA]" />
        <div className="flex items-center gap-1.5">
          <select value={colorDepth} onChange={(e) => onChangeColorDepth(e.target.value as ExportColorDepth)} className="h-6 px-1.5 rounded border border-white/12 bg-[#0E0E11] text-white">
            <option value="8bit">8-bit SDR</option>
            <option value="10bit" disabled={!hdr10Supported}>10-bit {hdr10Supported ? 'HDR' : '(Unsupported)'}</option>
          </select>
          {colorDepth === '10bit' && (
            <select value={hdrTransfer} onChange={(e) => onChangeHdrTransfer(e.target.value as ExportHdrTransfer)} className="h-6 px-1.5 rounded border border-white/12 bg-[#0E0E11] text-white uppercase">
              <option value="hlg">HLG</option><option value="pq">PQ</option><option value="sdr">SDR</option>
            </select>
          )}
        </div>
      </div>
    </div>
  );
}
