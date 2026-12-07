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
  probeSupportedExportCodecs,
  RESOLUTION_PRESETS,
  resolveResolutionForAspect,
  type ExportContainer,
  type ExportQualityPreset,
  type ExportRateMode,
  type ExportVideoCodec,
} from '@/lib/excat/export/export-capabilities';
import { computeSequenceDuration, exportTimelineVideo, type ExportProgressEvent } from '@/lib/excat/export/video-exporter';
import type { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { triggerBlobDownload } from '@/hooks/excat/session-helpers';
import { ExcatExportApartBar } from './ExcatExportApartBar';

interface ExcatExportModalProps {
  readonly open: boolean;
  readonly doc: ExcatDocument;
  readonly projectName: string;
  readonly playhead: Tick;
  readonly framePool: MediaFramePool;
  readonly pcmMap: Map<string, Float32Array>;
  readonly onClose: () => void;
}

export function ExcatExportModal({ open, doc, projectName, playhead, framePool, pcmMap, onClose }: ExcatExportModalProps) {
  const seq = doc.sequences[doc.activeSequenceId];
  const [longSide, setLongSide] = useState(1920);
  const [fpsIdx, setFpsIdx] = useState(4);
  const [container, setContainer] = useState<ExportContainer>('mp4');
  const [codec, setCodec] = useState<ExportVideoCodec>('avc');
  const [quality, setQuality] = useState<ExportQualityPreset>('high');
  const [rateMode, setRateMode] = useState<ExportRateMode>('vbr');
  const [bitrateMbps, setBitrateMbps] = useState(12);
  const [includeAudio, setIncludeAudio] = useState(true);
  const [supported, setSupported] = useState<Record<ExportVideoCodec, boolean> | null>(null);
  const [progress, setProgress] = useState<ExportProgressEvent | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const dims = resolveResolutionForAspect(longSide, seq.frame.width, seq.frame.height);
  const fpsOpt = EXPORT_FPS_OPTIONS[fpsIdx] ?? EXPORT_FPS_OPTIONS[4];

  useEffect(() => {
    if (!open) return;
    let active = true;
    void probeSupportedExportCodecs(dims.width, dims.height, fpsOpt.rate.num / fpsOpt.rate.den).then((res) => {
      if (active) setSupported(res);
    });
    return () => { active = false; };
  }, [open, dims.width, dims.height, fpsOpt]);

  if (!open) return null;

  const spec = { container, codec, width: dims.width, height: dims.height, fps: fpsOpt.rate, quality, rateMode, bitrateMbps, includeAudio };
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
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const pcmObj: Record<string, Float32Array> = Object.fromEntries(pcmMap.entries());
    try {
      const res = await exportTimelineVideo({
        doc, framePool, spec, pcmByMediaId: pcmObj, signal: ctrl.signal, onProgress: setProgress,
      });
      triggerBlobDownload(res.blob, `${cleanName}-${dims.width}x${dims.height}.${container}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengekspor video');
    } finally {
      abortRef.current = null;
      setProgress(null);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Ekspor Video EXCat" className="fixed inset-0 z-[220] bg-[#040A1A]/70 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl border border-[#0B1E4D]/20 bg-[#FDFCFA] text-[#141D33] shadow-2xl overflow-hidden text-xs">
        <div className="px-4 py-3 bg-[#F8F7F4] border-b border-[#0B1E4D]/12 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#0B1E4D]">Ekspor Video &amp; Trek Terpisah</h2>
          <button type="button" onClick={onClose} aria-label="Tutup dialog ekspor" className="w-8 h-8 rounded-lg hover:bg-[#E6EAF2] inline-flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="font-bold text-[#4D5B7C]">Resolusi</span>
              <select value={longSide} onChange={(e) => setLongSide(Number(e.target.value))} className="w-full h-8 px-2 rounded border border-[#0B1E4D]/20 bg-[#F8F7F4] font-semibold">
                {RESOLUTION_PRESETS.map((r) => <option key={r.longSide} value={r.longSide}>{r.label}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#4D5B7C]">Frame Rate (FPS)</span>
              <select value={fpsIdx} onChange={(e) => setFpsIdx(Number(e.target.value))} className="w-full h-8 px-2 rounded border border-[#0B1E4D]/20 bg-[#F8F7F4] font-semibold">
                {EXPORT_FPS_OPTIONS.map((f, i) => <option key={f.label} value={i}>{f.label}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#4D5B7C]">Format Container</span>
              <select value={container} onChange={(e) => handleContainerChange(e.target.value as ExportContainer)} className="w-full h-8 px-2 rounded border border-[#0B1E4D]/20 bg-[#F8F7F4] font-semibold uppercase">
                <option value="mp4">MP4</option><option value="mov">MOV</option><option value="webm">WebM</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#4D5B7C]">Codec</span>
              <select value={codec} onChange={(e) => setCodec(e.target.value as ExportVideoCodec)} className="w-full h-8 px-2 rounded border border-[#0B1E4D]/20 bg-[#F8F7F4] font-semibold uppercase">
                {CONTAINER_CODECS[container].map((c) => <option key={c} value={c}>{c.toUpperCase()} {supported && !supported[c] ? '(Cek Browser)' : ''}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#4D5B7C]">Kontrol Kualitas</span>
              <select value={rateMode === 'cbr' ? 'cbr' : quality} onChange={(e) => { if (e.target.value === 'cbr') setRateMode('cbr'); else { setRateMode('vbr'); setQuality(e.target.value as ExportQualityPreset); } }} className="w-full h-8 px-2 rounded border border-[#0B1E4D]/20 bg-[#F8F7F4] font-semibold">
                <option value="draft">VBR Draft</option><option value="standard">VBR Standar</option><option value="high">VBR Tinggi</option><option value="master">VBR Master</option><option value="cbr">CBR Custom Mbps</option>
              </select>
            </label>
            {rateMode === 'cbr' ? (
              <label className="space-y-1">
                <span className="font-bold text-[#4D5B7C]">Target Bitrate (Mbps)</span>
                <input type="number" min={1} max={80} value={bitrateMbps} onChange={(e) => setBitrateMbps(Math.max(1, Number(e.target.value) || 10))} className="w-full h-8 px-2 rounded border border-[#0B1E4D]/20 bg-[#F8F7F4] font-mono" />
              </label>
            ) : (
              <label className="flex items-end pb-1.5 gap-2 font-semibold cursor-pointer">
                <input type="checkbox" checked={includeAudio} onChange={(e) => setIncludeAudio(e.target.checked)} className="accent-[#1B45B4]" />
                <span>Sertakan Trek Audio</span>
              </label>
            )}
          </div>

          <div className="p-2.5 rounded-lg bg-[#E6EAF2] flex items-center justify-between text-[11px] font-semibold text-[#0B1E4D]">
            <span>Output: {dims.width}x{dims.height} · {fpsOpt.label}</span>
            <span className="font-mono">~{estMb} MB</span>
          </div>

          {errorMsg && <div role="alert" className="p-2 rounded bg-red-50 border border-red-200 text-red-800">{errorMsg}</div>}
          {progress && (
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[11px]"><span>Render {progress.stage} ({progress.frame}/{progress.totalFrames})</span><span>{progress.percent}%</span></div>
              <div className="h-2 rounded bg-[#E6EAF2] overflow-hidden"><div style={{ width: `${progress.percent}%` }} className="h-full bg-[#1B45B4]" /></div>
            </div>
          )}

          <div className="flex gap-2">
            <button type="button" disabled={Boolean(progress)} onClick={handleExportVideo} className="flex-1 h-9 rounded-lg bg-[#1B45B4] hover:bg-[#1C429E] text-white font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer">
              {progress ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{progress ? 'Mengekspor...' : `Ekspor ${container.toUpperCase()}`}</span>
            </button>
            {progress && <button type="button" onClick={() => abortRef.current?.abort()} className="h-9 px-3 rounded-lg border border-red-300 text-red-700 font-bold cursor-pointer">Batal</button>}
          </div>

          <ExcatExportApartBar doc={doc} cleanName={cleanName} durSec={durSec} playhead={playhead} framePool={framePool} pcmMap={pcmMap} />
        </div>
      </div>
    </div>
  );
}
