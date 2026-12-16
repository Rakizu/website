// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Flag, FlipHorizontal, Maximize2, Plus, Redo2, RotateCw, Scissors, Trash2, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { Tick } from '@/lib/excat/core/ticks';
import type { ClipItem, LaneKind, Sequence } from '@/lib/excat/core/types';
import type { ExcatMessages } from '@/lib/excat/i18n/index';
import type { TimelineToolLabels } from '@/lib/excat/i18n/tools-labels';
import type { TimelineToolMode } from '@/hooks/excat/useTimelinePointer';
import { EXCAT_BTN_SECONDARY, EXCAT_FOCUS_RING, EXCAT_PRESS } from '../ui/button-styles';
import {
  IconAutoSnap, IconDeleteLeft, IconDeleteRight, IconDetachAudio, IconFreezeFrame,
  IconLinkage, IconMagnetTrack, IconReverseClip, IconSelectCursor, IconSplitRazor,
} from '../ui/ExcatIcons';
import { ExcatTooltipButton } from '../ui/ExcatTooltipButton';

interface ExcatTimelineToolbarProps {
  readonly sequence: Sequence;
  readonly dispatcher: ExcatDispatcher;
  readonly playhead: Tick;
  readonly selectedClip: ClipItem | null;
  readonly toolMode: TimelineToolMode;
  readonly snapEnabled: boolean;
  readonly pxPerSec: number;
  readonly t: ExcatMessages;
  readonly labels: TimelineToolLabels;
  readonly onSetToolMode: (m: TimelineToolMode) => void;
  readonly onToggleSnap: () => void;
  readonly onClearSelection: () => void;
  readonly onZoomDelta: (delta: number) => void;
  readonly onSetZoom: (px: number) => void;
  readonly onZoomFit: () => void;
}

const TRACK_KINDS: readonly { readonly kind: LaneKind; readonly label: string }[] = [
  { kind: 'video', label: 'Video Track' }, { kind: 'audio', label: 'Audio Track' },
  { kind: 'title', label: 'Text Track' }, { kind: 'caption', label: 'Caption Track' }, { kind: 'effect', label: 'Effect Track' },
];

export function ExcatTimelineToolbar(p: ExcatTimelineToolbarProps) {
  const c = p.selectedClip;
  const inside = Boolean(c && p.playhead > c.start && p.playhead < c.start + c.length);
  const canDetach = Boolean(c && c.kind === 'media' && c.mediaId && !c.audioMuted);
  const trackBtnRef = useRef<HTMLButtonElement>(null);
  const [trackPos, setTrackPos] = useState<{ readonly left: number; readonly bottom: number } | null>(null);

  useEffect(() => {
    if (!trackPos) return;
    const onDown = (e: MouseEvent) => { if (!trackBtnRef.current?.contains(e.target as Node)) setTrackPos(null); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setTrackPos(null); };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKey); };
  }, [trackPos]);

  const toggleTrackMenu = () => {
    if (trackPos) { setTrackPos(null); return; }
    const r = trackBtnRef.current?.getBoundingClientRect();
    if (r) setTrackPos({ left: Math.max(8, Math.min(window.innerWidth - 156, r.left)), bottom: window.innerHeight - r.top + 6 });
  };

  return (
    <div className="h-9 px-2.5 border-b border-white/10 flex items-center justify-between gap-2 text-xs shrink-0 overflow-x-auto">
      <div className="flex items-center gap-1 shrink-0">
        <ExcatTooltipButton label={p.labels.selectTool} description={p.labels.selectTip} shortcut="A" toggle active={p.toolMode === 'select'} compact onClick={() => p.onSetToolMode('select')}>
          <IconSelectCursor className="w-3.5 h-3.5" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label={p.labels.bladeTool} description={p.labels.bladeTip} shortcut="B" toggle active={p.toolMode === 'blade'} compact onClick={() => p.onSetToolMode('blade')}>
          <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label="Undo" description={p.t.topBar.undoTooltip} shortcut="Ctrl+Z" compact disabled={!p.dispatcher.canUndo} onClick={() => p.dispatcher.undo()}>
          <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label="Redo" description={p.t.topBar.redoTooltip} shortcut="Ctrl+Shift+Z" compact disabled={!p.dispatcher.canRedo} onClick={() => p.dispatcher.redo()}>
          <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
        </ExcatTooltipButton>
        <span className="w-px h-4 bg-white/12 mx-0.5" />
        <ExcatTooltipButton label={p.t.timeline.splitLabel} description={p.t.timeline.splitTip} shortcut="Ctrl+B / S" disabled={!inside} onClick={() => c && p.dispatcher.dispatch({ op: 'clipSplit', clipIds: [c.id], at: p.playhead })}>
          <IconSplitRazor className="w-3.5 h-3.5" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label={p.labels.deleteLeft} description={p.labels.deleteLeftTip} shortcut="Q" compact disabled={!inside} onClick={() => c && p.dispatcher.dispatch({ op: 'clipTrimRippleEdge', clipId: c.id, edge: 'left', at: p.playhead, ripple: true })}>
          <IconDeleteLeft className="w-3.5 h-3.5" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label={p.labels.deleteRight} description={p.labels.deleteRightTip} shortcut="W" compact disabled={!inside} onClick={() => c && p.dispatcher.dispatch({ op: 'clipTrimRippleEdge', clipId: c.id, edge: 'right', at: p.playhead, ripple: true })}>
          <IconDeleteRight className="w-3.5 h-3.5" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label={p.t.timeline.deleteLabel} description={p.t.timeline.deleteTip} shortcut="Del" danger compact disabled={!c} onClick={() => { if (c) { p.dispatcher.dispatch({ op: 'clipRemove', clipIds: [c.id] }); p.onClearSelection(); } }}>
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </ExcatTooltipButton>
        <span className="w-px h-4 bg-white/12 mx-0.5" />
        <ExcatTooltipButton label={p.labels.freeze} description={p.labels.freezeTip} compact disabled={!c || c.kind !== 'media'} onClick={() => c && p.dispatcher.dispatch({ op: 'clipFreezeFrame', clipId: c.id, at: p.playhead })}>
          <IconFreezeFrame className="w-3.5 h-3.5" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label={p.labels.reverse} description={p.labels.reverseTip} toggle active={Boolean(c?.reversed)} compact disabled={!c || c.kind !== 'media'} onClick={() => c && p.dispatcher.dispatch({ op: 'clipSetReversed', clipId: c.id, reversed: !c.reversed })}>
          <IconReverseClip className="w-3.5 h-3.5" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label={p.labels.mirror} description={p.labels.mirrorTip} toggle active={Boolean(c?.transform.flipX)} compact disabled={!c} onClick={() => c && p.dispatcher.dispatch({ op: 'clipSetTransform', clipId: c.id, patch: { flipX: !c.transform.flipX } })}>
          <FlipHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label={p.labels.rotate90} description={p.labels.rotate90Tip} compact disabled={!c} onClick={() => c && p.dispatcher.dispatch({ op: 'clipSetTransform', clipId: c.id, patch: { rotation: (c.transform.rotation + 90) % 360 } })}>
          <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label={p.labels.detachAudio} description={p.labels.detachAudioTip} compact disabled={!canDetach} onClick={() => c && p.dispatcher.dispatch({ op: 'clipDetachAudio', clipId: c.id })}>
          <IconDetachAudio className="w-3.5 h-3.5" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label={p.t.timeline.markerLabel} description={p.t.timeline.markerTip} shortcut="M" compact onClick={() => p.dispatcher.dispatch({ op: 'markerSet', at: p.playhead, label: 'Marker', kind: 'note' })}>
          <Flag className="w-3.5 h-3.5 text-[#00D4DA]" aria-hidden="true" />
        </ExcatTooltipButton>
        <span className="w-px h-4 bg-white/12 mx-0.5" />
        <button ref={trackBtnRef} type="button" onClick={toggleTrackMenu} aria-expanded={Boolean(trackPos)} aria-haspopup="menu" className={`h-7 px-2 rounded text-[11px] font-semibold inline-flex items-center gap-1 ${EXCAT_BTN_SECONDARY}`}>
          <Plus className="w-3 h-3 text-[#00D4DA]" aria-hidden="true" /><span>Track</span><ChevronDown className="w-3 h-3 text-[#A1A1AA]" aria-hidden="true" />
        </button>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <ExcatTooltipButton label={p.t.timeline.magnetLabel} description={p.t.timeline.magnetTip} shortcut="P" toggle active={p.sequence.magnetic} compact onClick={() => p.dispatcher.dispatch({ op: 'sequenceSetLinkage', magnetic: !p.sequence.magnetic })}>
          <IconMagnetTrack className="w-3.5 h-3.5" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label={p.labels.snap} description={p.t.timeline.snapTip} shortcut="N" toggle active={p.snapEnabled} compact onClick={p.onToggleSnap}>
          <IconAutoSnap className="w-3.5 h-3.5" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label={p.labels.linkage} description={p.t.timeline.linkageTip} shortcut="Shift+L" toggle active={p.sequence.linkedAudio} compact onClick={() => p.dispatcher.dispatch({ op: 'sequenceSetLinkage', linkedAudio: !p.sequence.linkedAudio })}>
          <IconLinkage className="w-3.5 h-3.5" />
        </ExcatTooltipButton>
        <span className="w-px h-4 bg-white/12 mx-0.5" />
        <ExcatTooltipButton label={p.labels.zoomFit} description={p.labels.zoomFitTip} shortcut="Shift+Z" compact onClick={p.onZoomFit}>
          <Maximize2 className="w-3 h-3" aria-hidden="true" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label="Zoom -" description={p.t.timeline.zoomOutTip} compact disabled={p.pxPerSec <= 16} onClick={() => p.onZoomDelta(-16)}>
          <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
        </ExcatTooltipButton>
        <input type="range" aria-label="Timeline zoom" min={16} max={240} step={4} value={p.pxPerSec} onChange={(e) => p.onSetZoom(Number(e.target.value))} className={`w-16 sm:w-20 accent-[#00D4DA] cursor-pointer ${EXCAT_FOCUS_RING}`} />
        <ExcatTooltipButton label="Zoom +" description={p.t.timeline.zoomInTip} compact disabled={p.pxPerSec >= 240} onClick={() => p.onZoomDelta(16)}>
          <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
        </ExcatTooltipButton>
      </div>

      {trackPos && (
        <div role="menu" style={{ left: trackPos.left, bottom: trackPos.bottom }} onPointerDown={(e) => e.stopPropagation()} className="fixed z-[260] w-36 p-1 rounded-lg bg-[#161619] border border-white/15 shadow-2xl space-y-0.5">
          {TRACK_KINDS.map((item) => (
            <button key={item.kind} type="button" role="menuitem" onClick={() => { p.dispatcher.dispatch({ op: 'laneAdd', kind: item.kind }); setTrackPos(null); }} className={`w-full px-2 py-1.5 rounded text-left text-[11px] font-medium text-[#E4E4E7] hover:bg-[#2B2B33] hover:text-white flex items-center gap-1.5 ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`}>
              <Plus className="w-3 h-3 text-[#00D4DA]" aria-hidden="true" /><span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
