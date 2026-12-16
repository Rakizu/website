// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';
import {
  ArrowLeftRight, ChevronLeft, Copy, Crop, Film, FlipHorizontal, Gauge,
  LayoutTemplate, Move, Music, Palette, Scissors, SlidersHorizontal, Snowflake,
  Sticker, Trash2, Type, Volume2, Wand2,
} from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { asTick, type Tick } from '@/lib/excat/core/ticks';
import type { ClipItem } from '@/lib/excat/core/types';
import type { ExcatDockTabId, ExcatLocale } from '@/lib/excat/i18n/index';
import { EXCAT_FOCUS_RING, EXCAT_PRESS } from '../ui/button-styles';
import { IconEffectFx, IconReverseClip } from '../ui/ExcatIcons';

export type TabletInspectorTab = 'video' | 'audio' | 'speed' | 'anim' | 'adjust';

interface ExcatTabletBottomBarProps {
  readonly locale: ExcatLocale;
  readonly selectedClip: ClipItem | null;
  readonly playhead: Tick;
  readonly getPlayhead?: () => Tick;
  readonly dispatcher: ExcatDispatcher;
  readonly onOpenDockTab: (tab: ExcatDockTabId) => void;
  readonly onOpenInspectorTab: (tab: TabletInspectorTab) => void;
  readonly onToggleMonitorMode: (mode: 'transform' | 'crop') => void;
  readonly onClearSelection: () => void;
}

const ROOT_ITEMS: readonly { readonly id: ExcatDockTabId; readonly idLabel: string; readonly enLabel: string; readonly Icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'media', idLabel: 'Media', enLabel: 'Media', Icon: Film },
  { id: 'audio', idLabel: 'Audio', enLabel: 'Audio', Icon: Music },
  { id: 'text', idLabel: 'Teks', enLabel: 'Text', Icon: Type },
  { id: 'effects', idLabel: 'Efek', enLabel: 'Effects', Icon: IconEffectFx },
  { id: 'transitions', idLabel: 'Transisi', enLabel: 'Transitions', Icon: ArrowLeftRight },
  { id: 'filters', idLabel: 'Filter', enLabel: 'Filters', Icon: Palette },
  { id: 'stickers', idLabel: 'Stiker', enLabel: 'Stickers', Icon: Sticker },
  { id: 'adjust', idLabel: 'Sesuai', enLabel: 'Adjust', Icon: SlidersHorizontal },
  { id: 'templates', idLabel: 'Template', enLabel: 'Templates', Icon: LayoutTemplate },
];

export function ExcatTabletBottomBar(p: ExcatTabletBottomBarProps) {
  const [hiddenClipId, setHiddenClipId] = useState<string | null>(null);
  const clip = p.selectedClip;
  const showClipRail = Boolean(clip && hiddenClipId !== clip.id);
  const at = p.getPlayhead?.() ?? p.playhead;
  const canSplit = Boolean(clip && at > clip.start && at < clip.start + clip.length);

  const btnCls = `min-w-[52px] min-h-[46px] px-2 py-1 rounded-lg flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium shrink-0 text-[#E4E4E7] hover:bg-[#202026] active:bg-[#2B2B35] ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`;

  const clipActions: readonly {
    readonly key: string; readonly idLabel: string; readonly enLabel: string;
    readonly Icon: React.ComponentType<{ className?: string }>; readonly danger?: boolean; readonly disabled?: boolean; readonly onClick: () => void;
  }[] = clip ? [
    { key: 'split', idLabel: 'Bagi', enLabel: 'Split', Icon: Scissors, disabled: !canSplit, onClick: () => p.dispatcher.dispatch({ op: 'clipSplit', clipIds: [clip.id], at: p.getPlayhead?.() ?? p.playhead }) },
    { key: 'speed', idLabel: 'Speed', enLabel: 'Speed', Icon: Gauge, onClick: () => p.onOpenInspectorTab('speed') },
    { key: 'volume', idLabel: 'Volume', enLabel: 'Volume', Icon: Volume2, onClick: () => p.onOpenInspectorTab('audio') },
    { key: 'anim', idLabel: 'Animasi', enLabel: 'Anim', Icon: Wand2, onClick: () => p.onOpenInspectorTab('anim') },
    { key: 'fx', idLabel: 'Efek', enLabel: 'Effects', Icon: IconEffectFx, onClick: () => p.onOpenDockTab('effects') },
    { key: 'adjust', idLabel: 'Sesuai', enLabel: 'Adjust', Icon: SlidersHorizontal, onClick: () => p.onOpenInspectorTab('adjust') },
    { key: 'transform', idLabel: 'Posisi', enLabel: 'Transform', Icon: Move, onClick: () => p.onToggleMonitorMode('transform') },
    { key: 'crop', idLabel: 'Crop', enLabel: 'Crop', Icon: Crop, onClick: () => p.onToggleMonitorMode('crop') },
    { key: 'mirror', idLabel: 'Mirror', enLabel: 'Mirror', Icon: FlipHorizontal, onClick: () => p.dispatcher.dispatch({ op: 'clipSetTransform', clipId: clip.id, patch: { flipX: !clip.transform.flipX } }) },
    { key: 'freeze', idLabel: 'Beku', enLabel: 'Freeze', Icon: Snowflake, disabled: clip.kind !== 'media', onClick: () => p.dispatcher.dispatch({ op: 'clipFreezeFrame', clipId: clip.id, at: p.getPlayhead?.() ?? p.playhead }) },
    { key: 'rev', idLabel: 'Balik', enLabel: 'Reverse', Icon: IconReverseClip, disabled: clip.kind !== 'media', onClick: () => p.dispatcher.dispatch({ op: 'clipSetReversed', clipId: clip.id, reversed: !clip.reversed }) },
    { key: 'dup', idLabel: 'Duplikat', enLabel: 'Copy', Icon: Copy, onClick: () => p.dispatcher.dispatch({ op: 'clipAdd', laneId: clip.laneId, kind: clip.kind, mediaId: clip.mediaId, start: asTick(clip.start + clip.length), length: clip.length, sourceIn: clip.sourceIn, ...(clip.title ? { title: clip.title } : {}) }) },
    { key: 'del', idLabel: 'Hapus', enLabel: 'Delete', Icon: Trash2, danger: true, onClick: () => { p.dispatcher.dispatch({ op: 'clipRemove', clipIds: [clip.id] }); p.onClearSelection(); } },
  ] : [];

  return (
    <nav aria-label={p.locale === 'en' ? 'Tablet Action Bar' : 'Bar Aksi Tablet'} className="bg-[#161619] border-t border-white/10 px-2 pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center gap-1 overflow-x-auto shrink-0 select-none">
      {showClipRail && clip ? (
        <>
          <button type="button" onClick={() => setHiddenClipId(clip.id)} aria-label="Back" className="min-w-[44px] min-h-[46px] px-2 rounded-lg bg-[#202026] border border-white/10 text-[#00D4DA] inline-flex flex-col items-center justify-center shrink-0">
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span className="text-[9px] font-bold">{p.locale === 'en' ? 'Menu' : 'Menu'}</span>
          </button>
          {clipActions.map((act) => (
            <button key={act.key} type="button" onClick={act.onClick} disabled={act.disabled} className={`${btnCls} disabled:opacity-35 ${act.danger ? 'text-red-400' : ''}`}>
              <act.Icon className="w-4 h-4" aria-hidden="true" />
              <span>{p.locale === 'en' ? act.enLabel : act.idLabel}</span>
            </button>
          ))}
        </>
      ) : (
        <>
          {clip && (
            <button type="button" onClick={() => setHiddenClipId(null)} className="min-w-[52px] min-h-[46px] px-2 rounded-lg bg-[#00D4DA]/15 border border-[#00D4DA]/45 text-[#00D4DA] inline-flex flex-col items-center justify-center gap-0.5 shrink-0">
              <Scissors className="w-4 h-4" aria-hidden="true" />
              <span className="text-[10px] font-bold">{p.locale === 'en' ? 'Edit Clip' : 'Edit Klip'}</span>
            </button>
          )}
          {ROOT_ITEMS.map((item) => (
            <button key={item.id} type="button" onClick={() => p.onOpenDockTab(item.id)} className={btnCls}>
              <item.Icon className="w-4 h-4 text-[#00D4DA]" aria-hidden="true" />
              <span>{p.locale === 'en' ? item.enLabel : item.idLabel}</span>
            </button>
          ))}
        </>
      )}
    </nav>
  );
}
