// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';
import { FlipHorizontal, FlipVertical } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { BlendMode, ClipItem } from '@/lib/excat/core/types';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import { IconKeyframeDiamond } from '../ui/ExcatIcons';
import { InspectorEffectParams } from './InspectorEffectParams';
import { PresetJsonControls } from './PresetJsonControls';

interface InspectorVideoTabProps {
  readonly clip: ClipItem;
  readonly dispatcher: ExcatDispatcher;
  readonly clipProgress: number;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly onRunAiCutout?: () => void;
  readonly onRunStabilize?: () => void;
  readonly onOpenMaskBrush?: () => void;
}

const BLENDS: readonly BlendMode[] = ['normal', 'screen', 'multiply', 'overlay', 'add', 'soft-light', 'difference'];

export function InspectorVideoTab({
  clip,
  dispatcher,
  clipProgress,
  locale,
  t,
  onRunAiCutout,
  onRunStabilize,
  onOpenMaskBrush,
}: InspectorVideoTabProps) {
  const [sub, setSub] = useState<'basic' | 'cutout' | 'mask' | 'stabilize'>('basic');

  const addKey = (prop: string, value: number) => {
    dispatcher.dispatch({ op: 'keyframeSet', clipId: clip.id, prop, key: { at: Math.max(0, Math.min(1, clipProgress)), value, ease: 'linear' } });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex gap-1 border-b border-white/10 pb-1.5">
        {(
          [
            { id: 'basic', idLabel: 'Dasar', enLabel: 'Basic' },
            { id: 'cutout', idLabel: 'Cutout', enLabel: 'Cutout' },
            { id: 'mask', idLabel: 'Mask', enLabel: 'Mask' },
            { id: 'stabilize', idLabel: 'Stabil', enLabel: 'Stabilize' },
          ] as const
        ).map((item) => (
          <button key={item.id} type="button" onClick={() => setSub(item.id)} className={`px-2 py-1 rounded text-[10px] font-semibold cursor-pointer ${sub === item.id ? 'bg-[#00D4DA]/20 text-[#00D4DA]' : 'text-[#A1A1AA] hover:text-white'}`}>
            {locale === 'en' ? item.enLabel : item.idLabel}
          </button>
        ))}
      </div>

      {sub === 'basic' && (
        <>
          <div className="space-y-2 p-2.5 rounded-lg bg-[#202026] border border-white/8">
            {(
              [
                { key: 'scale', prop: 'transform.scale', label: t.inspector.scaleLabel, min: 0.1, max: 3, step: 0.05, val: clip.transform.scale },
                { key: 'rotation', prop: 'transform.rotation', label: t.inspector.rotationLabel, min: -180, max: 180, step: 1, val: clip.transform.rotation },
                { key: 'opacity', prop: 'transform.opacity', label: t.inspector.opacityLabel, min: 0, max: 1, step: 0.02, val: clip.transform.opacity },
                { key: 'x', prop: 'transform.x', label: t.inspector.posXLabel, min: -0.5, max: 0.5, step: 0.01, val: clip.transform.x },
                { key: 'y', prop: 'transform.y', label: t.inspector.posYLabel, min: -0.5, max: 0.5, step: 0.01, val: clip.transform.y },
              ] as const
            ).map((row) => (
              <div key={row.key} className="space-y-0.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#E4E4E7]">{row.label}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[#A1A1AA]">{row.val.toFixed(2)}</span>
                    <button type="button" onClick={() => addKey(row.prop, row.val)} title={t.inspector.keyframeTip} className="text-[#00D4DA] hover:text-white cursor-pointer">
                      <IconKeyframeDiamond className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <input type="range" min={row.min} max={row.max} step={row.step} value={row.val} onChange={(e) => dispatcher.dispatch({ op: 'clipSetTransform', clipId: clip.id, patch: { [row.key]: Number(e.target.value) } }, { coalesceKey: `tr_${clip.id}_${row.key}` })} className="w-full accent-[#00D4DA]" />
              </div>
            ))}

            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button type="button" onClick={() => dispatcher.dispatch({ op: 'clipSetTransform', clipId: clip.id, patch: { flipX: !clip.transform.flipX } })} className={`h-7 rounded border text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer ${clip.transform.flipX ? 'border-[#00D4DA] text-[#00D4DA]' : 'border-white/12 bg-[#0E0E11]'}`}>
                <FlipHorizontal className="w-3.5 h-3.5" aria-hidden="true" /><span>Flip X</span>
              </button>
              <button type="button" onClick={() => dispatcher.dispatch({ op: 'clipSetTransform', clipId: clip.id, patch: { flipY: !clip.transform.flipY } })} className={`h-7 rounded border text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer ${clip.transform.flipY ? 'border-[#00D4DA] text-[#00D4DA]' : 'border-white/12 bg-[#0E0E11]'}`}>
                <FlipVertical className="w-3.5 h-3.5" aria-hidden="true" /><span>Flip Y</span>
              </button>
            </div>
          </div>

          <label className="block p-2.5 rounded-lg bg-[#202026] border border-white/8 space-y-1 text-[11px]">
            <span className="text-[#A1A1AA]">Blend Mode</span>
            <select
              value={clip.blend}
              onChange={(e) => dispatcher.dispatch({ op: 'clipSetTransform', clipId: clip.id, patch: {}, blend: e.target.value as BlendMode })}
              className="w-full h-7 px-2 rounded border border-white/12 bg-[#0E0E11] text-white cursor-pointer"
            >
              {BLENDS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </label>
          <PresetJsonControls clip={clip} dispatcher={dispatcher} locale={locale} />
        </>
      )}

      {sub === 'cutout' && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" onClick={() => dispatcher.dispatch({ op: 'effectAdd', clipId: clip.id, effectId: 'key:chroma', params: {} })} className="h-8 rounded bg-[#202026] hover:bg-[#2B2B33] border border-white/12 font-semibold cursor-pointer">+ Chroma Key</button>
            <button type="button" onClick={onRunAiCutout} disabled={!onRunAiCutout} className="h-8 rounded bg-[#00D4DA] text-[#071316] font-bold disabled:opacity-40 cursor-pointer">AI Cutout</button>
          </div>
          {onOpenMaskBrush && (
            <button type="button" onClick={onOpenMaskBrush} className="w-full h-7 rounded border border-[#00D4DA]/40 text-[#00D4DA] font-semibold cursor-pointer">
              {locale === 'en' ? 'Refine Mask Brush' : 'Kuas Rapikan Masker'}
            </button>
          )}
          <InspectorEffectParams clip={clip} dispatcher={dispatcher} clipProgress={clipProgress} t={t} filterCategory={['key']} />
        </div>
      )}

      {sub === 'mask' && (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-1">
            {(['mask:rect', 'mask:circle', 'mask:linear'] as const).map((mid) => (
              <button key={mid} type="button" onClick={() => dispatcher.dispatch({ op: 'effectAdd', clipId: clip.id, effectId: mid, params: {} })} className="h-7 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] text-[10px] font-semibold capitalize cursor-pointer">
                + {mid.split(':')[1]}
              </button>
            ))}
          </div>
          <InspectorEffectParams clip={clip} dispatcher={dispatcher} clipProgress={clipProgress} t={t} filterCategory={['mask']} />
        </div>
      )}

      {sub === 'stabilize' && (
        <div className="p-2.5 rounded-lg bg-[#202026] border border-white/8 space-y-2">
          <p className="text-[11px] text-[#A1A1AA]">{locale === 'en' ? 'Smooth handheld camera shake locally with automatic crop-zoom compensation.' : 'Haluskan goyangan kamera secara lokal dengan auto-zoom otomatis.'}</p>
          <button type="button" onClick={onRunStabilize} disabled={!onRunStabilize} className="w-full h-8 rounded bg-[#00D4DA] text-[#071316] font-bold disabled:opacity-40 cursor-pointer">
            {locale === 'en' ? 'Stabilize Video' : 'Stabilkan Video'}
          </button>
        </div>
      )}
    </div>
  );
}
