// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, X } from 'lucide-react';
import { ticksToSeconds, type Tick } from '@/lib/excat/core/ticks';
import type { ExcatDocument } from '@/lib/excat/core/types';
import {
  CONTAINER_CODECS,
  estimateFileSizeBytes,
  estimateVideoBitrateBps,
  EXPORT_FPS_OPTIONS,
  probeHdr10Support,
  probeSupportedExportCodecs,
  resolveResolutionForAspect,
  type ExportColorDepth,
  type ExportContainer,
  type ExportHdrTransfer,
  type ExportQualityPreset,
  type ExportRateMode,
  type ExportVideoCodec,
} from '@/lib/excat/export/export-capabilities';
import { computeSequenceDuration, type ExportProgressEvent } from '@/lib/excat/export/video-exporter';
import { pickSaveFileHandle, probeBestEncoderMode, type ExportEncoderMode, type ExportSinkMode, type FileSystemFileHandleLike } from '@/lib/excat/export/stream-target';
import { runExportInWorker } from '@/lib/excat/workers/worker-client';
import type { ExcatStorageAdapter } from '@/lib/excat/host/storage';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import type { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { triggerBlobDownload } from '@/hooks/excat/session-helpers';
import { EXCAT_BTN_DANGER, EXCAT_BTN_PRIMARY, EXCAT_FOCUS_RING, EXCAT_PRESS } from '../ui/button-styles';
import { ExcatCoverPicker } from './ExcatCoverPicker';
import { ExcatExportApartBar } from './ExcatExportApartBar';
import { ExcatExportSettingsGrid } from './ExcatExportSettingsGrid';
import { ExcatExportStreamStatus } from './ExcatExportStreamStatus';

interface ExcatExportModalProps {
  readonly open: boolean;
  readonly doc: ExcatDocument;
  readonly projectId: string;
  readonly projectName: string;
  readonly storage: ExcatStorageAdapter;
  readonly playhead: Tick;
  readonly framePool: MediaFramePool;
  readonly pcmMap: Map<string, Float32Array>;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly onClose: () => void;
}

export function ExcatExportModal({ open, doc, projectId, projectName, storage, playhead, framePool, pcmMap, locale, t, onClose }: ExcatExportModalProps) {
  const seq = doc.sequences[doc.activeSequenceId];
  const [longSide, setLongSide] = useState(1920);
  const [fpsIdx, setFpsIdx] = useState(4);
  const [container, setContainer] = useState<ExportContainer>('mp4');
  const [codec, setCodec] = useState<ExportVideoCodec>('avc');
  const [quality, setQuality] = useState<ExportQualityPreset>('high');
  const [rateMode, setRateMode] = useState<ExportRateMode>('vbr');
  const [bitrateMbps, setBitrateMbps] = useState(12);
  const [includeAudio, setIncludeAudio] = useState(true);
  const [colorDepth, setColorDepth] = useState<ExportColorDepth>('8bit');
  const [hdrTransfer, setHdrTransfer] = useState<ExportHdrTransfer>('sdr');
  const [hdr10Supported, setHdr10Supported] = useState(false);
  const [supported, setSupported] = useState<Record<ExportVideoCodec, boolean> | null>(null);
  const [progress, setProgress] = useState<ExportProgressEvent | null>(null);
  const [encoderMode, setEncoderMode] = useState<ExportEncoderMode | null>(null);
  const [streamToDisk, setStreamToDisk] = useState(false);
  const [lastSinkMode, setLastSinkMode] = useState<ExportSinkMode | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  const dims = resolveResolutionForAspect(longSide, seq.frame.width, seq.frame.height);
  const fpsOpt = EXPORT_FPS_OPTIONS[fpsIdx] ?? EXPORT_FPS_OPTIONS[4];

  useEffect(() => {
    if (!open) return;
    let active = true;
    const fps = fpsOpt.rate.num / fpsOpt.rate.den;
    void Promise.all([
      probeSupportedExportCodecs(dims.width, dims.height, fps),
      probeHdr10Support(dims.width, dims.height, fps),
      probeBestEncoderMode(dims.width, dims.height, fps, codec, container),
    ]).then(([cRes, hRes, encRes]) => {
      if (active) { setSupported(cRes); setHdr10Supported(hRes); setEncoderMode(encRes.mode); }
    });
    return () => { active = false; };
  }, [open, dims.width, dims.height, fpsOpt, codec, container]);

  if (!open) return null;

  const spec = { container, codec, width: dims.width, height: dims.height, fps: fpsOpt.rate, quality, rateMode, bitrateMbps, includeAudio, colorDepth, hdrTransfer };
  const estBps = estimateVideoBitrateBps(spec);
  const durSec = ticksToSeconds(computeSequenceDuration(doc));
  const estMb = (estimateFileSizeBytes(durSec, estBps, includeAudio ? 192_000 : 0) / (1024 * 1024)).toFixed(1);
  const cleanName = projectName.replace(/\s+/g, '-').toLowerCase() || 'excat-video';

  const handleContainerChange = (nextContainer: ExportContainer) => {
    setContainer(nextContainer);
    const allowed = CONTAINER_CODECS[nextContainer];
    if (!allowed.includes(codec)) setCodec(allowed[0]);
  };

  const handleExportVideo = async () => {
    setErrorMsg(null);
    if (Object.keys(seq.clips).length === 0) {
      setErrorMsg(locale === 'en' ? 'Add at least 1 clip before exporting.' : 'Tambahkan minimal 1 klip sebelum ekspor.');
      return;
    }
    let fileHandle: FileSystemFileHandleLike | null = null;
    if (streamToDisk) {
      const picked = await pickSaveFileHandle(`${cleanName}-${dims.width}x${dims.height}`, container);
      if (picked.status === 'cancelled') return;
      if (picked.status === 'picked') fileHandle = picked.handle;
    }
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await runExportInWorker({ doc, framePool, spec, storage, projectId, pcmByMediaId: Object.fromEntries(pcmMap.entries()), fileHandle, useOpfsStream: !fileHandle, signal: ctrl.signal, onProgress: setProgress });
      if (res.sinkMode) setLastSinkMode(res.sinkMode);
      if (res.sinkMode !== 'file-stream') triggerBlobDownload(res.blob, `${cleanName}-${dims.width}x${dims.height}.${container}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Export failed');
    } finally {
      abortRef.current = null;
      setProgress(null);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={t.modals.exportTitle} className="fixed inset-0 z-[220] bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl border border-white/12 bg-[#161619] text-[#F4F4F5] shadow-2xl overflow-hidden text-xs">
        <div className="px-4 py-3 bg-[#1B1B20] border-b border-white/10 flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">{t.modals.exportTitle}</h2>
          <button type="button" onClick={onClose} aria-label={t.common.close} className={`w-8 h-8 rounded-lg hover:bg-[#2B2B33] text-[#A1A1AA] hover:text-white inline-flex items-center justify-center ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`}>
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 space-y-3 max-h-[82vh] overflow-y-auto">
          <ExcatCoverPicker doc={doc} framePool={framePool} durSec={durSec} initialTick={playhead} colorDepth={colorDepth} hdrTransfer={hdrTransfer} hdr10Supported={hdr10Supported} locale={locale} onChangeColorDepth={setColorDepth} onChangeHdrTransfer={setHdrTransfer} />

          <ExcatExportSettingsGrid
            longSide={longSide} fpsIdx={fpsIdx} container={container} codec={codec} quality={quality}
            rateMode={rateMode} bitrateMbps={bitrateMbps} includeAudio={includeAudio} supported={supported} t={t}
            onLongSide={setLongSide} onFpsIdx={setFpsIdx} onContainer={handleContainerChange} onCodec={setCodec}
            onQuality={setQuality} onRateMode={setRateMode} onBitrateMbps={setBitrateMbps} onIncludeAudio={setIncludeAudio}
          />

          <div className="p-2.5 rounded-lg bg-[#202026] border border-white/10 flex items-center justify-between text-[11px] font-semibold">
            <span className="text-[#E4E4E7]">Output: {dims.width}x{dims.height} · {fpsOpt.label}</span>
            <span className="font-mono text-[#00D4DA]">~{estMb} MB</span>
          </div>

          <ExcatExportStreamStatus progress={progress} encoderMode={encoderMode} streamToDisk={streamToDisk} lastSinkMode={lastSinkMode} onToggleStreamToDisk={() => setStreamToDisk((v) => !v)} />

          {errorMsg && <div role="alert" className="p-2 rounded bg-red-500/15 border border-red-400/40 text-red-300">{errorMsg}</div>}
          {progress && (
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[11px] text-[#00D4DA]"><span>{progress.stage} ({progress.frame}/{progress.totalFrames})</span><span>{progress.percent}%</span></div>
              <div className="h-2 rounded bg-[#202026] overflow-hidden"><div style={{ width: `${progress.percent}%` }} className="h-full bg-[#00D4DA]" /></div>
            </div>
          )}

          <div className="flex gap-2">
            <button type="button" disabled={Boolean(progress)} onClick={handleExportVideo} className={`flex-1 h-9 rounded-lg inline-flex items-center justify-center gap-1.5 ${EXCAT_BTN_PRIMARY}`}>
              {progress ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{progress ? t.modals.exportingBtn : `${t.modals.exportPrefix} ${container.toUpperCase()}`}</span>
            </button>
            {progress && <button type="button" onClick={() => abortRef.current?.abort()} className={`h-9 px-3 rounded-lg font-bold ${EXCAT_BTN_DANGER}`}>{t.common.cancel}</button>}
          </div>

          <ExcatExportApartBar doc={doc} cleanName={cleanName} durSec={durSec} playhead={playhead} framePool={framePool} pcmMap={pcmMap} t={t} />
        </div>
      </div>
    </div>
  );
}
