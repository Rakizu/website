// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useRef } from 'react';
import { isHeavyRenderClip, type SmartSegmentStatus } from '@/lib/excat/host/smart-render-cache';
import { secondsToTicks, ticksToSeconds, type Tick } from '@/lib/excat/core/ticks';
import type { ClipItem, ExcatDocument, Lane } from '@/lib/excat/core/types';
import type { MediaVisualCache } from '@/hooks/excat/media-visual-cache';
import type { TimelineToolMode } from '@/hooks/excat/useTimelinePointer';

interface ExcatTimelineCanvasProps {
  readonly doc: ExcatDocument;
  readonly visualLanes: readonly Lane[];
  readonly selectedClipId: string | null;
  readonly pxPerSec: number;
  readonly widthPx: number;
  readonly toolMode: TimelineToolMode;
  readonly visualCache?: MediaVisualCache;
  readonly smartStatuses?: ReadonlyMap<string, SmartSegmentStatus>;
  readonly onSelectClip: (clipId: string | null) => void;
  readonly onBladeSplit: (clipId: string, at: Tick) => void;
  readonly onOpenContextMenu: (x: number, y: number, clip: ClipItem) => void;
}

const LANE_COLORS: Readonly<Record<Lane['kind'], string>> = {
  video: '#1B3A6B',
  audio: '#0F4C3A',
  title: '#3B2854',
  caption: '#523418',
  sticker: '#4A2442',
  effect: '#133D48',
};

export function ExcatTimelineCanvas({
  doc,
  visualLanes,
  selectedClipId,
  pxPerSec,
  widthPx,
  toolMode,
  visualCache,
  smartStatuses,
  onSelectClip,
  onBladeSplit,
  onOpenContextMenu,
}: ExcatTimelineCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const seq = doc.sequences[doc.activeSequenceId];
  const heightPx = Math.max(48, visualLanes.length * 48);

  useEffect(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    cvs.width = Math.max(1, Math.round(widthPx * dpr));
    cvs.height = Math.max(1, Math.round(heightPx * dpr));
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, widthPx, heightPx);

    visualLanes.forEach((lane, laneIdx) => {
      const y = laneIdx * 48;
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.moveTo(0, y + 48);
      ctx.lineTo(widthPx, y + 48);
      ctx.stroke();

      const clips = Object.values(seq.clips).filter((c) => c.laneId === lane.id);
      for (const clip of clips) {
        if (clip.id === selectedClipId) continue;
        const left = Math.round(ticksToSeconds(clip.start) * pxPerSec);
        const w = Math.max(24, Math.round(ticksToSeconds(clip.length) * pxPerSec));
        ctx.fillStyle = clip.disabled ? '#27272A' : LANE_COLORS[lane.kind];
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(left, y + 4, w, 40, 5);
        ctx.fill();
        ctx.stroke();

        const peaks = clip.mediaId ? visualCache?.waveforms.get(clip.mediaId) : undefined;
        if (peaks && peaks.length > 0 && w > 36) {
          ctx.fillStyle = 'rgba(52, 211, 153, 0.55)';
          const bars = Math.min(peaks.length, Math.floor((w - 8) / 3));
          for (let b = 0; b < bars; b += 1) {
            const pk = peaks[Math.floor((b / bars) * peaks.length)] ?? 0;
            const bh = Math.max(2, pk * 14);
            ctx.fillRect(left + 4 + b * 3, y + 40 - bh, 2, bh);
          }
        }

        const label = clip.title?.text || (clip.mediaId ? doc.media[clip.mediaId]?.name : undefined) || clip.effects[0]?.effectId || clip.kind;
        ctx.fillStyle = '#F4F4F5';
        ctx.font = '600 10px Inter, sans-serif';
        ctx.save();
        ctx.beginPath();
        ctx.rect(left + 4, y + 6, Math.max(4, w - 8), 16);
        ctx.clip();
        ctx.fillText(label, left + 6, y + 18);
        ctx.restore();
        if (isHeavyRenderClip(clip)) {
          const st = smartStatuses?.get(clip.id) ?? 'uncached';
          ctx.fillStyle = st === 'cached' ? '#38BDF8' : st === 'rendering' ? '#FBBF24' : '#EF4444';
          ctx.fillRect(left + 3, y + 41, Math.max(8, w - 6), 2);
        }
      }
    });
  }, [doc.media, heightPx, pxPerSec, selectedClipId, seq.clips, smartStatuses, visualCache, visualLanes, widthPx]);

  const hitTest = (e: React.MouseEvent<HTMLCanvasElement>): { readonly clip: ClipItem; readonly tick: Tick } | null => {
    const cvs = canvasRef.current;
    if (!cvs) return null;
    const rect = cvs.getBoundingClientRect();
    const x = Math.max(0, e.clientX - rect.left);
    const y = Math.max(0, e.clientY - rect.top);
    const lane = visualLanes[Math.floor(y / 48)];
    if (!lane) return null;
    const clickTick = secondsToTicks(x / pxPerSec);
    const hit = Object.values(seq.clips).find((c) => {
      if (c.laneId !== lane.id) return false;
      const left = Math.round(ticksToSeconds(c.start) * pxPerSec);
      const right = left + Math.max(24, Math.round(ticksToSeconds(c.length) * pxPerSec));
      return x >= left && x <= right;
    });
    return hit ? { clip: hit, tick: clickTick } : null;
  };

  return (
    <canvas
      ref={canvasRef}
      style={{ width: widthPx, height: heightPx }}
      className="block"
      onClick={(e) => {
        e.stopPropagation();
        const res = hitTest(e);
        if (!res) { onSelectClip(null); return; }
        onSelectClip(res.clip.id);
        if (toolMode === 'blade') onBladeSplit(res.clip.id, res.tick);
      }}
      onContextMenu={(e) => {
        const res = hitTest(e);
        if (!res) return;
        e.preventDefault();
        e.stopPropagation();
        onSelectClip(res.clip.id);
        onOpenContextMenu(e.clientX, e.clientY, res.clip);
      }}
    />
  );
}
