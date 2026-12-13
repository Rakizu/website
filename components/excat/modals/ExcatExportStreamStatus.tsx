// SPDX-License-Identifier: MIT
'use client';

import React, { useSyncExternalStore } from 'react';
import { supportsSaveFilePicker, type ExportEncoderMode, type ExportSinkMode } from '@/lib/excat/export/stream-target';
import type { ExportProgressEvent } from '@/lib/excat/export/video-exporter';

const subscribeNoop = () => () => undefined;

interface ExcatExportStreamStatusProps {
  readonly progress: ExportProgressEvent | null;
  readonly encoderMode: ExportEncoderMode | null;
  readonly streamToDisk: boolean;
  readonly lastSinkMode: ExportSinkMode | null;
  readonly onToggleStreamToDisk: () => void;
}

export function ExcatExportStreamStatus({
  progress,
  encoderMode,
  streamToDisk,
  lastSinkMode,
  onToggleStreamToDisk,
}: ExcatExportStreamStatusProps) {
  const pickerSupported = useSyncExternalStore(subscribeNoop, supportsSaveFilePicker, () => false);
  const modeLabel = encoderMode === 'hardware' ? 'HW WebCodecs' : encoderMode === 'software' ? 'SW Fallback' : 'Probing...';
  const sinkLabel = (progress?.sinkMode ?? lastSinkMode ?? (streamToDisk ? 'file-stream' : 'opfs-stream')).toUpperCase();
  const fpsStr = progress?.fps && progress.fps > 0 ? `${progress.fps.toFixed(1)} fps` : '--';
  const etaStr = progress?.etaSec !== undefined && progress.etaSec >= 0 ? `ETA ${Math.ceil(progress.etaSec)}s` : '--';

  return (
    <div className="p-2.5 rounded-lg bg-[#1B1B22] border border-white/10 space-y-2 text-[11px]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${encoderMode === 'hardware' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
            {modeLabel}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-white/8 text-[#D4D4D8] font-mono text-[10px]">
            {sinkLabel}
          </span>
        </div>
        {pickerSupported && (
          <button
            type="button"
            disabled={Boolean(progress)}
            onClick={onToggleStreamToDisk}
            className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${streamToDisk ? 'border-[#00D4DA] bg-[#00D4DA]/15 text-[#00D4DA]' : 'border-white/15 text-[#A1A1AA] hover:text-white'}`}
          >
            {streamToDisk ? 'Disk Stream: ON' : 'Stream to Disk'}
          </button>
        )}
      </div>

      {progress && (
        <div className="flex items-center justify-between font-mono text-[10px] text-[#A1A1AA]">
          <span>Speed: <strong className="text-white">{fpsStr}</strong></span>
          <span>{etaStr}</span>
        </div>
      )}
    </div>
  );
}
