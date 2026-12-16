// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { Tick } from '@/lib/excat/core/ticks';
import type { ClipItem, Sequence } from '@/lib/excat/core/types';
import { EXPORT_FPS_OPTIONS } from '@/lib/excat/export/export-capabilities';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import { InspectorAdjustmentTab } from './inspector/InspectorAdjustmentTab';
import { InspectorAudioTab } from './inspector/InspectorAudioTab';
import { InspectorEffectParams } from './inspector/InspectorEffectParams';
import { InspectorSpeedTab } from './inspector/InspectorSpeedTab';
import { InspectorTextTab } from './inspector/InspectorTextTab';
import { InspectorVideoTab } from './inspector/InspectorVideoTab';
import { ExcatCurveEditorModal } from './modals/ExcatCurveEditorModal';
import { EXCAT_BTN_ACCENT_SOFT, EXCAT_FOCUS_RING, EXCAT_PRESS } from './ui/button-styles';

interface ExcatInspectorPanelProps {
  readonly sequence: Sequence;
  readonly selectedClip: ClipItem | null;
  readonly playhead: Tick;
  readonly dispatcher: ExcatDispatcher;
  readonly clipProgress: number;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly onRunAiCutout?: (clip: ClipItem) => void;
  readonly onRunStabilize?: (clip: ClipItem) => void;
  readonly onOpenMaskBrush?: () => void;
  readonly onIsolateVoice?: (clip: ClipItem) => void;
}

type InspectorTabId = 'video' | 'audio' | 'speed' | 'anim' | 'adjust';

export function ExcatInspectorPanel({ sequence, selectedClip, playhead, dispatcher, clipProgress, locale, t, onRunAiCutout, onRunStabilize, onOpenMaskBrush, onIsolateVoice }: ExcatInspectorPanelProps) {
  const [tab, setTab] = useState<InspectorTabId>('video');
  const [curveOpen, setCurveOpen] = useState(false);

  if (!selectedClip) {
    return (
      <aside aria-label={t.inspector.detailsTitle} className="w-full lg:w-[324px] xl:w-[356px] shrink-0 bg-[#161619] border-t lg:border-t-0 lg:border-l border-white/10 text-[#F4F4F5] overflow-y-auto p-3.5 space-y-3 text-xs">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA]">{t.inspector.detailsTitle}</h3>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] text-[#A1A1AA]">{t.inspector.widthPx}</span>
            <input type="number" min={160} max={3840} step={2} value={sequence.frame.width} onChange={(e) => dispatcher.dispatch({ op: 'sequenceSetFrame', frame: { width: Math.max(160, Number(e.target.value) || 1920) } })} className="w-full h-8 px-2 rounded border border-white/12 bg-[#202026] text-white font-mono" />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#A1A1AA]">{t.inspector.heightPx}</span>
            <input type="number" min={160} max={3840} step={2} value={sequence.frame.height} onChange={(e) => dispatcher.dispatch({ op: 'sequenceSetFrame', frame: { height: Math.max(160, Number(e.target.value) || 1080) } })} className="w-full h-8 px-2 rounded border border-white/12 bg-[#202026] text-white font-mono" />
          </label>
        </div>
        <label className="block space-y-1">
          <span className="text-[11px] text-[#A1A1AA]">{t.inspector.fpsLabel}</span>
          <select value={`${sequence.frame.rate.num}/${sequence.frame.rate.den}`} onChange={(e) => { const found = EXPORT_FPS_OPTIONS.find((o) => `${o.rate.num}/${o.rate.den}` === e.target.value); if (found) dispatcher.dispatch({ op: 'sequenceSetFrame', frame: { rate: found.rate } }); }} className="w-full h-8 px-2 rounded border border-white/12 bg-[#202026] text-white font-semibold cursor-pointer">
            {EXPORT_FPS_OPTIONS.map((opt) => <option key={opt.label} value={`${opt.rate.num}/${opt.rate.den}`}>{opt.label}</option>)}
          </select>
        </label>
        <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#202026] border border-white/10 cursor-pointer">
          <span className="font-medium text-[#E4E4E7]">{t.inspector.bgColorLabel}</span>
          <input type="color" value={sequence.frame.background} onChange={(e) => dispatcher.dispatch({ op: 'sequenceSetFrame', frame: { background: e.target.value } })} className="w-8 h-6 rounded bg-transparent cursor-pointer" />
        </label>
      </aside>
    );
  }

  const clip = selectedClip;
  const tabDefs: readonly { id: InspectorTabId; idLabel: string; enLabel: string }[] = [
    { id: 'video', idLabel: clip.title ? 'Teks' : 'Video', enLabel: clip.title ? 'Text' : 'Video' },
    { id: 'audio', idLabel: 'Audio', enLabel: 'Audio' },
    { id: 'speed', idLabel: 'Speed', enLabel: 'Speed' },
    { id: 'anim', idLabel: 'Animasi', enLabel: 'Animation' },
    { id: 'adjust', idLabel: 'Sesuaikan', enLabel: 'Adjust' },
  ];

  return (
    <aside aria-label={t.inspector.clipPropsTitle} className="w-full lg:w-[324px] xl:w-[356px] shrink-0 bg-[#161619] border-t lg:border-t-0 lg:border-l border-white/10 text-[#F4F4F5] flex flex-col min-h-0 text-xs">
      <div role="tablist" aria-label={t.inspector.clipPropsTitle} className="px-2 pt-2 border-b border-white/10 flex items-center gap-1 overflow-x-auto shrink-0">
        {tabDefs.map((td) => (
          <button key={td.id} type="button" role="tab" aria-selected={tab === td.id} onClick={() => setTab(td.id)} className={`px-2 py-1.5 border-b-2 text-[11px] font-semibold shrink-0 rounded-t ${EXCAT_PRESS} ${EXCAT_FOCUS_RING} ${tab === td.id ? 'border-[#00D4DA] text-[#00D4DA]' : 'border-transparent text-[#A1A1AA] hover:text-white'}`}>
            {locale === 'en' ? td.enLabel : td.idLabel}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
        {clip.title && tab === 'video' && (
          <InspectorTextTab clip={clip} dispatcher={dispatcher} locale={locale} t={t} />
        )}

        {clip.kind === 'effect' && (
          <>
            <label className="block p-2.5 rounded-lg bg-[#202026] border border-white/10 space-y-1 text-[11px]">
              <span className="text-[#A1A1AA]">{locale === 'en' ? 'Target Object Lock' : 'Kunci Target Klip'}</span>
              <select
                value={clip.targetClipId ?? ''}
                onChange={(e) => dispatcher.dispatch({ op: 'clipSetMeta', clipId: clip.id, targetClipId: e.target.value || null })}
                className="w-full h-7 px-2 rounded border border-white/12 bg-[#0E0E11] text-white cursor-pointer"
              >
                <option value="">{locale === 'en' ? 'Global (All Layers Below)' : 'Global (Semua Layer Bawah)'}</option>
                {Object.values(sequence.clips)
                  .filter((c) => c.id !== clip.id && (c.kind === 'media' || c.kind === 'shape' || c.kind === 'title'))
                  .map((c) => (
                    <option key={c.id} value={c.id}>{c.title?.text || c.mediaId || c.id}</option>
                  ))}
              </select>
            </label>
            <InspectorEffectParams clip={clip} dispatcher={dispatcher} clipProgress={clipProgress} t={t} filterCategory={['stylize', 'body', 'particle', 'color', 'lut']} />
          </>
        )}
        {tab === 'video' && (
          <>
            <InspectorVideoTab
              clip={clip}
              dispatcher={dispatcher}
              clipProgress={clipProgress}
              locale={locale}
              t={t}
              onRunAiCutout={onRunAiCutout ? () => onRunAiCutout(clip) : undefined}
              onRunStabilize={onRunStabilize ? () => onRunStabilize(clip) : undefined}
              onOpenMaskBrush={onOpenMaskBrush}
            />
            <button type="button" onClick={() => setCurveOpen(true)} className={`w-full h-7 rounded font-semibold ${EXCAT_BTN_ACCENT_SOFT}`}>
              {locale === 'en' ? 'Keyframe Curve Editor' : 'Editor Kurva Keyframe'}
            </button>
          </>
        )}
        {tab === 'audio' && <InspectorAudioTab clip={clip} dispatcher={dispatcher} locale={locale} t={t} onIsolateVoice={onIsolateVoice ? () => onIsolateVoice(clip) : undefined} />}
        {tab === 'speed' && <InspectorSpeedTab clip={clip} playhead={playhead} dispatcher={dispatcher} locale={locale} />}
        {tab === 'anim' && <InspectorEffectParams clip={clip} dispatcher={dispatcher} clipProgress={clipProgress} t={t} filterCategory={['transition', 'animation']} />}
        {tab === 'adjust' && <InspectorAdjustmentTab clip={clip} dispatcher={dispatcher} clipProgress={clipProgress} locale={locale} t={t} />}
      </div>

      <ExcatCurveEditorModal
        open={curveOpen}
        clip={clip}
        propName="transform.scale"
        atProgress={clipProgress}
        currentVal={clip.transform.scale}
        dispatcher={dispatcher}
        locale={locale}
        onClose={() => setCurveOpen(false)}
      />
    </aside>
  );
}
