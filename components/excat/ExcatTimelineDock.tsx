// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { secondsToTicks, ticksToSeconds, type Tick, type TickLen } from '@/lib/excat/core/ticks';
import type { ClipItem, ExcatDocument } from '@/lib/excat/core/types';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import { getTimelineToolLabels } from '@/lib/excat/i18n/tools-labels';
import type { TransientPlayheadListener } from '@/lib/excat/media/transient-store';
import type { MediaVisualCache } from '@/hooks/excat/media-visual-cache';
import { useTimelinePointer, type TimelineToolMode } from '@/hooks/excat/useTimelinePointer';
import { useTimelineTouchGestures } from '@/hooks/excat/useTimelineTouchGestures';
import { ExcatClipContextMenu } from './timeline/ExcatClipContextMenu';
import { ExcatSequenceTabs } from './timeline/ExcatSequenceTabs';
import { ExcatTimelineCanvas } from './timeline/ExcatTimelineCanvas';
import { ExcatTimelineClipCard } from './timeline/ExcatTimelineClipCard';
import { ExcatTimelineRuler } from './timeline/ExcatTimelineRuler';
import { ExcatTimelineToolbar } from './timeline/ExcatTimelineToolbar';
import { ExcatTimelineTrackHeaders } from './timeline/ExcatTimelineTrackHeaders';
import { useTimelineScrollViewport } from './timeline/useTimelineScrollViewport';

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
  readonly isTouchLayout?: boolean;
  readonly zoomFitRef?: React.MutableRefObject<(() => void) | null>;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly visualCache?: MediaVisualCache;
  readonly onSetToolMode: (m: TimelineToolMode) => void;
  readonly onToggleSnap: () => void;
  readonly onSelectClip: (clipId: string | null) => void;
  readonly onSeek: (at: Tick) => void;
  readonly onScrubStart?: (at: Tick) => void;
  readonly onScrubMove?: (at: Tick) => void;
  readonly onScrubEnd?: (at?: Tick) => void;
}

export function ExcatTimelineDock(p: ExcatTimelineDockProps) {
  const [pxPerSec, setPxPerSec] = useState(64);
  const [compactHdr, setCompactHdr] = useState(true);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; clip: ClipItem } | null>(null);
  const trackScrollRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const { scrollLeft, viewportWidth } = useTimelineScrollViewport(trackScrollRef);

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

  const { startClipGesture, abortClipGesture, clientXToTick, snapGuidePx } = useTimelinePointer({
    sequence, dispatcher: p.dispatcher, playhead: p.playhead, getPlayhead: p.getPlayhead, pxPerSec,
    snapEnabled: p.snapEnabled, toolMode: p.toolMode, trackListRef: trackScrollRef, onSelectClip: p.onSelectClip,
  });

  const touchG = useTimelineTouchGestures({
    scrollRef: trackScrollRef, pxPerSec, clientXToTick, onSeek: p.onSeek,
    onScrubStart: p.onScrubStart, onScrubMove: p.onScrubMove, onScrubEnd: p.onScrubEnd,
    onSetZoom: (px) => setPxPerSec(Math.max(16, Math.min(240, px))),
    onAbortClipGesture: abortClipGesture, onOpenContextMenu: (x, y, clip) => setCtxMenu({ x, y, clip }),
  });

  const nudgeClip = (clip: ClipItem, deltaSec: number) => {
    p.dispatcher.dispatch({ op: 'clipMove', clipIds: [clip.id], delta: secondsToTicks(Math.abs(deltaSec)) * (deltaSec < 0 ? -1 : 1) });
  };

  const handleZoomFit = () => {
    const el = trackScrollRef.current;
    const avail = el ? Math.max(240, el.clientWidth - 24) : 640;
    setPxPerSec(Math.max(16, Math.min(240, Math.floor(avail / Math.max(4, ticksToSeconds(p.durationTicks))))));
  };

  const { zoomFitRef } = p;
  useEffect(() => {
    if (!zoomFitRef) return;
    zoomFitRef.current = handleZoomFit;
    return () => { zoomFitRef.current = null; };
  });

  return (
    <section aria-label={p.t.timeline.trackHeader} className={`${p.isTouchLayout ? 'h-[208px]' : 'h-[256px] lg:h-[288px]'} bg-[#161619] border-t border-white/10 text-[#F4F4F5] flex flex-col shrink-0 select-none`}>
      <ExcatSequenceTabs doc={p.doc} dispatcher={p.dispatcher} labels={labels} />

      {!p.isTouchLayout && (
        <ExcatTimelineToolbar
          sequence={sequence} dispatcher={p.dispatcher} playhead={p.playhead} selectedClip={selectedClip} toolMode={p.toolMode}
          snapEnabled={p.snapEnabled} pxPerSec={pxPerSec} t={p.t} labels={labels} onSetToolMode={p.onSetToolMode}
          onToggleSnap={p.onToggleSnap} onClearSelection={() => p.onSelectClip(null)}
          onZoomDelta={(d) => setPxPerSec((z) => Math.max(16, Math.min(240, z + d)))}
          onSetZoom={(px) => setPxPerSec(Math.max(16, Math.min(240, px)))} onZoomFit={handleZoomFit}
        />
      )}

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <ExcatTimelineTrackHeaders visualLanes={visualLanes} dispatcher={p.dispatcher} t={p.t} isTouchLayout={p.isTouchLayout} compactHdr={compactHdr} onToggleCompact={() => setCompactHdr((v) => !v)} />

        <div
          ref={trackScrollRef}
          onPointerDown={touchG.onContainerPointerDown} onPointerMove={touchG.onContainerPointerMove}
          onPointerUp={touchG.onContainerPointerEnd} onPointerCancel={touchG.onContainerPointerEnd}
          onClick={() => p.onSelectClip(null)}
          className="flex-1 min-w-0 overflow-auto relative bg-[#0E0E11]"
        >
          <div style={{ width: timelineWidthPx }} className="relative min-h-full">
            <ExcatTimelineRuler
              scrollLeft={scrollLeft} viewportWidth={viewportWidth} totalSec={totalSec} pxPerSec={pxPerSec} markers={sequence.markers}
              onPointerDown={touchG.onRulerPointerDown} onPointerMove={touchG.onRulerPointerMove}
              onPointerUp={touchG.onRulerPointerEnd} onPointerCancel={touchG.onRulerPointerEnd}
            />

            <div className="relative">
              <ExcatTimelineCanvas
                doc={p.doc} visualLanes={visualLanes} selectedClipId={p.selectedClipId} pxPerSec={pxPerSec} widthPx={timelineWidthPx}
                scrollLeft={scrollLeft} viewportWidth={viewportWidth} toolMode={p.toolMode} visualCache={p.visualCache} onSelectClip={p.onSelectClip}
                onBladeSplit={(clipId, at) => p.dispatcher.dispatch({ op: 'clipSplit', clipIds: [clipId], at })}
                onStartClipGesture={startClipGesture} onEmptyTrackSeek={p.onSeek}
                onOpenContextMenu={(x, y, clip) => setCtxMenu({ x, y, clip })}
                onLongPressStart={touchG.startLongPress} onLongPressMove={touchG.moveLongPress} onLongPressEnd={touchG.cancelLongPress}
              />
              {selectedClip && (() => {
                const laneIdx = visualLanes.findIndex((l) => l.id === selectedClip.laneId);
                const lane = visualLanes[laneIdx];
                if (laneIdx < 0 || !lane) return null;
                return (
                  <div style={{ top: laneIdx * 48, height: 48 }} className="absolute left-0 right-0 pointer-events-none"><div className="pointer-events-auto relative h-full">
                    <ExcatTimelineClipCard
                      clip={selectedClip} laneKind={lane.kind} assetName={selectedClip.mediaId ? p.doc.media[selectedClip.mediaId]?.name : undefined}
                      leftPx={Math.round(ticksToSeconds(selectedClip.start) * pxPerSec)} widthPx={Math.max(24, Math.round(ticksToSeconds(selectedClip.length) * pxPerSec))}
                      selected isTouchLayout={p.isTouchLayout} toolMode={p.toolMode}
                      filmstripUrls={selectedClip.mediaId ? p.visualCache?.filmstrips.get(selectedClip.mediaId) : undefined}
                      waveformPeaks={selectedClip.mediaId ? p.visualCache?.waveforms.get(selectedClip.mediaId) : undefined}
                      labels={labels} onStartGesture={startClipGesture} onContextMenu={(e, c) => { e.preventDefault(); setCtxMenu({ x: e.clientX, y: e.clientY, clip: c }); }}
                      onNudge={nudgeClip} onLongPressStart={touchG.startLongPress} onLongPressMove={touchG.moveLongPress} onLongPressEnd={touchG.cancelLongPress}
                    />
                  </div></div>
                );
              })()}
            </div>

            {snapGuidePx !== null && <div style={{ left: snapGuidePx }} className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#00D4DA]/80 z-[8]" />}
            <div ref={cursorRef} style={{ transform: `translate3d(${playheadPx}px, 0, 0)` }} className="pointer-events-none absolute top-0 left-0 bottom-0 w-0.5 bg-[#00D4DA] z-10 will-change-transform">
              <div role="slider" aria-label="Playhead scrub handle" aria-valuemin={0} aria-valuemax={Math.round(totalSec)} aria-valuenow={Math.round(ticksToSeconds(p.getPlayhead?.() ?? p.playhead))} tabIndex={-1} onPointerDown={touchG.onRulerPointerDown} onPointerMove={touchG.onRulerPointerMove} onPointerUp={touchG.onRulerPointerEnd} onPointerCancel={touchG.onRulerPointerEnd} className="pointer-events-auto cursor-ew-resize -ml-[6px] w-3.5 h-3.5 rounded-b bg-[#00D4DA] shadow touch-none" />
            </div>
          </div>
        </div>
      </div>

      {ctxMenu && <ExcatClipContextMenu x={ctxMenu.x} y={ctxMenu.y} clip={ctxMenu.clip} playhead={p.getPlayhead?.() ?? p.playhead} dispatcher={p.dispatcher} t={p.t} labels={labels} onClose={() => setCtxMenu(null)} onClearSelection={() => p.onSelectClip(null)} />}
    </section>
  );
}
