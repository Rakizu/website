// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { isHeavyRenderClip, type SmartSegmentStatus } from '@/lib/excat/host/smart-render-cache';
import { asTick, ticksToSeconds, type Tick } from '@/lib/excat/core/ticks';
import type { ClipItem, ExcatDocument, Lane } from '@/lib/excat/core/types';
import type { MediaVisualCache } from '@/hooks/excat/media-visual-cache';
import type { TimelineToolMode } from '@/hooks/excat/useTimelinePointer';
import { getTimelineThumbnail } from './timeline-image-cache';
import { classifyTimelineCanvasHit, clientXToTimelineTick, computeTimelineViewportWindow } from './timeline-viewport-math';

interface ExcatTimelineCanvasProps {
  readonly doc: ExcatDocument;
  readonly visualLanes: readonly Lane[];
  readonly selectedClipId: string | null;
  readonly pxPerSec: number;
  readonly widthPx: number;
  readonly scrollLeft?: number;
  readonly viewportWidth?: number;
  readonly toolMode: TimelineToolMode;
  readonly visualCache?: MediaVisualCache;
  readonly smartStatuses?: ReadonlyMap<string, SmartSegmentStatus>;
  readonly onSelectClip: (clipId: string | null) => void;
  readonly onBladeSplit: (clipId: string, at: Tick) => void;
  readonly onStartClipGesture?: (e: React.PointerEvent, clip: ClipItem, kind: 'move' | 'trim-left' | 'trim-right') => void;
  readonly onEmptyTrackSeek?: (at: Tick) => void;
  readonly onOpenContextMenu: (x: number, y: number, clip: ClipItem) => void;
  readonly onLongPressStart?: (x: number, y: number, clip: ClipItem) => void;
  readonly onLongPressMove?: (x: number, y: number) => void;
  readonly onLongPressEnd?: () => void;
}

const LANE_COLORS: Readonly<Record<Lane['kind'], string>> = {
  video: '#1B3A6B', audio: '#0F4C3A', title: '#3B2854', caption: '#523418', sticker: '#4A2442', effect: '#133D48',
};

export function ExcatTimelineCanvas(p: ExcatTimelineCanvasProps) {
  const { doc, visualLanes, selectedClipId, pxPerSec, widthPx, toolMode, visualCache, smartStatuses, onSelectClip, onBladeSplit, onOpenContextMenu } = p;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paintRafRef = useRef<number>(0);
  const seq = doc.sequences[doc.activeSequenceId];
  const heightPx = Math.max(48, visualLanes.length * 48);
  const win = useMemo(
    () => computeTimelineViewportWindow(p.scrollLeft ?? 0, p.viewportWidth ?? 1280, widthPx, pxPerSec),
    [p.scrollLeft, p.viewportWidth, widthPx, pxPerSec]
  );

  useEffect(() => {
    const winStart = win.offsetX;
    const winEnd = win.offsetX + win.canvasWidth;
    const paint = () => {
      paintRafRef.current = 0;
      const cvs = canvasRef.current;
      if (!cvs) return;
      const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
      const tw = Math.max(1, Math.round(win.canvasWidth * dpr));
      const th = Math.max(1, Math.round(heightPx * dpr));
      if (cvs.width !== tw || cvs.height !== th) { cvs.width = tw; cvs.height = th; }
      const ctx = cvs.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, -winStart * dpr, 0);
      ctx.clearRect(winStart, 0, win.canvasWidth, heightPx);

      const scheduleRepaint = () => {
        if (!paintRafRef.current) paintRafRef.current = window.requestAnimationFrame(paint);
      };

      const seamBadges: number[] = [];
      const clipsAll = Object.values(seq.clips);
      visualLanes.forEach((lane, laneIdx) => {
        const y = laneIdx * 48;
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.beginPath(); ctx.moveTo(winStart, y + 48); ctx.lineTo(winEnd, y + 48); ctx.stroke();

        for (let i = 0; i < clipsAll.length; i += 1) {
          const clip = clipsAll[i];
          if (clip.laneId !== lane.id) continue;
          if (clip.kind === 'transition') {
            const bx = Math.round(ticksToSeconds(asTick(clip.start + clip.length * 0.5)) * pxPerSec);
            if (bx + 12 >= winStart && bx - 12 <= winEnd) seamBadges.push(bx);
          }
          if (clip.id === selectedClipId) continue;
          const left = Math.round(ticksToSeconds(clip.start) * pxPerSec);
          const w = Math.max(24, Math.round(ticksToSeconds(clip.length) * pxPerSec));
          if (left + w < winStart || left > winEnd) continue;

          ctx.fillStyle = clip.disabled ? '#27272A' : LANE_COLORS[lane.kind];
          ctx.strokeStyle = 'rgba(255,255,255,0.16)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.roundRect(left, y + 4, w, 40, 5); ctx.fill(); ctx.stroke();

          const filmUrls = clip.mediaId && lane.kind === 'video' ? visualCache?.filmstrips.get(clip.mediaId) : undefined;
          if (filmUrls && filmUrls.length > 0 && w > 28) {
            ctx.save(); ctx.beginPath(); ctx.roundRect(left, y + 4, w, 40, 5); ctx.clip();
            const tiles = Math.max(1, Math.min(8, Math.floor(w / 42)));
            const tileW = w / tiles;
            for (let t = 0; t < tiles; t += 1) {
              const url = filmUrls[Math.min(filmUrls.length - 1, Math.floor((t / tiles) * filmUrls.length))];
              const im = getTimelineThumbnail(url, scheduleRepaint);
              if (im) { ctx.globalAlpha = 0.65; ctx.drawImage(im, left + t * tileW, y + 4, tileW + 1, 40); }
            }
            ctx.restore();
          }

          const peaks = clip.mediaId ? visualCache?.waveforms.get(clip.mediaId) : undefined;
          if (peaks && peaks.length > 0 && w > 36) {
            ctx.fillStyle = 'rgba(52, 211, 153, 0.6)';
            const bars = Math.min(peaks.length, Math.floor((w - 8) / 3));
            for (let b = 0; b < bars; b += 1) {
              const bh = Math.max(2, (peaks[Math.floor((b / bars) * peaks.length)] ?? 0) * 14);
              ctx.fillRect(left + 4 + b * 3, y + 40 - bh, 2, bh);
            }
          }

          const label = clip.title?.text || (clip.mediaId ? doc.media[clip.mediaId]?.name : undefined) || clip.effects[0]?.effectId || clip.kind;
          ctx.fillStyle = '#F4F4F5'; ctx.font = '600 10px Inter, sans-serif';
          ctx.save(); ctx.beginPath(); ctx.rect(left + 4, y + 6, Math.max(4, w - 8), 16); ctx.clip();
          ctx.fillText(label, left + 6, y + 18); ctx.restore();
          if (isHeavyRenderClip(clip)) {
            const st = smartStatuses?.get(clip.id) ?? 'uncached';
            ctx.fillStyle = st === 'cached' ? '#38BDF8' : st === 'rendering' ? '#FBBF24' : '#EF4444';
            ctx.fillRect(left + 3, y + 41, Math.max(8, w - 6), 2);
          }
        }
      });

      const videoIdx = visualLanes.findIndex((l) => l.kind === 'video');
      if (videoIdx >= 0 && seamBadges.length > 0) {
        const cy = videoIdx * 48 + 24;
        for (const bx of seamBadges) {
          ctx.fillStyle = '#071316'; ctx.strokeStyle = '#00D4DA'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.roundRect(bx - 9, cy - 9, 18, 18, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#00D4DA'; ctx.font = '700 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('⇄', bx, cy + 0.5);
        }
      }
    };
    paintRafRef.current = window.requestAnimationFrame(paint);
    return () => { if (paintRafRef.current) { window.cancelAnimationFrame(paintRafRef.current); paintRafRef.current = 0; } };
  }, [doc.media, heightPx, pxPerSec, selectedClipId, seq.clips, smartStatuses, visualCache, visualLanes, win.canvasWidth, win.offsetX]);
  const hitTest = (clientX: number, clientY: number) => {
    const cvs = canvasRef.current;
    if (!cvs) return null;
    const rect = cvs.getBoundingClientRect();
    return classifyTimelineCanvasHit(Object.values(seq.clips), visualLanes, rect.left, rect.top, win.offsetX, clientX, clientY, pxPerSec, ticksToSeconds);
  };
  return (
    <div style={{ position: 'relative', width: widthPx, height: heightPx }}>
      <canvas
        ref={canvasRef} style={{ position: 'absolute', left: win.offsetX, top: 0, width: win.canvasWidth, height: heightPx }} className="block"
        onPointerDown={(e) => {
          const r = hitTest(e.clientX, e.clientY);
          if (e.pointerType !== 'mouse' && r) p.onLongPressStart?.(e.clientX, e.clientY, r.clip);
          if (e.button === 0 && toolMode === 'select') {
            if (r) p.onStartClipGesture?.(e, r.clip, r.edgeKind);
            else { onSelectClip(null); p.onEmptyTrackSeek?.(clientXToTimelineTick(e.clientX, e.currentTarget.getBoundingClientRect().left, win.offsetX, pxPerSec)); }
          }
        }}
        onPointerMove={(e) => { p.onLongPressMove?.(e.clientX, e.clientY); }}
        onPointerUp={() => p.onLongPressEnd?.()} onPointerCancel={() => p.onLongPressEnd?.()}
        onClick={(e) => {
          e.stopPropagation();
          const res = hitTest(e.clientX, e.clientY);
          if (!res) { onSelectClip(null); return; }
          onSelectClip(res.clip.id);
          if (toolMode === 'blade') onBladeSplit(res.clip.id, res.tick);
        }}
        onContextMenu={(e) => {
          const res = hitTest(e.clientX, e.clientY);
          if (!res) return;
          e.preventDefault(); e.stopPropagation();
          onSelectClip(res.clip.id); onOpenContextMenu(e.clientX, e.clientY, res.clip);
        }}
      />
    </div>
  );
}
