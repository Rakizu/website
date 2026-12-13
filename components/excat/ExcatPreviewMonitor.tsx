// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, Crop, Maximize, Pause, Play, SkipBack, StepBack, StepForward, X } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { FractionalStroke } from '@/lib/excat/ai/mask-store';
import { asTick, formatTimecode, type FrameRate, type Tick, type TickLen } from '@/lib/excat/core/ticks';
import type { ClipItem } from '@/lib/excat/core/types';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import type { StereoLevels } from '@/lib/excat/media/realtime-audio';
import type { TransientPlayheadListener } from '@/lib/excat/media/transient-store';
import type { CompositorBackendKind } from '@/lib/excat/render/compositor-bridge';
import type { PreviewQualityMode } from '@/hooks/excat/useExcatTransport';
import { ExcatMaskBrushOverlay } from './monitor/ExcatMaskBrushOverlay';
import { ExcatMonitorGizmo } from './monitor/ExcatMonitorGizmo';
import { ExcatVuMeter } from './monitor/ExcatVuMeter';
import { ExcatTooltipButton } from './ui/ExcatTooltipButton';

interface ExcatPreviewMonitorProps {
  readonly canvasRef: React.RefObject<HTMLCanvasElement | null>;
  readonly fps: FrameRate;
  readonly width: number;
  readonly height: number;
  readonly playhead: Tick;
  readonly durationTicks: TickLen;
  readonly playing: boolean;
  readonly resting: boolean;
  readonly shuttleRate: number;
  readonly stereoLevels?: StereoLevels;
  readonly previewQuality: PreviewQualityMode;
  readonly gpuBackend: CompositorBackendKind;
  readonly selectedVisualClip: ClipItem | null;
  readonly dispatcher: ExcatDispatcher;
  readonly notice: string | null;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly maskBrushOpen?: boolean;
  readonly subscribePlayhead?: (fn: TransientPlayheadListener) => () => void;
  readonly onCommitMaskStroke?: (stroke: FractionalStroke) => void;
  readonly onCloseMaskBrush?: () => void;
  readonly onChangeQuality: (q: PreviewQualityMode) => void;
  readonly onDismissNotice: () => void;
  readonly onTogglePlay: () => void;
  readonly onSeek: (at: Tick) => void;
  readonly onStepFrame: (delta: number, rate: FrameRate) => void;
  readonly onCaptureStill: () => void;
}

export function ExcatPreviewMonitor({
  canvasRef,
  fps,
  width,
  height,
  playhead,
  durationTicks,
  playing,
  resting,
  shuttleRate,
  stereoLevels,
  previewQuality,
  gpuBackend,
  selectedVisualClip,
  dispatcher,
  notice,
  locale,
  t,
  maskBrushOpen,
  subscribePlayhead,
  onCommitMaskStroke,
  onCloseMaskBrush,
  onChangeQuality,
  onDismissNotice,
  onTogglePlay,
  onSeek,
  onStepFrame,
  onCaptureStill,
}: ExcatPreviewMonitorProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const timecodeRef = useRef<HTMLSpanElement>(null);
  const [cropMode, setCropMode] = useState(false);

  useEffect(() => {
    if (!subscribePlayhead) return;
    return subscribePlayhead((t) => {
      if (timecodeRef.current) timecodeRef.current.textContent = formatTimecode(t, fps);
    });
  }, [subscribePlayhead, fps]);

  const toggleFullscreen = () => {
    const el = stageRef.current;
    if (!el || typeof document === 'undefined') return;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void el.requestFullscreen?.().catch(() => undefined);
  };

  return (
    <div ref={stageRef} className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#0B0B0E] relative overflow-hidden">
      <div className="h-7 px-3 bg-[#161619] border-b border-white/8 flex items-center justify-between text-[10px] text-[#A1A1AA] shrink-0">
        <span className="font-semibold text-[#E4E4E7]">Player</span>
        <span className="font-mono">{width} x {height} · {(fps.num / fps.den).toFixed(fps.den > 1 ? 2 : 0)} fps</span>
        <div className="flex items-center gap-2 font-mono">
          <span className="px-1.5 py-0.5 rounded bg-[#202026] text-[#A1A1AA] uppercase">{gpuBackend}</span>
          <span className="text-[#00D4DA]">{resting ? t.monitor.originalHd : t.monitor.proxyScrub}{playing && shuttleRate !== 1 ? ` · ${shuttleRate}x` : ''}</span>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center p-2.5 sm:p-4 relative">
        <div className="relative max-w-full max-h-full inline-flex items-center justify-center">
          <canvas ref={canvasRef} className="max-w-full max-h-full w-auto h-auto shadow-2xl border border-white/10 bg-black" />
          <ExcatMonitorGizmo clip={selectedVisualClip} dispatcher={dispatcher} cropMode={cropMode} />
          {onCommitMaskStroke && onCloseMaskBrush && (
            <ExcatMaskBrushOverlay active={Boolean(maskBrushOpen && selectedVisualClip)} locale={locale} onCommitStroke={onCommitMaskStroke} onClose={onCloseMaskBrush} />
          )}
        </div>

        {notice && (
          <div role="status" className="absolute top-3 right-3 max-w-xs px-3 py-1.5 rounded-lg bg-[#202026] border border-[#00D4DA]/45 text-xs font-medium text-[#F4F4F5] shadow-xl flex items-center gap-2 z-20">
            <span className="truncate">{notice}</span>
            <button type="button" onClick={onDismissNotice} aria-label={t.common.close} className="text-[#A1A1AA] hover:text-white cursor-pointer">
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="h-9 px-2.5 bg-[#161619] border-t border-white/10 flex items-center justify-between gap-2 text-xs shrink-0">
        <div className="font-mono text-[11px] font-bold tabular-nums shrink-0">
          <span ref={timecodeRef} className="text-[#00D4DA]">{formatTimecode(playhead, fps)}</span>
          <span className="text-[#52525B] mx-1">/</span>
          <span className="text-[#A1A1AA]">{formatTimecode(durationTicks, fps)}</span>
        </div>

        <div className="flex items-center gap-1">
          <ExcatTooltipButton label="00:00" description={t.monitor.toStartTip} compact onClick={() => onSeek(asTick(0))}><SkipBack className="w-3.5 h-3.5" aria-hidden="true" /></ExcatTooltipButton>
          <ExcatTooltipButton label="-1f" description={t.monitor.prevFrameTip} shortcut="←" compact onClick={() => onStepFrame(-1, fps)}><StepBack className="w-3.5 h-3.5" aria-hidden="true" /></ExcatTooltipButton>
          <button type="button" onClick={onTogglePlay} title={t.monitor.playPauseTip} aria-label={playing ? 'Pause' : 'Play'} className="w-8 h-7 rounded bg-[#00D4DA] hover:bg-[#24E3E8] text-[#071316] inline-flex items-center justify-center cursor-pointer">
            {playing ? <Pause className="w-3.5 h-3.5" aria-hidden="true" /> : <Play className="w-3.5 h-3.5" aria-hidden="true" />}
          </button>
          <ExcatTooltipButton label="+1f" description={t.monitor.nextFrameTip} shortcut="→" compact onClick={() => onStepFrame(1, fps)}><StepForward className="w-3.5 h-3.5" aria-hidden="true" /></ExcatTooltipButton>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {stereoLevels && <ExcatVuMeter levels={stereoLevels} />}
          <select aria-label="Preview quality" value={previewQuality} onChange={(e) => onChangeQuality(e.target.value as PreviewQualityMode)} className="hidden sm:block h-7 px-1.5 rounded border border-white/12 bg-[#202026] text-[10px] font-semibold text-white cursor-pointer">
            <option value="auto">Auto</option><option value="full">Full HD</option><option value="half">Half</option><option value="proxy">Proxy</option>
          </select>
          <ExcatTooltipButton label="Crop" active={cropMode} compact disabled={!selectedVisualClip} onClick={() => setCropMode((v) => !v)}>
            <Crop className="w-3.5 h-3.5" aria-hidden="true" />
          </ExcatTooltipButton>
          <ExcatTooltipButton label={t.monitor.snapshotLabel} description={t.monitor.snapshotTip} compact onClick={onCaptureStill}>
            <Camera className="w-3.5 h-3.5 text-[#00D4DA]" aria-hidden="true" />
          </ExcatTooltipButton>
          <ExcatTooltipButton label="Fullscreen" compact onClick={toggleFullscreen}>
            <Maximize className="w-3.5 h-3.5" aria-hidden="true" />
          </ExcatTooltipButton>
        </div>
      </div>
    </div>
  );
}
