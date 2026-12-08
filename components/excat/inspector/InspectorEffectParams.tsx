// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import { Trash2 } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { ClipItem } from '@/lib/excat/core/types';
import { getEffectDescriptor } from '@/lib/excat/effects/index';
import type { ExcatMessages } from '@/lib/excat/i18n/index';
import { IconKeyframeDiamond } from '../ui/ExcatIcons';

interface InspectorEffectParamsProps {
  readonly clip: ClipItem;
  readonly dispatcher: ExcatDispatcher;
  readonly clipProgress: number;
  readonly t: ExcatMessages;
  readonly filterCategory?: readonly string[];
}

export function InspectorEffectParams({ clip, dispatcher, clipProgress, t, filterCategory }: InspectorEffectParamsProps) {
  const items = clip.effects.filter((fx) => {
    if (!filterCategory) return true;
    const desc = getEffectDescriptor(fx.effectId);
    return desc ? filterCategory.includes(desc.category) : false;
  });

  if (items.length === 0) return null;

  const setParam = (fxId: string, key: string, val: number | string | boolean, coalesce = false) => {
    dispatcher.dispatch(
      { op: 'effectUpdate', clipId: clip.id, fxId, params: { [key]: val } },
      coalesce ? { coalesceKey: `fx_${fxId}_${key}` } : undefined
    );
  };

  return (
    <div className="space-y-2">
      {items.map((fx) => {
        const desc = getEffectDescriptor(fx.effectId);
        return (
          <div key={fx.id} className="p-2.5 rounded-lg bg-[#202026] border border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 font-semibold text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={fx.enabled}
                  onChange={(e) => dispatcher.dispatch({ op: 'effectUpdate', clipId: clip.id, fxId: fx.id, enabled: e.target.checked })}
                  className="accent-[#00D4DA]"
                />
                <span>{desc?.name ?? fx.effectId}</span>
              </label>
              <button type="button" onClick={() => dispatcher.dispatch({ op: 'effectRemove', clipId: clip.id, fxId: fx.id })} title={t.inspector.removeFxTip} aria-label={t.inspector.removeFxTip} className="text-[#A1A1AA] hover:text-red-400 cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {desc?.params.map((spec) => {
              if (spec.kind === 'range') {
                const val = typeof fx.params[spec.key] === 'number' ? Number(fx.params[spec.key]) : spec.defaultValue;
                return (
                  <div key={spec.key} className="space-y-0.5 text-[11px]">
                    <div className="flex items-center justify-between text-[#D4D4D8]">
                      <span>{spec.label}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[#00D4DA]">{val.toFixed(spec.step >= 1 ? 0 : 2)}{spec.unit ? ` ${spec.unit}` : ''}</span>
                        <button
                          type="button"
                          title={t.inspector.keyframeTip}
                          onClick={() => dispatcher.dispatch({ op: 'keyframeSet', clipId: clip.id, prop: `fx.${fx.id}.${spec.key}`, key: { at: Math.max(0, Math.min(1, clipProgress)), value: val, ease: 'linear' } })}
                          className="text-[#00D4DA] hover:text-white cursor-pointer"
                        >
                          <IconKeyframeDiamond className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <input type="range" min={spec.min} max={spec.max} step={spec.step} value={val} onChange={(e) => setParam(fx.id, spec.key, Number(e.target.value), true)} className="w-full accent-[#00D4DA]" />
                  </div>
                );
              }
              if (spec.kind === 'color') {
                const val = typeof fx.params[spec.key] === 'string' ? String(fx.params[spec.key]) : spec.defaultValue;
                return (
                  <label key={spec.key} className="flex items-center justify-between text-[11px] text-[#D4D4D8] cursor-pointer">
                    <span>{spec.label}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-[#A1A1AA]">{val}</span>
                      <input type="color" value={val} onChange={(e) => setParam(fx.id, spec.key, e.target.value)} className="w-7 h-5 rounded bg-transparent cursor-pointer" />
                    </div>
                  </label>
                );
              }
              if (spec.kind === 'select') {
                const val = typeof fx.params[spec.key] === 'string' ? String(fx.params[spec.key]) : spec.defaultValue;
                return (
                  <label key={spec.key} className="block space-y-1 text-[11px]">
                    <span className="text-[#A1A1AA]">{spec.label}</span>
                    <select value={val} onChange={(e) => setParam(fx.id, spec.key, e.target.value)} className="w-full h-7 px-2 rounded border border-white/12 bg-[#0E0E11] text-white cursor-pointer">
                      {spec.options.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                    </select>
                  </label>
                );
              }
              if (spec.kind === 'toggle') {
                const val = typeof fx.params[spec.key] === 'boolean' ? Boolean(fx.params[spec.key]) : spec.defaultValue;
                return (
                  <label key={spec.key} className="flex items-center justify-between text-[11px] text-[#D4D4D8] cursor-pointer">
                    <span>{spec.label}</span>
                    <input type="checkbox" checked={val} onChange={(e) => setParam(fx.id, spec.key, e.target.checked)} className="accent-[#00D4DA]" />
                  </label>
                );
              }
              const txt = typeof fx.params[spec.key] === 'string' ? String(fx.params[spec.key]) : spec.defaultValue;
              if (spec.key === 'lutBase64') return null;
              return (
                <label key={spec.key} className="block space-y-0.5 text-[11px]">
                  <span className="text-[#A1A1AA]">{spec.label}</span>
                  <input type="text" value={txt} onChange={(e) => setParam(fx.id, spec.key, e.target.value)} className="w-full h-7 px-2 rounded border border-white/12 bg-[#0E0E11] text-white" />
                </label>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
