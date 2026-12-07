// SPDX-License-Identifier: MIT
'use client';

import React, { useRef, useState } from 'react';
import { Eye, EyeOff, Flag, Lock, Plus, Scissors, Trash2, Unlock, Volume2, VolumeX, ZoomIn, ZoomOut } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { asTick, secondsToTicks, ticksToSeconds, type Tick, type TickLen } from '@/lib/excat/core/ticks';
import type { ClipItem, LaneKind, Sequence } from '@/lib/excat/core/types';

interface ExcatTimelineDockProps {
  readonly sequence: Sequence;
  readonly dispatcher: ExcatDispatcher;
  readonly playhead: Tick;
  readonly durationTicks: TickLen;
  readonly selectedClipId: string | null;
  readonly onSelectClip: (clipId: string | null) => void;
  readonly onSeek: (at: Tick) => void;
}

function clipBgClass(kind: ClipItem['kind'], laneKind?: LaneKind): string {
  if (kind === 'title' || kind === 'caption') return 'bg-[#C79A45] text-[#0B1E4D] border-[#0B1E4D]/35';
  if (kind === 'shape') return 'bg-[#4D5B7C] text-white border-white/25';
  if (laneKind === 'audio') return 'bg-[#0B1E4D] text-white border-white/25';
  return 'bg-[#1B45B4] text-white border-white/30';
}

export function ExcatTimelineDock(p: ExcatTimelineDockProps) {
  const [pxPerSec, setPxPerSec] = useState(64);
  const trackScrollRef = useRef<HTMLDivElement>(null);
  const totalSec = Math.max(12, ticksToSeconds(p.durationTicks) + 4);
  const timelineWidthPx = Math.round(totalSec * pxPerSec);
  const playheadPx = Math.round(ticksToSeconds(p.playhead) * pxPerSec);
  const visualLanes = [...p.sequence.laneOrder].reverse().map((id) => p.sequence.lanes[id]).filter(Boolean);

  const scrubFromClientX = (clientX: number) => {
    const el = trackScrollRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, clientX - rect.left + el.scrollLeft);
    p.onSeek(asTick(secondsToTicks(x / pxPerSec)));
  };

  const nudgeClip = (clip: ClipItem, deltaSec: number) => {
    const deltaTicks = secondsToTicks(Math.abs(deltaSec)) * (deltaSec < 0 ? -1 : 1);
    p.dispatcher.dispatch({ op: 'clipMove', clipIds: [clip.id], delta: deltaTicks });
  };

  return (
    <section aria-label="Timeline Multi-Track EXCat" className="h-[236px] lg:h-[260px] bg-[#FDFCFA] border-t border-[#0B1E4D]/15 flex flex-col shrink-0">
      <div className="h-8 px-2.5 border-b border-[#0B1E4D]/12 flex items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto">
          <button type="button" disabled={!p.selectedClipId} onClick={() => p.selectedClipId && p.dispatcher.dispatch({ op: 'clipSplit', clipIds: [p.selectedClipId], at: p.playhead })} title="Potong di playhead (S)" className="h-6 px-2 rounded border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-[#E6EAF2] font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer">
            <Scissors className="w-3 h-3" aria-hidden="true" /><span>Split</span>
          </button>
          <button type="button" disabled={!p.selectedClipId} onClick={() => { if (p.selectedClipId) { p.dispatcher.dispatch({ op: 'clipRemove', clipIds: [p.selectedClipId] }); p.onSelectClip(null); } }} title="Hapus klip (Delete)" className="h-6 px-2 rounded border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-red-50 text-red-700 font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer">
            <Trash2 className="w-3 h-3" aria-hidden="true" /><span>Hapus</span>
          </button>
          <button type="button" onClick={() => p.dispatcher.dispatch({ op: 'markerSet', at: p.playhead, label: 'Catatan', kind: 'note' })} title="Tambah marker (M)" className="h-6 px-2 rounded border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-[#E6EAF2] font-semibold inline-flex items-center gap-1 cursor-pointer">
            <Flag className="w-3 h-3 text-[#C79A45]" aria-hidden="true" /><span className="hidden sm:inline">Marker</span>
          </button>
          <span className="w-px h-4 bg-[#0B1E4D]/15 mx-0.5" />
          {(['video', 'audio', 'title', 'caption'] as const).map((kind) => (
            <button key={kind} type="button" onClick={() => p.dispatcher.dispatch({ op: 'laneAdd', kind })} className="h-6 px-2 rounded bg-[#F8F7F4] hover:bg-[#E6EAF2] border border-[#0B1E4D]/12 text-[11px] font-semibold inline-flex items-center gap-0.5 cursor-pointer capitalize">
              <Plus className="w-3 h-3" aria-hidden="true" /><span>{kind}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button type="button" onClick={() => setPxPerSec((z) => Math.max(20, z - 16))} aria-label="Perkecil zoom timeline" className="w-6 h-6 rounded hover:bg-[#E6EAF2] inline-flex items-center justify-center cursor-pointer">
            <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <span className="text-[10px] font-mono font-bold w-10 text-center">{pxPerSec}px</span>
          <button type="button" onClick={() => setPxPerSec((z) => Math.min(240, z + 16))} aria-label="Perbesar zoom timeline" className="w-6 h-6 rounded hover:bg-[#E6EAF2] inline-flex items-center justify-center cursor-pointer">
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div className="w-[128px] shrink-0 border-r border-[#0B1E4D]/12 bg-[#F8F7F4] overflow-y-auto">
          <div className="h-6 border-b border-[#0B1E4D]/12 px-2 flex items-center text-[10px] font-bold uppercase text-[#4D5B7C]">Track</div>
          {visualLanes.map((lane) => (
            <div key={lane.id} className="h-11 px-2 border-b border-[#0B1E4D]/10 flex items-center justify-between gap-1 text-[11px]">
              <span className="font-bold text-[#0B1E4D] truncate">{lane.name}</span>
              <div className="flex items-center gap-0.5 shrink-0">
                <button type="button" onClick={() => p.dispatcher.dispatch({ op: 'laneToggle', laneId: lane.id, field: 'muted', value: !lane.muted })} aria-label={`Mute ${lane.name}`} className="w-5 h-5 rounded hover:bg-[#E6EAF2] inline-flex items-center justify-center cursor-pointer">
                  {lane.muted ? <VolumeX className="w-3 h-3 text-red-700" /> : <Volume2 className="w-3 h-3 text-[#4D5B7C]" />}
                </button>
                <button type="button" onClick={() => p.dispatcher.dispatch({ op: 'laneToggle', laneId: lane.id, field: 'hidden', value: !lane.hidden })} aria-label={`Sembunyikan ${lane.name}`} className="w-5 h-5 rounded hover:bg-[#E6EAF2] inline-flex items-center justify-center cursor-pointer">
                  {lane.hidden ? <EyeOff className="w-3 h-3 text-red-700" /> : <Eye className="w-3 h-3 text-[#4D5B7C]" />}
                </button>
                <button type="button" onClick={() => p.dispatcher.dispatch({ op: 'laneToggle', laneId: lane.id, field: 'locked', value: !lane.locked })} aria-label={`Kunci ${lane.name}`} className="w-5 h-5 rounded hover:bg-[#E6EAF2] inline-flex items-center justify-center cursor-pointer">
                  {lane.locked ? <Lock className="w-3 h-3 text-[#C79A45]" /> : <Unlock className="w-3 h-3 text-[#4D5B7C]" />}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div ref={trackScrollRef} className="flex-1 min-w-0 overflow-auto relative bg-[#E6EAF2]/45">
          <div style={{ width: timelineWidthPx }} className="relative min-h-full">
            <div
              onPointerDown={(e) => scrubFromClientX(e.clientX)}
              onPointerMove={(e) => { if (e.buttons === 1) scrubFromClientX(e.clientX); }}
              className="h-6 border-b border-[#0B1E4D]/15 bg-[#F8F7F4] relative cursor-ew-resize select-none"
            >
              {Array.from({ length: Math.ceil(totalSec) + 1 }, (_, s) => (
                <div key={s} style={{ left: s * pxPerSec }} className="absolute top-0 bottom-0 border-l border-[#0B1E4D]/20 pl-1 text-[9px] font-mono text-[#4D5B7C]">
                  {s}s
                </div>
              ))}
              {p.sequence.markers.map((m) => (
                <div key={m.id} style={{ left: Math.round(ticksToSeconds(m.at) * pxPerSec) }} title={m.label} className="absolute bottom-0 w-1.5 h-2.5 bg-[#C79A45]" />
              ))}
            </div>

            {visualLanes.map((lane) => {
              const clips = Object.values(p.sequence.clips).filter((c) => c.laneId === lane.id);
              return (
                <div key={lane.id} className="h-11 border-b border-[#0B1E4D]/10 relative">
                  {clips.map((clip) => {
                    const leftPx = Math.round(ticksToSeconds(clip.start) * pxPerSec);
                    const widthPx = Math.max(22, Math.round(ticksToSeconds(clip.length) * pxPerSec));
                    const isSelected = clip.id === p.selectedClipId;
                    return (
                      <div
                        key={clip.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => p.onSelectClip(clip.id)}
                        onKeyDown={(e) => { if (e.key === 'ArrowLeft') nudgeClip(clip, -0.2); if (e.key === 'ArrowRight') nudgeClip(clip, 0.2); }}
                        style={{ left: leftPx, width: widthPx }}
                        className={`absolute top-1.5 bottom-1.5 rounded-md border px-2 flex items-center justify-between gap-1 text-[11px] font-semibold truncate cursor-pointer select-none ${clipBgClass(clip.kind, lane.kind)} ${
                          isSelected ? 'ring-2 ring-[#C79A45]' : ''
                        }`}
                      >
                        <span className="truncate">{clip.title?.text || clip.id}</span>
                      </div>
                    );
                  })}
                </div>
              );
            })}

            <div style={{ left: playheadPx }} className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#C79A45] z-10" />
          </div>
        </div>
      </div>
    </section>
  );
}
