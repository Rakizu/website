// SPDX-License-Identifier: MIT
'use client';

import React, { useRef, useState } from 'react';
import { ArrowRightLeft, Film, Music, Plus, Sparkles, Type, Upload, Wand2 } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { asLen, secondsToTicks, type Tick } from '@/lib/excat/core/ticks';
import type { ExcatDocument, LaneKind, MediaAsset } from '@/lib/excat/core/types';
import { listEffects } from '@/lib/excat/effects/index';
import { BUILTIN_STICKER_SHAPES } from '@/lib/excat/text/shape-renderer';

type DockTab = 'media' | 'effects' | 'transitions' | 'text' | 'audio';

export interface ExternalLutPreset {
  readonly id: string;
  readonly name: string;
  readonly lutBase64: string;
}

interface ExcatLeftDockProps {
  readonly doc: ExcatDocument;
  readonly dispatcher: ExcatDispatcher;
  readonly selectedClipId: string | null;
  readonly playhead: Tick;
  readonly externalLuts?: readonly ExternalLutPreset[];
  readonly onImportMedia: (files: FileList) => void;
  readonly onImportSrt: (file: File) => void;
  readonly onImportCapCut: (file: File) => void;
  readonly onRunBeatMarkers: () => void;
  readonly onRunWhisperCaptions: () => void;
}

const TABS: readonly { id: DockTab; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'media', label: 'Media', Icon: Film },
  { id: 'effects', label: 'Efek', Icon: Sparkles },
  { id: 'transitions', label: 'Transisi', Icon: ArrowRightLeft },
  { id: 'text', label: 'Teks', Icon: Type },
  { id: 'audio', label: 'Audio/AI', Icon: Music },
];

export function ExcatLeftDock(p: ExcatLeftDockProps) {
  const [tab, setTab] = useState<DockTab>('media');
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const srtInputRef = useRef<HTMLInputElement>(null);
  const ccInputRef = useRef<HTMLInputElement>(null);
  const seq = p.doc.sequences[p.doc.activeSequenceId];

  const ensureLane = (kind: LaneKind): string | null => {
    const found = seq.laneOrder.find((id) => seq.lanes[id]?.kind === kind);
    if (found) return found;
    const res = p.dispatcher.dispatch({ op: 'laneAdd', kind });
    return res.ok ? res.changes.lanesChanged[0] : null;
  };

  const placeAsset = (asset: MediaAsset) => {
    const laneId = ensureLane(asset.kind === 'audio' ? 'audio' : 'video');
    if (laneId) {
      p.dispatcher.dispatch({ op: 'clipAdd', laneId, kind: 'media', mediaId: asset.id, start: p.playhead, length: asset.duration });
    }
  };

  const applyFx = (effectId: string, params: Record<string, number | string | boolean> = {}) => {
    if (!p.selectedClipId) return;
    p.dispatcher.dispatch({ op: 'effectAdd', clipId: p.selectedClipId, effectId, params });
  };

  const addTextOrShape = (kind: 'title' | 'caption' | 'shape', label: string, shapeId?: string) => {
    const laneId = ensureLane(kind === 'caption' ? 'caption' : kind === 'shape' ? 'sticker' : 'title');
    if (!laneId) return;
    const res = p.dispatcher.dispatch({
      op: 'clipAdd', laneId, kind, mediaId: null, start: p.playhead, length: asLen(secondsToTicks(3)),
      ...(kind === 'shape' ? {} : { title: { text: label, font: 'Inter', size: 0.055, color: '#FFFFFF', align: 'center', wordStyles: [] } }),
    });
    if (res.ok && kind === 'shape' && shapeId) {
      p.dispatcher.dispatch({ op: 'effectAdd', clipId: res.changes.clipsAdded[0], effectId: 'lut:cube17', params: { name: shapeId, strength: 0 } });
    }
  };

  return (
    <div className="flex min-h-0 shrink-0 border-r border-[#0B1E4D]/12 bg-[#FDFCFA]">
      <nav aria-label="Panel Aset EXCat" className="w-[60px] border-r border-[#0B1E4D]/10 p-1 flex flex-col gap-1 shrink-0">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" onClick={() => setTab(id)} aria-pressed={tab === id} className={`py-2 px-1 rounded-lg flex flex-col items-center gap-1 text-[10px] font-semibold cursor-pointer ${tab === id ? 'bg-[#E6EAF2] text-[#0B1E4D] font-bold' : 'text-[#4D5B7C] hover:bg-[#F8F7F4]'}`}>
            <Icon className="w-4 h-4" aria-hidden="true" /><span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="w-[248px] xl:w-[264px] p-2.5 overflow-y-auto space-y-2.5 text-xs">
        <input ref={mediaInputRef} type="file" multiple accept="video/*,audio/*,image/*" className="hidden" onChange={(e) => { if (e.target.files?.length) p.onImportMedia(e.target.files); e.target.value = ''; }} />
        <input ref={srtInputRef} type="file" accept=".srt,.vtt" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) p.onImportSrt(f); e.target.value = ''; }} />
        <input ref={ccInputRef} type="file" accept=".json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) p.onImportCapCut(f); e.target.value = ''; }} />

        {tab === 'media' && (
          <>
            <button type="button" onClick={() => mediaInputRef.current?.click()} className="w-full h-9 rounded-lg bg-[#1B45B4] hover:bg-[#1C429E] text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" /><span>Impor Video / Audio / Foto</span>
            </button>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => srtInputRef.current?.click()} className="h-7 px-2 rounded border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-[#E6EAF2] font-semibold text-[#141D33] cursor-pointer">Impor .SRT</button>
              <button type="button" onClick={() => ccInputRef.current?.click()} className="h-7 px-2 rounded border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-[#E6EAF2] font-semibold text-[#141D33] cursor-pointer">Draft CapCut</button>
            </div>
            <div className="space-y-1.5 pt-1">
              {Object.values(p.doc.media).length === 0 ? (
                <p className="text-[11px] text-[#4D5B7C] py-4 text-center">Belum ada media. Unggah video, audio, atau gambar untuk memulai.</p>
              ) : Object.values(p.doc.media).map((m) => (
                <div key={m.id} className="p-2 rounded-lg border border-[#0B1E4D]/12 bg-[#F8F7F4] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#141D33] truncate">{m.name}</div>
                    <div className="text-[10px] text-[#4D5B7C] uppercase">{m.kind} · {m.width ? `${m.width}x${m.height}` : 'Audio'}</div>
                  </div>
                  <button type="button" onClick={() => placeAsset(m)} title="Tambahkan ke timeline" aria-label={`Tambah ${m.name}`} className="w-7 h-7 rounded bg-[#0B1E4D] text-white inline-flex items-center justify-center shrink-0 cursor-pointer">
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {(tab === 'effects' || tab === 'transitions') && (
          <div className="space-y-1.5">
            {!p.selectedClipId && <p className="p-2 rounded bg-[#E6EAF2] text-[11px] text-[#0B1E4D] font-medium">Pilih satu klip di timeline terlebih dahulu untuk menerapkan efek.</p>}
            {tab === 'effects' && p.externalLuts?.map((lut) => (
              <button key={lut.id} type="button" disabled={!p.selectedClipId} onClick={() => applyFx('lut:cube17', { name: lut.name, lutBase64: lut.lutBase64, strength: 0.85 })} className="w-full p-2 rounded-lg border border-[#C79A45]/40 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-left disabled:opacity-45 cursor-pointer">
                <div className="font-bold text-[#0B1E4D]">LUT Studio: {lut.name}</div>
                <div className="text-[10px] text-[#4D5B7C]">Preset grading 3D LUT .cube/.xmp</div>
              </button>
            ))}
            {listEffects().filter((d) => tab === 'transitions' ? (d.category === 'transition' || d.category === 'animation') : (d.category === 'color' || d.category === 'stylize' || d.category === 'key' || d.category === 'mask')).map((desc) => (
              <button key={desc.id} type="button" disabled={!p.selectedClipId} onClick={() => applyFx(desc.id)} className="w-full p-2 rounded-lg border border-[#0B1E4D]/12 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-left disabled:opacity-45 cursor-pointer">
                <div className="font-bold text-[#141D33]">{desc.name}</div>
                <div className="text-[10px] text-[#4D5B7C] truncate">{desc.description}</div>
              </button>
            ))}
          </div>
        )}

        {tab === 'text' && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => addTextOrShape('title', 'Judul Utama')} className="h-8 rounded-lg bg-[#0B1E4D] text-white font-bold cursor-pointer">+ Judul</button>
              <button type="button" onClick={() => addTextOrShape('caption', 'Teks Subtitle')} className="h-8 rounded-lg border border-[#0B1E4D]/20 bg-[#F8F7F4] hover:bg-[#E6EAF2] font-bold text-[#0B1E4D] cursor-pointer">+ Caption</button>
            </div>
            <div className="text-[11px] font-bold text-[#4D5B7C] pt-1">Stiker &amp; Bentuk Vektor</div>
            {BUILTIN_STICKER_SHAPES.map((s) => (
              <button key={s.id} type="button" onClick={() => addTextOrShape('shape', s.name, s.id)} className="w-full p-2 rounded-lg border border-[#0B1E4D]/12 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-left font-semibold text-[#141D33] cursor-pointer">
                {s.name}
              </button>
            ))}
          </div>
        )}

        {tab === 'audio' && (
          <div className="space-y-2">
            <button type="button" onClick={p.onRunWhisperCaptions} className="w-full h-9 rounded-lg bg-[#0B1E4D] text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
              <Wand2 className="w-3.5 h-3.5" aria-hidden="true" /><span>Auto-Caption Whisper Lokal</span>
            </button>
            <button type="button" onClick={p.onRunBeatMarkers} className="w-full h-8 rounded-lg border border-[#0B1E4D]/20 bg-[#F8F7F4] hover:bg-[#E6EAF2] font-bold text-[#0B1E4D] cursor-pointer">
              Deteksi Beat Musik
            </button>
            {p.selectedClipId && (
              <button type="button" onClick={() => applyFx('audio:voice-cleanup')} className="w-full h-8 rounded-lg border border-[#0B1E4D]/20 bg-[#FDFCFA] hover:bg-[#E6EAF2] font-semibold text-[#141D33] cursor-pointer">
                + Pembersih Suara Klip (80Hz HPF)
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
