// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import { Diamond, Trash2 } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { ClipItem, Sequence } from '@/lib/excat/core/types';
import { getEffectDescriptor } from '@/lib/excat/effects/index';
import { EXPORT_FPS_OPTIONS } from '@/lib/excat/export/export-capabilities';

interface ExcatInspectorPanelProps {
  readonly sequence: Sequence;
  readonly selectedClip: ClipItem | null;
  readonly dispatcher: ExcatDispatcher;
  readonly clipProgress: number;
}

export function ExcatInspectorPanel({ sequence, selectedClip, dispatcher, clipProgress }: ExcatInspectorPanelProps) {
  if (!selectedClip) {
    return (
      <aside aria-label="Pengaturan Sequence EXCat" className="w-full lg:w-[324px] xl:w-[352px] shrink-0 bg-[#FDFCFA] border-t lg:border-t-0 lg:border-l border-[#0B1E4D]/12 overflow-y-auto p-3.5 space-y-3 text-xs">
        <h3 className="text-xs font-bold uppercase tracking-wide text-[#0B1E4D]">Kanvas Sequence</h3>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#4D5B7C]">Lebar (px)</span>
            <input type="number" min={160} max={3840} step={2} value={sequence.frame.width} onChange={(e) => dispatcher.dispatch({ op: 'sequenceSetFrame', frame: { width: Math.max(160, Number(e.target.value) || 1920) } })} className="w-full h-8 px-2 rounded border border-[#0B1E4D]/20 bg-[#F8F7F4] font-mono" />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#4D5B7C]">Tinggi (px)</span>
            <input type="number" min={160} max={3840} step={2} value={sequence.frame.height} onChange={(e) => dispatcher.dispatch({ op: 'sequenceSetFrame', frame: { height: Math.max(160, Number(e.target.value) || 1080) } })} className="w-full h-8 px-2 rounded border border-[#0B1E4D]/20 bg-[#F8F7F4] font-mono" />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-[#4D5B7C]">Frame Rate (FPS)</span>
          <select
            value={`${sequence.frame.rate.num}/${sequence.frame.rate.den}`}
            onChange={(e) => {
              const found = EXPORT_FPS_OPTIONS.find((o) => `${o.rate.num}/${o.rate.den}` === e.target.value);
              if (found) dispatcher.dispatch({ op: 'sequenceSetFrame', frame: { rate: found.rate } });
            }}
            className="w-full h-8 px-2 rounded border border-[#0B1E4D]/20 bg-[#F8F7F4] font-semibold cursor-pointer"
          >
            {EXPORT_FPS_OPTIONS.map((opt) => (
              <option key={opt.label} value={`${opt.rate.num}/${opt.rate.den}`}>{opt.label}</option>
            ))}
          </select>
        </label>

        <label className="flex items-center justify-between p-2 rounded-lg bg-[#F8F7F4] border border-[#0B1E4D]/12 cursor-pointer">
          <span className="font-semibold">Warna Latar Belakang</span>
          <input type="color" value={sequence.frame.background} onChange={(e) => dispatcher.dispatch({ op: 'sequenceSetFrame', frame: { background: e.target.value } })} className="w-8 h-6 rounded cursor-pointer" />
        </label>
      </aside>
    );
  }

  const clip = selectedClip;
  const speedRate = clip.speed.kind === 'constant' ? clip.speed.rate : 1;
  const addKey = (prop: string, value: number) => {
    dispatcher.dispatch({ op: 'keyframeSet', clipId: clip.id, prop, key: { at: Math.max(0, Math.min(1, clipProgress)), value, ease: 'linear' } });
  };

  return (
    <aside aria-label="Inspektor Properti Klip" className="w-full lg:w-[324px] xl:w-[352px] shrink-0 bg-[#FDFCFA] border-t lg:border-t-0 lg:border-l border-[#0B1E4D]/12 overflow-y-auto p-3.5 space-y-3.5 text-xs">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-[#0B1E4D] uppercase tracking-wide">Properti Klip</h3>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#E6EAF2] text-[#0B1E4D]">{clip.id}</span>
      </div>

      <div className="space-y-2 p-2.5 rounded-lg bg-[#F8F7F4] border border-[#0B1E4D]/12">
        {(
          [
            { key: 'scale', prop: 'transform.scale', label: 'Skala', min: 0.1, max: 3, step: 0.05, val: clip.transform.scale },
            { key: 'rotation', prop: 'transform.rotation', label: 'Putar', min: -180, max: 180, step: 1, val: clip.transform.rotation },
            { key: 'opacity', prop: 'transform.opacity', label: 'Opasitas', min: 0, max: 1, step: 0.02, val: clip.transform.opacity },
            { key: 'x', prop: 'transform.x', label: 'Posisi X', min: -0.5, max: 0.5, step: 0.01, val: clip.transform.x },
            { key: 'y', prop: 'transform.y', label: 'Posisi Y', min: -0.5, max: 0.5, step: 0.01, val: clip.transform.y },
          ] as const
        ).map((row) => (
          <div key={row.key} className="space-y-0.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#141D33]">{row.label}</span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[#4D5B7C]">{row.val.toFixed(2)}</span>
                <button type="button" onClick={() => addKey(row.prop, row.val)} title="Tambah keyframe di playhead" aria-label={`Keyframe ${row.label}`} className="text-[#C79A45] hover:text-[#0B1E4D] cursor-pointer">
                  <Diamond className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            </div>
            <input type="range" min={row.min} max={row.max} step={row.step} value={row.val} onChange={(e) => dispatcher.dispatch({ op: 'clipSetTransform', clipId: clip.id, patch: { [row.key]: Number(e.target.value) } }, { coalesceKey: `tr_${clip.id}_${row.key}` })} className="w-full accent-[#1B45B4]" />
          </div>
        ))}
      </div>

      <div className="p-2.5 rounded-lg bg-[#F8F7F4] border border-[#0B1E4D]/12 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold">Kecepatan</span>
          <span className="font-mono text-[#0B1E4D]">{speedRate.toFixed(2)}x</span>
        </div>
        <input type="range" min={0.25} max={4} step={0.05} value={speedRate} onChange={(e) => dispatcher.dispatch({ op: 'clipSetSpeed', clipId: clip.id, speed: { kind: 'constant', rate: Number(e.target.value) } }, { coalesceKey: `spd_${clip.id}` })} className="w-full accent-[#1B45B4]" />
        <div className="flex items-center justify-between text-[11px] pt-1">
          <span className="font-semibold">Volume Audio</span>
          <span className="font-mono text-[#0B1E4D]">{Math.round(clip.volume * 100)}%</span>
        </div>
        <input type="range" min={0} max={2} step={0.05} value={clip.volume} onChange={(e) => dispatcher.dispatch({ op: 'clipSetAudio', clipId: clip.id, volume: Number(e.target.value) }, { coalesceKey: `vol_${clip.id}` })} className="w-full accent-[#1B45B4]" />
      </div>

      {clip.title && (
        <div className="p-2.5 rounded-lg bg-[#F8F7F4] border border-[#0B1E4D]/12 space-y-2">
          <div className="text-[11px] font-bold text-[#0B1E4D]">Teks / Caption</div>
          <textarea rows={2} value={clip.title.text} onChange={(e) => dispatcher.dispatch({ op: 'titleSet', clipId: clip.id, patch: { text: e.target.value } }, { coalesceKey: `txt_${clip.id}` })} className="w-full p-2 rounded border border-[#0B1E4D]/20 bg-[#FDFCFA] text-xs" />
          <div className="flex items-center justify-between gap-2">
            <input type="color" value={clip.title.color} onChange={(e) => dispatcher.dispatch({ op: 'titleSet', clipId: clip.id, patch: { color: e.target.value } })} className="w-8 h-7 rounded cursor-pointer" />
            <input type="range" min={0.02} max={0.18} step={0.005} value={clip.title.size} onChange={(e) => dispatcher.dispatch({ op: 'titleSet', clipId: clip.id, patch: { size: Number(e.target.value) } }, { coalesceKey: `sz_${clip.id}` })} className="flex-1 accent-[#1B45B4]" />
          </div>
        </div>
      )}

      {clip.effects.map((fx) => {
        const desc = getEffectDescriptor(fx.effectId);
        return (
          <div key={fx.id} className="p-2.5 rounded-lg bg-[#F8F7F4] border border-[#0B1E4D]/15 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#0B1E4D]">{desc?.name ?? fx.effectId}</span>
              <button type="button" onClick={() => dispatcher.dispatch({ op: 'effectRemove', clipId: clip.id, fxId: fx.id })} aria-label="Hapus efek" className="text-[#4D5B7C] hover:text-red-700 cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            {desc?.params.filter((p) => p.kind === 'range').map((spec) => {
              const val = typeof fx.params[spec.key] === 'number' ? Number(fx.params[spec.key]) : spec.defaultValue;
              return (
                <label key={spec.key} className="block space-y-0.5 text-[11px]">
                  <div className="flex justify-between"><span>{spec.label}</span><span className="font-mono">{val.toFixed(2)}</span></div>
                  <input type="range" min={spec.min} max={spec.max} step={spec.step} value={val} onChange={(e) => dispatcher.dispatch({ op: 'effectUpdate', clipId: clip.id, fxId: fx.id, params: { [spec.key]: Number(e.target.value) } }, { coalesceKey: `fx_${fx.id}_${spec.key}` })} className="w-full accent-[#1B45B4]" />
                </label>
              );
            })}
          </div>
        );
      })}
    </aside>
  );
}
