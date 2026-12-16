// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, Unlock, Volume2, VolumeX } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { secondsToTicks, ticksToSeconds, type Tick, type TickLen } from '@/lib/excat/core/ticks';
import type { ClipItem, ExcatDocument } from '@/lib/excat/core/types';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import { getTimelineToolLabels } from '@/lib/excat/i18n/tools-labels';
import type { TransientPlayheadListener } from '@/lib/excat/media/transient-store';
import type { MediaVisualCache } from '@/hooks/excat/media-visual-cache';
import { useTimelinePointer, type TimelineToolMode } from '@/hooks/excat/useTimelinePointer';
import { ExcatClipContextMenu } from './timeline/ExcatClipContextMenu';
import { ExcatSequenceTabs } from './timeline/ExcatSequenceTabs';
import { ExcatTimelineCanvas } from './timeline/ExcatTimelineCanvas';
import { ExcatTimelineClipCard } from './timeline/ExcatTimelineClipCard';
import { ExcatTimelineToolbar } from './timeline/ExcatTimelineToolbar';
import { EXCAT_FOCUS_RING, EXCAT_PRESS } from './ui/button-styles';

interface ExcatTimelineDockProps {
  readonly doc: ExcatDocument;
  readonly dispatcher: ExcatDispatcher;
  readonly playhead: Tick;
  readonly getPlayhead?: () => Tick;
  readonly subscribePlayhead?: (fn: TransientPlayheadListener) => () => void;
  readonly durationTicks: TickLen;
  readonly selectedClipId: string | null;
  readonly toolMode: TimelineToolMode;
  readonly snapEnabled: boolean;
  readonly zoomFitRef?: React.MutableRefObject<(() => void) | null>;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly visualCache?: MediaVisualCache;
  readonly onSetToolMode: (m: TimelineToolMode) => void;
  readonly onToggleSnap: () => void;
  readonly onSelectClip: (clipId: string | null) => void;
  readonly onSeek: (at: Tick) => void;
}

export function ExcatTimelineDock(p: ExcatTimelineDockProps) {
  const [pxPerSec, setPxPerSec] = useState(64);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; clip: ClipItem } | null>(null);
  const trackScrollRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);

  const sequence = p.doc.sequences[p.doc.activeSequenceId];
  const labels = getTimelineToolLabels(p.locale);
  const selectedClip = p.selectedClipId ? sequence.clips[p.selectedClipId] ?? null : null;
  const totalSec = Math.max(12, ticksToSeconds(p.durationTicks) + 4);
  const timelineWidthPx = Math.round(totalSec * pxPerSec);
  const playheadPx = Math.round(ticksToSeconds(p.getPlayhead?.() ?? p.playhead) * pxPerSec);
  const visualLanes = [...sequence.laneOrder].reverse().map((id) => sequence.lanes[id]).filter(Boolean);

  const subscribePlayhead = p.subscribePlayhead;
  useEffect(() => {
    if (cursorRef.current) cursorRef.current.style.transform = `translate3d(${playheadPx}px, 0, 0)`;
    if (!subscribePlayhead) return;
    return subscribePlayhead((t) => {
      if (cursorRef.current) cursorRef.current.style.transform = `translate3d(${Math.round(ticksToSeconds(t) * pxPerSec)}px, 0, 0)`;
    });
  }, [subscribePlayhead, playheadPx, pxPerSec]);

  const { startClipGesture, clientXToTick, snapGuidePx } = useTimelinePointer({
    sequence, dispatcher: p.dispatcher, playhead: p.playhead, pxPerSec,
    snapEnabled: p.snapEnabled, toolMode: p.toolMode, trackListRef: trackScrollRef, onSelectClip: p.onSelectClip,
  });

  const nudgeClip = (clip: ClipItem, deltaSec: number) => {
    const deltaTicks = secondsToTicks(Math.abs(deltaSec)) * (deltaSec < 0 ? -1 : 1);
    p.dispatcher.dispatch({ op: 'clipMove', clipIds: [clip.id], delta: deltaTicks });
  };

  const handleZoomFit = () => {
    const el = trackScrollRef.current;
    const avail = el ? Math.max(320, el.clientWidth - 32) : 640;
    const seqSec = Math.max(4, ticksToSeconds(p.durationTicks));
    setPxPerSec(Math.max(16, Math.min(240, Math.floor(avail / seqSec))));
  };

  const { zoomFitRef } = p;
  useEffect(() => {
    if (!zoomFitRef) return;
    zoomFitRef.current = handleZoomFit;
    return () => { zoomFitRef.current = null; };
  });

  return (
    <section aria-label={p.t.timeline.trackHeader} className="h-[256px] lg:h-[288px] bg-[#161619] border-t border-white/10 text-[#F4F4F5] flex flex-col shrink-0">
      <ExcatSequenceTabs doc={p.doc} dispatcher={p.dispatcher} labels={labels} />

      <ExcatTimelineToolbar
        sequence={sequence}
        dispatcher={p.dispatcher}
        playhead={p.playhead}
        selectedClip={selectedClip}
        toolMode={p.toolMode}
        snapEnabled={p.snapEnabled}
        pxPerSec={pxPerSec}
        t={p.t}
        labels={labels}
        onSetToolMode={p.onSetToolMode}
        onToggleSnap={p.onToggleSnap}
        onClearSelection={() => p.onSelectClip(null)}
        onZoomDelta={(d) => setPxPerSec((z) => Math.max(16, Math.min(240, z + d)))}
        onSetZoom={(px) => setPxPerSec(Math.max(16, Math.min(240, px)))}
        onZoomFit={handleZoomFit}
      />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div className="w-[144px] shrink-0 border-r border-white/10 bg-[#141417] overflow-y-auto">
          <div className="h-6 border-b border-white/10 px-2 flex items-center text-[10px] font-bold uppercase text-[#A1A1AA]">{p.t.timeline.trackHeader}</div>
          {visualLanes.map((lane) => (
            <div key={lane.id} className="h-12 px-2 border-b border-white/6 flex items-center justify-between gap-1 text-[11px]">
              <span className="font-medium text-[#E4E4E7] truncate">{lane.name}</span>
              <div className="flex items-center gap-0.5 shrink-0">
                <button type="button" onClick={() => p.dispatcher.dispatch({ op: 'laneToggle', laneId: lane.id, field: 'muted', value: !lane.muted })} title={p.t.timeline.muteTrackTip} aria-label={`${p.t.timeline.muteTrackTip} ${lane.name}`} aria-pressed={lane.muted} className={`w-6 h-6 rounded inline-flex items-center justify-center ${EXCAT_PRESS} ${EXCAT_FOCUS_RING} ${lane.muted ? 'bg-red-500/15 hover:bg-red-500/25' : 'hover:bg-[#2B2B33]'}`}>
                  {lane.muted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-[#A1A1AA]" />}
                </button>
                <button type="button" onClick={() => p.dispatcher.dispatch({ op: 'laneToggle', laneId: lane.id, field: 'hidden', value: !lane.hidden })} title={p.t.timeline.hideTrackTip} aria-label={`${p.t.timeline.hideTrackTip} ${lane.name}`} aria-pressed={lane.hidden} className={`w-6 h-6 rounded inline-flex items-center justify-center ${EXCAT_PRESS} ${EXCAT_FOCUS_RING} ${lane.hidden ? 'bg-red-500/15 hover:bg-red-500/25' : 'hover:bg-[#2B2B33]'}`}>
                  {lane.hidden ? <EyeOff className="w-3.5 h-3.5 text-red-400" /> : <Eye className="w-3.5 h-3.5 text-[#A1A1AA]" />}
                </button>
                <button type="button" onClick={() => p.dispatcher.dispatch({ op: 'laneToggle', laneId: lane.id, field: 'locked', value: !lane.locked })} title={p.t.timeline.lockTrackTip} aria-label={`${p.t.timeline.lockTrackTip} ${lane.name}`} aria-pressed={lane.locked} className={`w-6 h-6 rounded inline-flex items-center justify-center ${EXCAT_PRESS} ${EXCAT_FOCUS_RING} ${lane.locked ? 'bg-[#00D4DA]/15 hover:bg-[#00D4DA]/25' : 'hover:bg-[#2B2B33]'}`}>
                  {lane.locked ? <Lock className="w-3.5 h-3.5 text-[#00D4DA]" /> : <Unlock className="w-3.5 h-3.5 text-[#A1A1AA]" />}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div ref={trackScrollRef} className="flex-1 min-w-0 overflow-auto relative bg-[#0E0E11]" onClick={() => p.onSelectClip(null)}>
          <div style={{ width: timelineWidthPx }} className="relative min-h-full">
            <div
              onPointerDown={(e) => p.onSeek(clientXToTick(e.clientX, trackScrollRef.current))}
              onPointerMove={(e) => { if (e.buttons === 1) p.onSeek(clientXToTick(e.clientX, trackScrollRef.current)); }}
              className="h-6 border-b border-white/10 bg-[#161619] relative cursor-ew-resize select-none"
            >
              {Array.from({ length: Math.ceil(totalSec) + 1 }, (_, s) => (
                <div key={s} style={{ left: s * pxPerSec }} className="absolute top-0 bottom-0 border-l border-white/15 pl-1 text-[9px] font-mono text-[#71717A]">{s}s</div>
              ))}
              {sequence.markers.map((m) => (
                <div key={m.id} style={{ left: Math.round(ticksToSeconds(m.at) * pxPerSec) }} title={m.label} className="absolute bottom-0 w-1.5 h-2.5 bg-[#00D4DA]" />
              ))}
            </div>

            <div className="relative">
              <ExcatTimelineCanvas doc={p.doc} visualLanes={visualLanes} selectedClipId={p.selectedClipId} pxPerSec={pxPerSec} widthPx={timelineWidthPx} toolMode={p.toolMode} visualCache={p.visualCache} onSelectClip={p.onSelectClip} onBladeSplit={(clipId, at) => p.dispatcher.dispatch({ op: 'clipSplit', clipIds: [clipId], at })} onOpenContextMenu={(x, y, clip) => setCtxMenu({ x, y, clip })} />
              {selectedClip && (() => {
                const laneIdx = visualLanes.findIndex((l) => l.id === selectedClip.laneId);
                const lane = visualLanes[laneIdx];
                if (laneIdx < 0 || !lane) return null;
                return (
                  <div style={{ top: laneIdx * 48, height: 48 }} className="absolute left-0 right-0 pointer-events-none"><div className="pointer-events-auto relative h-full">
                    <ExcatTimelineClipCard clip={selectedClip} laneKind={lane.kind} assetName={selectedClip.mediaId ? p.doc.media[selectedClip.mediaId]?.name : undefined} leftPx={Math.round(ticksToSeconds(selectedClip.start) * pxPerSec)} widthPx={Math.max(24, Math.round(ticksToSeconds(selectedClip.length) * pxPerSec))} selected toolMode={p.toolMode} filmstripUrls={selectedClip.mediaId ? p.visualCache?.filmstrips.get(selectedClip.mediaId) : undefined} waveformPeaks={selectedClip.mediaId ? p.visualCache?.waveforms.get(selectedClip.mediaId) : undefined} labels={labels} onStartGesture={startClipGesture} onContextMenu={(e, c) => { e.preventDefault(); setCtxMenu({ x: e.clientX, y: e.clientY, clip: c }); }} onNudge={nudgeClip} />
                  </div></div>
                );
              })()}
            </div>

            {snapGuidePx !== null && <div style={{ left: snapGuidePx }} className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#00D4DA]/80 z-[8]" />}
            <div ref={cursorRef} style={{ transform: `translate3d(${playheadPx}px, 0, 0)` }} className="pointer-events-none absolute top-0 left-0 bottom-0 w-0.5 bg-[#00D4DA] z-10 will-change-transform" />
          </div>
        </div>
      </div>

      {ctxMenu && <ExcatClipContextMenu x={ctxMenu.x} y={ctxMenu.y} clip={ctxMenu.clip} playhead={p.getPlayhead?.() ?? p.playhead} dispatcher={p.dispatcher} t={p.t} labels={labels} onClose={() => setCtxMenu(null)} onClearSelection={() => p.onSelectClip(null)} />}
    </section>
  );
}
