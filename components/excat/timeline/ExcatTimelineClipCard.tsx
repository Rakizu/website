// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import { ticksToSeconds } from '@/lib/excat/core/ticks';
import type { ClipItem, LaneKind } from '@/lib/excat/core/types';
import type { TimelineToolLabels } from '@/lib/excat/i18n/tools-labels';
import type { TimelineToolMode } from '@/hooks/excat/useTimelinePointer';

interface ExcatTimelineClipCardProps {
  readonly clip: ClipItem;
  readonly laneKind: LaneKind;
  readonly assetName?: string;
  readonly leftPx: number;
  readonly widthPx: number;
  readonly selected: boolean;
  readonly toolMode: TimelineToolMode;
  readonly filmstripUrls?: readonly string[];
  readonly waveformPeaks?: Float32Array;
  readonly labels: TimelineToolLabels;
  readonly onStartGesture: (e: React.PointerEvent, clip: ClipItem, kind: 'move' | 'trim-left' | 'trim-right') => void;
  readonly onContextMenu: (e: React.MouseEvent, clip: ClipItem) => void;
  readonly onNudge: (clip: ClipItem, deltaSec: number) => void;
}

function clipToneClass(kind: ClipItem['kind'], laneKind: LaneKind, disabled?: boolean): string {
  const dim = disabled ? 'opacity-45 grayscale' : '';
  if (kind === 'transition' || kind === 'effect' || laneKind === 'effect') return `bg-[#4B3B8C] text-white border-[#818CF8]/45 ${dim}`;
  if (kind === 'title' || kind === 'caption') return `bg-[#7A355B] text-white border-[#F472B6]/45 ${dim}`;
  if (kind === 'shape') return `bg-[#5B4578] text-white border-[#C084FC]/45 ${dim}`;
  if (laneKind === 'audio') return `bg-[#17644E] text-white border-[#34D399]/45 ${dim}`;
  return `bg-[#1C4E78] text-white border-[#38BDF8]/45 ${dim}`;
}

export function ExcatTimelineClipCard({
  clip,
  laneKind,
  assetName,
  leftPx,
  widthPx,
  selected,
  toolMode,
  filmstripUrls,
  waveformPeaks,
  labels,
  onStartGesture,
  onContextMenu,
  onNudge,
}: ExcatTimelineClipCardProps) {
  const titleText = clip.title?.text || assetName || clip.id;
  const durLabel = `${ticksToSeconds(clip.length).toFixed(1)}s`;
  const thumbCount = Math.max(1, Math.min(8, Math.floor(widthPx / 48)));
  const waveBars = Math.min(48, Math.max(8, Math.floor(widthPx / 4)));

  return (
    <div
      role="button"
      tabIndex={0}
      onPointerDown={(e) => { if (e.button === 0) onStartGesture(e, clip, 'move'); }}
      onContextMenu={(e) => onContextMenu(e, clip)}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft') onNudge(clip, -0.2); if (e.key === 'ArrowRight') onNudge(clip, 0.2); }}
      style={{ left: leftPx, width: widthPx }}
      className={`group absolute top-1 bottom-1 rounded border overflow-hidden select-none ${
        toolMode === 'blade' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
      } ${clipToneClass(clip.kind, laneKind, clip.disabled)} ${selected ? 'ring-2 ring-[#00D4DA] z-[5]' : ''}`}
    >
      {filmstripUrls && filmstripUrls.length > 0 && clip.kind === 'media' && laneKind === 'video' && (
        <div className="absolute inset-0 flex pointer-events-none opacity-65">
          {Array.from({ length: thumbCount }, (_, i) => {
            const url = filmstripUrls[Math.min(filmstripUrls.length - 1, Math.floor((i / thumbCount) * filmstripUrls.length))];
            return (
              <div key={i} className="flex-1 h-full bg-cover bg-center border-r border-black/25 last:border-r-0" style={{ backgroundImage: `url(${url})` }} />
            );
          })}
        </div>
      )}

      {waveformPeaks && waveformPeaks.length > 0 && clip.kind === 'media' && !clip.audioMuted && (
        <div className={`pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-[1px] px-0.5 ${laneKind === 'audio' ? 'top-3.5 opacity-85' : 'h-2.5 bg-black/35 opacity-80'}`}>
          {Array.from({ length: waveBars }, (_, i) => {
            const pk = waveformPeaks[Math.min(waveformPeaks.length - 1, Math.floor((i / waveBars) * waveformPeaks.length))] ?? 0;
            return <div key={i} className="flex-1 bg-[#34D399] rounded-t-[1px]" style={{ height: `${Math.max(12, Math.round(pk * 100))}%` }} />;
          })}
        </div>
      )}

      <div className="relative z-[1] h-4 px-2 flex items-center justify-between gap-1 text-[10px] font-semibold bg-black/35 truncate">
        <span className="truncate">{titleText}</span>
        <span className="font-mono text-[9px] text-white/80 shrink-0">
          {clip.disabled ? `${labels.disabledBadge} · ` : clip.freezeFrame ? `${labels.freezeBadge} · ` : clip.reversed ? `${labels.reversedBadge} · ` : ''}
          {durLabel}
        </span>
      </div>

      {toolMode === 'select' && (
        <>
          <div
            onPointerDown={(e) => onStartGesture(e, clip, 'trim-left')}
            className={`absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize z-[2] ${selected ? 'bg-[#00D4DA]/80' : 'opacity-0 group-hover:opacity-100 bg-white/50'}`}
          />
          <div
            onPointerDown={(e) => onStartGesture(e, clip, 'trim-right')}
            className={`absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize z-[2] ${selected ? 'bg-[#00D4DA]/80' : 'opacity-0 group-hover:opacity-100 bg-white/50'}`}
          />
        </>
      )}
    </div>
  );
}
