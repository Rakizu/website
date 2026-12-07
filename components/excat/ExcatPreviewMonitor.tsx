// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import { Camera, Pause, Play, SkipBack, StepBack, StepForward, X } from 'lucide-react';
import { asTick, formatTimecode, type FrameRate, type Tick, type TickLen } from '@/lib/excat/core/ticks';

interface ExcatPreviewMonitorProps {
  readonly canvasRef: React.RefObject<HTMLCanvasElement | null>;
  readonly fps: FrameRate;
  readonly playhead: Tick;
  readonly durationTicks: TickLen;
  readonly playing: boolean;
  readonly resting: boolean;
  readonly shuttleRate: number;
  readonly notice: string | null;
  readonly onDismissNotice: () => void;
  readonly onTogglePlay: () => void;
  readonly onSeek: (at: Tick) => void;
  readonly onStepFrame: (delta: number, rate: FrameRate) => void;
  readonly onCaptureStill: () => void;
}

export function ExcatPreviewMonitor({
  canvasRef,
  fps,
  playhead,
  durationTicks,
  playing,
  resting,
  shuttleRate,
  notice,
  onDismissNotice,
  onTogglePlay,
  onSeek,
  onStepFrame,
  onCaptureStill,
}: ExcatPreviewMonitorProps) {
  return (
    <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#0B1224] relative overflow-hidden">
      <div className="flex-1 min-h-0 flex items-center justify-center p-2 sm:p-4 relative">
        <canvas
          ref={canvasRef}
          className="max-w-full max-h-full w-auto h-auto shadow-lg border border-white/10 bg-black"
        />

        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#040A1A]/80 border border-white/15 text-[10px] font-mono text-[#E6EAF2]">
          {resting ? 'Original HD' : 'Proxy Scrub'}
          {playing && shuttleRate !== 1 ? ` · ${shuttleRate}x` : ''}
        </span>

        {notice && (
          <div role="status" className="absolute top-2.5 right-2.5 max-w-xs px-3 py-1.5 rounded-lg bg-[#FDFCFA] border border-[#0B1E4D]/25 text-xs font-semibold text-[#0B1E4D] shadow flex items-center gap-2">
            <span className="truncate">{notice}</span>
            <button type="button" onClick={onDismissNotice} aria-label="Tutup pemberitahuan" className="text-[#4D5B7C] hover:text-[#141D33] cursor-pointer">
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="h-9 px-3 bg-[#FDFCFA] border-t border-[#0B1E4D]/12 flex items-center justify-between gap-2 text-xs shrink-0">
        <div className="font-mono text-[11px] font-bold text-[#0B1E4D] tabular-nums">
          <span>{formatTimecode(playhead, fps)}</span>
          <span className="text-[#4D5B7C] mx-1">/</span>
          <span className="text-[#4D5B7C]">{formatTimecode(durationTicks, fps)}</span>
        </div>

        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onSeek(asTick(0))} title="Awal timeline" aria-label="Ke awal" className="w-7 h-7 rounded hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] cursor-pointer">
            <SkipBack className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onStepFrame(-1, fps)} title="Mundur 1 frame (Panah Kiri)" aria-label="Mundur 1 frame" className="w-7 h-7 rounded hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] cursor-pointer">
            <StepBack className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button type="button" onClick={onTogglePlay} title="Putar / Jeda (Spasi)" aria-label={playing ? 'Jeda' : 'Putar'} className="w-8 h-7 rounded-md bg-[#0B1E4D] text-white inline-flex items-center justify-center cursor-pointer">
            {playing ? <Pause className="w-3.5 h-3.5" aria-hidden="true" /> : <Play className="w-3.5 h-3.5" aria-hidden="true" />}
          </button>
          <button type="button" onClick={() => onStepFrame(1, fps)} title="Maju 1 frame (Panah Kanan)" aria-label="Maju 1 frame" className="w-7 h-7 rounded hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] cursor-pointer">
            <StepForward className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={onCaptureStill}
          title="Tangkap frame diam PNG"
          className="h-7 px-2 rounded border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-[11px] font-semibold text-[#141D33] inline-flex items-center gap-1 cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5 text-[#1B45B4]" aria-hidden="true" />
          <span className="hidden sm:inline">Frame PNG</span>
        </button>
      </div>
    </div>
  );
}
