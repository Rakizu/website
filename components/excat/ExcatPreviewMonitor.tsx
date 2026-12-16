// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, Crop, Maximize, Move, Pause, Play, SkipBack, StepBack, StepForward, X } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { FractionalStroke } from '@/lib/excat/ai/mask-store';
import { asTick, formatTimecode, type FrameRate, type Tick, type TickLen } from '@/lib/excat/core/ticks';
import type { ClipItem, MediaAsset } from '@/lib/excat/core/types';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import type { StereoLevels } from '@/lib/excat/media/realtime-audio';
import type { TransientPlayheadListener } from '@/lib/excat/media/transient-store';
import type { CompositorBackendKind } from '@/lib/excat/render/compositor-bridge';
import type { PreviewQualityMode } from '@/hooks/excat/useExcatTransport';
import { ExcatMaskBrushOverlay } from './monitor/ExcatMaskBrushOverlay';
import { ExcatMonitorGizmo } from './monitor/ExcatMonitorGizmo';
import { ExcatVuMeter } from './monitor/ExcatVuMeter';
import { EXCAT_FOCUS_RING } from './ui/button-styles';
import { ExcatTooltipButton } from './ui/ExcatTooltipButton';

interface ExcatPreviewMonitorProps {
  readonly canvasRef: React.RefObject<HTMLCanvasElement | null>;
  readonly gpuCanvasRef?: React.RefObject<HTMLCanvasElement | null>;
  readonly fps: FrameRate;
  readonly width: number;
  readonly height: number;
  readonly playhead: Tick;
  readonly durationTicks: TickLen;
  readonly playing: boolean;
  readonly resting: boolean;
  readonly shuttleRate: number;
  readonly stereoLevels?: StereoLevels;
  readonly readStereoLevels?: () => StereoLevels;
  readonly previewQuality: PreviewQualityMode;
  readonly gpuBackend: CompositorBackendKind;
  readonly selectedVisualClip: ClipItem | null;
  readonly selectedVisualMedia?: MediaAsset | null;
  readonly dispatcher: ExcatDispatcher;
  readonly notice: string | null;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly maskBrushOpen?: boolean;
  readonly isTouchLayout?: boolean;
  readonly externalEditMode?: 'transform' | 'crop' | null;
  readonly onExternalEditModeChange?: (mode: 'transform' | 'crop' | null) => void;
  readonly getPlayhead?: () => Tick;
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

export function ExcatPreviewMonitor(p: ExcatPreviewMonitorProps) {
  const {
    canvasRef, gpuCanvasRef, fps, width, height, playhead, durationTicks, playing, shuttleRate, stereoLevels, readStereoLevels,
    previewQuality, gpuBackend, selectedVisualClip, selectedVisualMedia = null, dispatcher, notice, locale, t,
    maskBrushOpen, isTouchLayout, externalEditMode, onExternalEditModeChange, getPlayhead, subscribePlayhead,
    onCommitMaskStroke, onCloseMaskBrush, onChangeQuality, onDismissNotice, onTogglePlay, onSeek, onStepFrame, onCaptureStill,
  } = p;
  const stageRef = useRef<HTMLDivElement>(null);
  const timecodeRef = useRef<HTMLSpanElement>(null);
  const [editState, setEditState] = useState<{ readonly clipId: string; readonly mode: 'transform' | 'crop' } | null>(null);
  const activeMode = externalEditMode ?? (editState?.clipId === selectedVisualClip?.id ? editState?.mode : null) ?? 'none';
  const gizmoMode: 'none' | 'transform' | 'crop' = playing || !selectedVisualClip ? 'none' : activeMode;

  const setMode = (next: 'transform' | 'crop' | null) => {
    setEditState(next && selectedVisualClip ? { clipId: selectedVisualClip.id, mode: next } : null);
    onExternalEditModeChange?.(next);
  };
  const handleTogglePlay = () => { if (!playing) setMode(null); onTogglePlay(); };
  const toggleGizmoMode = (target: 'transform' | 'crop') => {
    if (!selectedVisualClip || playing) return;
    setMode(activeMode === target ? null : target);
  };

  useEffect(() => {
    if (!subscribePlayhead) return;
    return subscribePlayhead((pt) => { if (timecodeRef.current) timecodeRef.current.textContent = formatTimecode(pt, fps); });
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
        <span className="font-mono">{width} × {height} · {(fps.num / fps.den).toFixed(fps.den > 1 ? 2 : 0)} fps</span>
        <div className="flex items-center gap-2 font-mono">
          {playing && shuttleRate !== 1 && <span className="text-[#00D4DA] font-bold">{shuttleRate}x</span>}
          <span className="px-1.5 py-0.5 rounded bg-[#202026] text-[#A1A1AA] uppercase">{gpuBackend}</span>
        </div>
      </div>

      <div onClick={(e) => { if (e.target === e.currentTarget && activeMode !== 'none') setMode(null); }} className="flex-1 min-h-0 relative overflow-hidden">
        <div className={`absolute ${isTouchLayout ? 'inset-2 sm:inset-4' : 'inset-4 sm:inset-7'} flex items-center justify-center overflow-hidden pointer-events-none`} style={{ containerType: 'size' }}>
          <div className={`relative inline-flex items-center justify-center shrink-0 pointer-events-auto ${gpuCanvasRef ? 'shadow-2xl border border-white/10 bg-black' : ''}`} style={{ aspectRatio: `${width} / ${height}`, width: `min(100cqw, calc(100cqh * ${width} / ${height}))`, height: `min(100cqh, calc(100cqw * ${height} / ${width}))` }}>
            {gpuCanvasRef && <canvas ref={gpuCanvasRef} className="absolute inset-0 w-full h-full block pointer-events-none" />}
            <canvas ref={canvasRef} className={`relative w-full h-full block ${gpuCanvasRef ? '' : 'shadow-2xl border border-white/10 bg-black'}`} />
            <ExcatMonitorGizmo clip={selectedVisualClip} mediaAsset={selectedVisualMedia} canvasWidth={width} canvasHeight={height} playhead={playhead} getPlayhead={getPlayhead} subscribePlayhead={subscribePlayhead} playing={playing} isTouchLayout={isTouchLayout} mode={gizmoMode} onActivateTransform={() => { if (selectedVisualClip && !playing) setMode('transform'); }} dispatcher={dispatcher} />
            {onCommitMaskStroke && onCloseMaskBrush && <ExcatMaskBrushOverlay active={Boolean(maskBrushOpen && selectedVisualClip)} locale={locale} onCommitStroke={onCommitMaskStroke} onClose={onCloseMaskBrush} />}
          </div>
        </div>
        {notice && (
          <div role="status" className="absolute top-2.5 right-2.5 max-w-xs px-3 py-1.5 rounded-lg bg-[#202026] border border-[#00D4DA]/45 text-xs font-medium text-[#F4F4F5] shadow-xl flex items-center gap-2 z-20">
            <span className="truncate">{notice}</span>
            <button type="button" onClick={onDismissNotice} aria-label={t.common.close} className={`text-[#A1A1AA] hover:text-white rounded cursor-pointer ${EXCAT_FOCUS_RING}`}><X className="w-3.5 h-3.5" aria-hidden="true" /></button>
          </div>
        )}
      </div>

      <div className={`${isTouchLayout ? 'h-11' : 'h-9'} px-2.5 bg-[#161619] border-t border-white/10 flex items-center justify-between gap-2 text-xs shrink-0`}>
        <div className="font-mono text-[11px] font-bold tabular-nums shrink-0">
          <span ref={timecodeRef} className="text-[#00D4DA]">{formatTimecode(playhead, fps)}</span>
          <span className="text-[#52525B] mx-1">/</span>
          <span className="text-[#A1A1AA]">{formatTimecode(durationTicks, fps)}</span>
        </div>
        <div className="flex items-center gap-1">
          <ExcatTooltipButton touchSize={isTouchLayout} label="00:00" description={t.monitor.toStartTip} compact onClick={() => onSeek(asTick(0))}><SkipBack className="w-3.5 h-3.5" aria-hidden="true" /></ExcatTooltipButton>
          <ExcatTooltipButton touchSize={isTouchLayout} label="-1f" description={t.monitor.prevFrameTip} shortcut="←" compact onClick={() => onStepFrame(-1, fps)}><StepBack className="w-3.5 h-3.5" aria-hidden="true" /></ExcatTooltipButton>
          <ExcatTooltipButton touchSize={isTouchLayout} variant="primary" label={playing ? 'Pause' : 'Play'} ariaLabel={playing ? 'Pause' : 'Play'} description={t.monitor.playPauseTip} shortcut="Space" compact onClick={handleTogglePlay}>
            {playing ? <Pause className="w-3.5 h-3.5" aria-hidden="true" /> : <Play className="w-3.5 h-3.5" aria-hidden="true" />}
          </ExcatTooltipButton>
          <ExcatTooltipButton touchSize={isTouchLayout} label="+1f" description={t.monitor.nextFrameTip} shortcut="→" compact onClick={() => onStepFrame(1, fps)}><StepForward className="w-3.5 h-3.5" aria-hidden="true" /></ExcatTooltipButton>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {(readStereoLevels || stereoLevels) && <ExcatVuMeter playing={playing} readLevels={readStereoLevels} levels={stereoLevels} />}
          <select aria-label="Preview quality" value={previewQuality} onChange={(e) => onChangeQuality(e.target.value as PreviewQualityMode)} className={`hidden sm:block h-7 px-1.5 rounded border border-white/12 bg-[#202026] text-[10px] font-semibold text-white cursor-pointer ${EXCAT_FOCUS_RING}`}>
            <option value="auto">Auto</option><option value="full">Full HD</option><option value="half">Half</option><option value="proxy">Proxy</option>
          </select>
          <ExcatTooltipButton touchSize={isTouchLayout} label="Transform" description={locale === 'en' ? 'Freeform move, scale & rotate' : 'Ubah posisi, skala & rotasi'} toggle active={gizmoMode === 'transform'} compact disabled={!selectedVisualClip || playing} onClick={() => toggleGizmoMode('transform')}><Move className="w-3.5 h-3.5" aria-hidden="true" /></ExcatTooltipButton>
          <ExcatTooltipButton touchSize={isTouchLayout} label="Crop" description={locale === 'en' ? 'Trim visible frame edges' : 'Potong sisi bingkai klip'} toggle active={gizmoMode === 'crop'} compact disabled={!selectedVisualClip || playing} onClick={() => toggleGizmoMode('crop')}><Crop className="w-3.5 h-3.5" aria-hidden="true" /></ExcatTooltipButton>
          <ExcatTooltipButton touchSize={isTouchLayout} label={t.monitor.snapshotLabel} description={t.monitor.snapshotTip} compact onClick={onCaptureStill}><Camera className="w-3.5 h-3.5 text-[#00D4DA]" aria-hidden="true" /></ExcatTooltipButton>
          <ExcatTooltipButton touchSize={isTouchLayout} label="Fullscreen" description={locale === 'en' ? 'Toggle fullscreen player' : 'Layar penuh player'} compact onClick={toggleFullscreen}><Maximize className="w-3.5 h-3.5" aria-hidden="true" /></ExcatTooltipButton>
        </div>
      </div>
    </div>
  );
}
