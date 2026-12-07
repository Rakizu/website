// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import { Flag, FlipHorizontal, Maximize2, Plus, RotateCw, Scissors, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { Tick } from '@/lib/excat/core/ticks';
import type { ClipItem, Sequence } from '@/lib/excat/core/types';
import type { ExcatMessages } from '@/lib/excat/i18n/index';
import type { TimelineToolLabels } from '@/lib/excat/i18n/tools-labels';
import type { TimelineToolMode } from '@/hooks/excat/useTimelinePointer';
import {
  IconAutoSnap,
  IconDeleteLeft,
  IconDeleteRight,
  IconDetachAudio,
  IconFreezeFrame,
  IconLinkage,
  IconMagnetTrack,
  IconReverseClip,
  IconSelectCursor,
  IconSplitRazor,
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
  readonly onZoomFit: () => void;
}

export function ExcatTimelineToolbar(p: ExcatTimelineToolbarProps) {
  const c = p.selectedClip;
  const inside = Boolean(c && p.playhead > c.start && p.playhead < c.start + c.length);
  const canDetach = Boolean(c && c.kind === 'media' && c.mediaId && !c.audioMuted);

  return (
    <div className="h-9 px-2.5 border-b border-white/10 flex items-center justify-between gap-2 text-xs shrink-0 overflow-x-auto">
      <div className="flex items-center gap-1 shrink-0">
        <ExcatTooltipButton label={p.labels.selectTool} description={p.labels.selectTip} shortcut="A" active={p.toolMode === 'select'} compact onClick={() => p.onSetToolMode('select')}>
          <IconSelectCursor className="w-3.5 h-3.5" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label={p.labels.bladeTool} description={p.labels.bladeTip} shortcut="B" active={p.toolMode === 'blade'} compact onClick={() => p.onSetToolMode('blade')}>
          <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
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
        <ExcatTooltipButton label={p.labels.reverse} description={p.labels.reverseTip} active={Boolean(c?.reversed)} compact disabled={!c || c.kind !== 'media'} onClick={() => c && p.dispatcher.dispatch({ op: 'clipSetReversed', clipId: c.id, reversed: !c.reversed })}>
          <IconReverseClip className="w-3.5 h-3.5" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label={p.labels.mirror} description={p.labels.mirrorTip} active={Boolean(c?.transform.flipX)} compact disabled={!c} onClick={() => c && p.dispatcher.dispatch({ op: 'clipSetTransform', clipId: c.id, patch: { flipX: !c.transform.flipX } })}>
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
        {(['video', 'audio', 'title', 'caption'] as const).map((kind) => (
          <button key={kind} type="button" onClick={() => p.dispatcher.dispatch({ op: 'laneAdd', kind })} className="h-6 px-1.5 rounded bg-[#202026] hover:bg-[#2B2B33] border border-white/10 text-[10px] font-semibold text-[#D4D4D8] inline-flex items-center gap-0.5 cursor-pointer capitalize">
            <Plus className="w-2.5 h-2.5 text-[#00D4DA]" aria-hidden="true" /><span>{kind}</span>
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <ExcatTooltipButton label={p.t.timeline.magnetLabel} description={p.t.timeline.magnetTip} shortcut="P" active={p.sequence.magnetic} compact onClick={() => p.dispatcher.dispatch({ op: 'sequenceSetLinkage', magnetic: !p.sequence.magnetic })}>
          <IconMagnetTrack className="w-3.5 h-3.5" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label={p.labels.snap} description={p.t.timeline.snapTip} shortcut="N" active={p.snapEnabled} compact onClick={p.onToggleSnap}>
          <IconAutoSnap className="w-3.5 h-3.5" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label={p.labels.linkage} description={p.t.timeline.linkageTip} shortcut="Shift+L" active={p.sequence.linkedAudio} compact onClick={() => p.dispatcher.dispatch({ op: 'sequenceSetLinkage', linkedAudio: !p.sequence.linkedAudio })}>
          <IconLinkage className="w-3.5 h-3.5" />
        </ExcatTooltipButton>
        <span className="w-px h-4 bg-white/12 mx-0.5" />
        <ExcatTooltipButton label={p.labels.zoomFit} description={p.labels.zoomFitTip} shortcut="Shift+Z" compact onClick={p.onZoomFit}>
          <Maximize2 className="w-3 h-3" aria-hidden="true" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label="Zoom -" description={p.t.timeline.zoomOutTip} compact onClick={() => p.onZoomDelta(-16)}>
          <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
        </ExcatTooltipButton>
        <span className="text-[10px] font-mono text-[#A1A1AA] w-8 text-center">{p.pxPerSec}px</span>
        <ExcatTooltipButton label="Zoom +" description={p.t.timeline.zoomInTip} compact onClick={() => p.onZoomDelta(16)}>
          <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
        </ExcatTooltipButton>
      </div>
    </div>
  );
}
