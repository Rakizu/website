// SPDX-License-Identifier: MIT
'use client';

import React, { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { findNonOverlappingStart } from '@/lib/excat/core/commands-clip';
import { asLen, secondsToTicks, type Tick } from '@/lib/excat/core/ticks';
import { applySmartTransitionToTimeline } from '@/lib/excat/core/transition-seam-helper';
import type { ExcatDocument, LaneKind, MediaAsset, TitleSpec } from '@/lib/excat/core/types';
import { listEffects, type EffectDescriptor } from '@/lib/excat/effects/index';
import type { ExcatCanonicalAsset } from '@/lib/excat/host/asset-naming-contract';
import type { ExcatDockTabId, ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import type { MediaVisualCache } from '@/hooks/excat/media-visual-cache';
import { useHybridThumbPair } from '@/hooks/excat/useThumbnailPosterQueue';
import { ExcatAudioTab } from './dock/ExcatAudioTab';
import { ExcatCloudAssetBrowser } from './dock/ExcatCloudAssetBrowser';
import { ExcatDockTabBar } from './dock/ExcatDockTabBar';
import { ExcatEffectCardGrid } from './dock/ExcatEffectCardGrid';
import { ExcatMediaGrid } from './dock/ExcatMediaGrid';
import { ExcatTemplateTab } from './dock/ExcatTemplateTab';
import { ExcatTextDockTab } from './dock/ExcatTextDockTab';
import { EXCAT_BTN_ACCENT_SOFT, EXCAT_BTN_SECONDARY, EXCAT_CHIP_ACTIVE, EXCAT_CHIP_IDLE } from './ui/button-styles';

export interface ExternalLutPreset { readonly id: string; readonly name: string; readonly lutBase64: string; }

interface ExcatLeftDockProps {
  readonly doc: ExcatDocument;
  readonly dispatcher: ExcatDispatcher;
  readonly selectedClipId: string | null;
  readonly playhead: Tick;
  readonly getPlayhead?: () => Tick;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly externalLuts?: readonly ExternalLutPreset[];
  readonly visualCache?: MediaVisualCache;
  readonly externalTab?: ExcatDockTabId;
  readonly onTabChange?: (tab: ExcatDockTabId) => void;
  readonly fullWidth?: boolean;
  readonly wideGrid?: boolean;
  readonly isTouchLayout?: boolean;
  readonly onImportMedia: (files: FileList | File[]) => Promise<void> | void;
  readonly onImportSrt: (file: File) => void;
  readonly onImportCapCut: (file: File) => void;
  readonly onRunBeatMarkers: () => void;
  readonly onRunWhisperCaptions: () => void;
  readonly onApplyTemplateDoc: (name: string, nextDoc: ExcatDocument, bindings?: Record<string, string>) => void;
  readonly onNotify: (msg: string) => void;
}

export function ExcatLeftDock(p: ExcatLeftDockProps) {
  const [innerTab, setInnerTab] = useState<ExcatDockTabId>('media');
  const tab = p.externalTab ?? innerTab;
  const setTab = (next: ExcatDockTabId) => { setInnerTab(next); p.onTabChange?.(next); };
  const [mediaSource, setMediaSource] = useState<'local' | 'overlay' | 'greenscreen' | 'background'>('local');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'video' | 'audio' | 'image'>('all');
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const srtInputRef = useRef<HTMLInputElement>(null);
  const ccInputRef = useRef<HTMLInputElement>(null);
  const seq = p.doc.sequences[p.doc.activeSequenceId];
  const { customKey, customPair } = useHybridThumbPair(p.doc, p.selectedClipId, p.visualCache);

  const ensureLane = (kind: LaneKind): string | null => {
    const found = seq.laneOrder.find((id) => seq.lanes[id]?.kind === kind);
    if (found) return found;
    const res = p.dispatcher.dispatch({ op: 'laneAdd', kind });
    return res.ok ? res.changes.lanesChanged[0] : null;
  };
  const placeAsset = (asset: MediaAsset) => {
    const laneId = ensureLane(asset.kind === 'audio' ? 'audio' : 'video');
    if (laneId && seq) p.dispatcher.dispatch({ op: 'clipAdd', laneId, kind: 'media', mediaId: asset.id, start: findNonOverlappingStart(seq, laneId, p.getPlayhead?.() ?? p.playhead, asset.duration), length: asset.duration });
  };
  const applyFx = (effectId: string, params: Record<string, number | string | boolean> = {}) => {
    if (effectId.startsWith('transition:')) {
      const res = applySmartTransitionToTimeline(p.doc, p.dispatcher, p.selectedClipId, p.getPlayhead?.() ?? p.playhead, effectId, params);
      if (res.mode === 'seam') p.onNotify(p.locale === 'en' ? 'Transition placed at clip seam' : 'Transisi dipasang di sambungan klip');
      else if (res.mode === 'none') p.onNotify(p.t.dock.selectClipForFx);
      return;
    }
    if (p.selectedClipId) p.dispatcher.dispatch({ op: 'effectAdd', clipId: p.selectedClipId, effectId, params });
  };

  const insertCloudAsset = async (file: File, asset: ExcatCanonicalAsset) => {
    const before = new Set(Object.keys(p.dispatcher.projectGet().sequences[p.doc.activeSequenceId]?.clips ?? {}));
    await p.onImportMedia([file]);
    const clips = p.dispatcher.projectGet().sequences[p.doc.activeSequenceId]?.clips ?? {};
    const addedId = Object.keys(clips).find((id) => !before.has(id));
    if (!addedId) return;
    if (asset.defaultBlend && asset.defaultBlend !== 'normal') p.dispatcher.dispatch({ op: 'clipSetTransform', clipId: addedId, patch: {}, blend: asset.defaultBlend });
    if (asset.defaultEffect === 'key:chroma') p.dispatcher.dispatch({ op: 'effectAdd', clipId: addedId, effectId: 'key:chroma', params: {} });
  };

  const addTextOrShape = (kind: 'title' | 'caption' | 'shape', label: string, shapeId?: string, titlePatch?: Partial<TitleSpec>, animationId?: string) => {
    const laneId = ensureLane(kind === 'caption' ? 'caption' : kind === 'shape' ? 'sticker' : 'title');
    if (!laneId) return;
    const baseTitle: TitleSpec = { text: label, font: 'Inter', size: 0.055, color: '#FFFFFF', align: 'center', wordStyles: [], ...titlePatch };
    const res = p.dispatcher.dispatch({ op: 'clipAdd', laneId, kind, mediaId: null, start: p.getPlayhead?.() ?? p.playhead, length: asLen(secondsToTicks(3)), ...(kind === 'shape' ? {} : { title: baseTitle }) });
    if (res.ok && kind === 'shape' && shapeId) p.dispatcher.dispatch({ op: 'effectAdd', clipId: res.changes.clipsAdded[0], effectId: 'lut:cube17', params: { name: shapeId, strength: 0 } });
    if (res.ok && animationId) p.dispatcher.dispatch({ op: 'effectAdd', clipId: res.changes.clipsAdded[0], effectId: animationId, params: {} });
  };
  const addOverlayFxClip = (desc: EffectDescriptor) => {
    const laneId = ensureLane('effect');
    if (!laneId) return;
    const clipKind = desc.category === 'transition' ? 'transition' : 'effect';
    const res = p.dispatcher.dispatch({ op: 'clipAdd', laneId, kind: clipKind, mediaId: null, start: p.getPlayhead?.() ?? p.playhead, length: asLen(secondsToTicks(clipKind === 'transition' ? 1 : 3)) });
    if (res.ok) p.dispatcher.dispatch({ op: 'effectAdd', clipId: res.changes.clipsAdded[0], effectId: desc.id, params: {} });
  };

  const mediaAssets = Object.values(p.doc.media).filter((m) => mediaFilter === 'all' || m.kind === mediaFilter);
  const effectsList = listEffects().filter((d) => {
    if (tab === 'transitions') return d.category === 'transition' || d.category === 'animation';
    if (tab === 'filters') return d.id === 'color:cinematic' || d.id === 'color:mono' || d.id === 'lut:cube17' || d.id.startsWith('filter:');
    if (tab === 'adjust') return d.category === 'color' && !d.id.startsWith('filter:');
    return d.category === 'stylize' || d.category === 'key' || d.category === 'mask' || d.category === 'body' || d.category === 'particle';
  });

  return (
    <div className={`${p.fullWidth ? 'w-full flex-1' : 'w-[336px] xl:w-[368px] border-r border-white/10'} flex flex-col min-h-0 shrink-0 bg-[#161619] text-[#F4F4F5]`}>
      <ExcatDockTabBar activeTab={tab} t={p.t} onSelect={setTab} />
      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2.5 text-xs">
        <input ref={mediaInputRef} type="file" multiple accept="video/*,audio/*,image/*" className="hidden" onChange={(e) => { if (e.target.files?.length) p.onImportMedia(e.target.files); e.target.value = ''; }} />
        <input ref={srtInputRef} type="file" accept=".srt,.vtt" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) p.onImportSrt(f); e.target.value = ''; }} />
        <input ref={ccInputRef} type="file" accept=".json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) p.onImportCapCut(f); e.target.value = ''; }} />

        {tab === 'media' && (
          <>
            <div className="grid grid-cols-4 gap-1">
              {(['local', 'overlay', 'greenscreen', 'background'] as const).map((src) => (
                <button key={src} type="button" aria-pressed={mediaSource === src} onClick={() => setMediaSource(src)} className={`py-1 rounded text-[9px] font-bold uppercase ${mediaSource === src ? EXCAT_CHIP_ACTIVE : EXCAT_CHIP_IDLE}`}>
                  {src === 'local' ? 'Project' : src === 'greenscreen' ? 'Chroma' : src}
                </button>
              ))}
            </div>
            {mediaSource !== 'local' ? (
              <ExcatCloudAssetBrowser domain={mediaSource} locale={p.locale} wideGrid={p.wideGrid} isTouchLayout={p.isTouchLayout} onInsertCloudAsset={insertCloudAsset} />
            ) : (
              <>
                <button type="button" onClick={() => mediaInputRef.current?.click()} className={`w-full ${p.isTouchLayout ? 'h-10' : 'h-8'} rounded-md font-semibold inline-flex items-center justify-center gap-1.5 ${EXCAT_BTN_ACCENT_SOFT}`}>
                  <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /><span>{p.t.dock.importMediaBtn}</span>
                </button>
                <div className="grid grid-cols-2 gap-1.5">
                  <button type="button" onClick={() => srtInputRef.current?.click()} className="h-8 rounded font-medium bg-[#202026] hover:bg-[#2B2B33] border border-white/10">{p.t.dock.importSrtBtn}</button>
                  <button type="button" onClick={() => ccInputRef.current?.click()} className={`h-8 rounded font-medium ${EXCAT_BTN_SECONDARY}`}>{p.t.dock.importCapCutBtn}</button>
                </div>
                <div className="flex gap-1 border-b border-white/8 pb-1.5">
                  {(['all', 'video', 'audio', 'image'] as const).map((f) => (
                    <button key={f} type="button" aria-pressed={mediaFilter === f} onClick={() => setMediaFilter(f)} className={`px-2 py-0.5 rounded text-[10px] font-semibold ${mediaFilter === f ? EXCAT_CHIP_ACTIVE : EXCAT_CHIP_IDLE}`}>
                      {f === 'all' ? p.t.dock.subAll : f === 'video' ? p.t.dock.subVideo : f === 'audio' ? p.t.dock.subAudio : p.t.dock.subImage}
                    </button>
                  ))}
                </div>
                <ExcatMediaGrid assets={mediaAssets} t={p.t} visualCache={p.visualCache} wideGrid={p.wideGrid} isTouchLayout={p.isTouchLayout} onPlaceAsset={placeAsset} />
              </>
            )}
          </>
        )}

        {(tab === 'effects' || tab === 'transitions' || tab === 'filters' || tab === 'adjust') && (
          <div className="space-y-2">
            {tab === 'filters' && p.externalLuts?.map((lut) => (
              <button key={lut.id} type="button" disabled={!p.selectedClipId} onClick={() => applyFx('lut:cube17', { name: lut.name, lutBase64: lut.lutBase64, strength: 0.85 })} className="w-full p-2 rounded-lg border border-[#00D4DA]/35 bg-[#202026] hover:bg-[#2B2B33] text-left disabled:opacity-40 cursor-pointer">
                <div className="font-semibold text-[#00D4DA]">{p.t.dock.studioLutLabel}: {lut.name}</div>
                <div className="text-[10px] text-[#A1A1AA]">{p.t.dock.studioLutDesc}</div>
              </button>
            ))}
            <ExcatEffectCardGrid descriptors={effectsList} selectedClipId={p.selectedClipId} locale={p.locale} panelKind={tab} selectClipNotice={p.t.dock.selectClipForFx} isTouchLayout={p.isTouchLayout} wideGrid={p.wideGrid} customThumbKey={customKey} customThumbPair={customPair} onApplyToClip={(id) => applyFx(id)} onAddOverlayClip={addOverlayFxClip} />
            {tab === 'filters' && <ExcatCloudAssetBrowser domain="lut" disabled={!p.selectedClipId} locale={p.locale} wideGrid={p.wideGrid} isTouchLayout={p.isTouchLayout} onApplyLut={(name, lutBase64) => applyFx('lut:cube17', { name, lutBase64, strength: 0.85 })} />}
          </div>
        )}

        {(tab === 'text' || tab === 'stickers') && <ExcatTextDockTab isTextTab={tab === 'text'} locale={p.locale} t={p.t} wideGrid={p.wideGrid} isTouchLayout={p.isTouchLayout} onAddTextOrShape={addTextOrShape} onInsertCloudAsset={insertCloudAsset} />}
        {tab === 'audio' && <ExcatAudioTab locale={p.locale} t={p.t} selectedClipId={p.selectedClipId} isTouchLayout={p.isTouchLayout} onInsertAudioFile={(file) => p.onImportMedia([file])} onApplyVoiceCleanup={() => applyFx('audio:voice-cleanup')} onRunBeatMarkers={p.onRunBeatMarkers} onRunWhisperCaptions={p.onRunWhisperCaptions} />}
        {tab === 'templates' && <ExcatTemplateTab doc={p.doc} locale={p.locale} onApplyTemplateDoc={p.onApplyTemplateDoc} onNotify={p.onNotify} />}
      </div>
    </div>
  );
}
