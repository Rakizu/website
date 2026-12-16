// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';
import { Layers, Plus, Search } from 'lucide-react';
import { FILTER_GROUP_MAP, type FilterGroupName } from '@/lib/excat/effects/catalog-filters-looks';
import {
  classifyTransitionSubcategory,
  classifyVfxSubcategory,
  getSubcategoryLabel,
  matchesVfxSubcategory,
  TRANSITION_SUBCATEGORIES,
  VFX_SUBCATEGORIES,
} from '@/lib/excat/effects/effect-subcategories';
import type { EffectDescriptor } from '@/lib/excat/effects/index';
import type { ExcatLocale } from '@/lib/excat/i18n/index';
import type { CustomThumbPair } from '@/lib/excat/render/thumbnail-renderer';
import { EXCAT_BTN_PRIMARY, EXCAT_CHIP_ACTIVE, EXCAT_CHIP_IDLE, EXCAT_FOCUS_RING, EXCAT_PRESS } from '../ui/button-styles';
import { ExcatEffectThumbBox } from './ExcatEffectThumbBox';

interface ExcatEffectCardGridProps {
  readonly descriptors: readonly EffectDescriptor[];
  readonly selectedClipId: string | null;
  readonly locale: ExcatLocale;
  readonly panelKind: 'effects' | 'transitions' | 'filters' | 'adjust';
  readonly selectClipNotice: string;
  readonly isTouchLayout?: boolean;
  readonly wideGrid?: boolean;
  readonly customThumbKey?: string;
  readonly customThumbPair?: CustomThumbPair | null;
  readonly onApplyToClip: (effectId: string) => void;
  readonly onAddOverlayClip: (desc: EffectDescriptor) => void;
}

const FILTER_GROUPS: readonly ('All' | FilterGroupName)[] = ['All', 'Everyday', 'Portrait', 'Cinematic', 'Film', 'Scenery', 'Vibe'];

export function ExcatEffectCardGrid({
  descriptors,
  selectedClipId,
  locale,
  panelKind,
  selectClipNotice,
  isTouchLayout,
  wideGrid,
  customThumbKey = 'ref',
  customThumbPair,
  onApplyToClip,
  onAddOverlayClip,
}: ExcatEffectCardGridProps) {
  const [query, setQuery] = useState('');
  const [subGroup, setSubGroup] = useState('All');
  const [activePreviewId, setActivePreviewId] = useState<string | null>(null);
  const allowOverlayTrack = panelKind === 'effects' || panelKind === 'transitions';
  const groupChips: readonly string[] = panelKind === 'filters'
    ? FILTER_GROUPS
    : panelKind === 'transitions'
      ? TRANSITION_SUBCATEGORIES
      : panelKind === 'effects'
        ? VFX_SUBCATEGORIES
        : [];
  const activeGroup = groupChips.includes(subGroup) ? subGroup : 'All';
  const q = query.trim().toLowerCase();

  const filtered = descriptors.filter((d) => {
    if (activeGroup !== 'All') {
      if (panelKind === 'filters' && FILTER_GROUP_MAP.get(d.id) !== activeGroup) return false;
      if (panelKind === 'transitions' && classifyTransitionSubcategory(d) !== activeGroup) return false;
      if (panelKind === 'effects' && !matchesVfxSubcategory(d, activeGroup as (typeof VFX_SUBCATEGORIES)[number])) return false;
    }
    if (!q) return true;
    return d.name.toLowerCase().includes(q) || d.description.toLowerCase().includes(q);
  });

  const tagLabel = (desc: EffectDescriptor) => {
    if (desc.category === 'transition' || desc.category === 'animation') return classifyTransitionSubcategory(desc);
    if (FILTER_GROUP_MAP.has(desc.id)) return FILTER_GROUP_MAP.get(desc.id) ?? desc.category;
    if (desc.category === 'color' || desc.category === 'lut') return desc.category;
    return classifyVfxSubcategory(desc);
  };

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2 top-2" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={locale === 'en' ? `Search (${descriptors.length})...` : `Cari (${descriptors.length})...`}
          className={`w-full h-8 pl-7 pr-2 rounded border border-white/12 bg-[#0E0E11] text-[11px] text-white placeholder:text-[#71717A] ${EXCAT_FOCUS_RING}`}
        />
      </div>

      {groupChips.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {groupChips.map((g) => (
            <button key={g} type="button" aria-pressed={activeGroup === g} onClick={() => setSubGroup(g)} className={`${isTouchLayout ? 'px-2.5 py-1.5 text-[10px]' : 'px-2 py-0.5 text-[9px]'} rounded font-semibold ${activeGroup === g ? EXCAT_CHIP_ACTIVE : EXCAT_CHIP_IDLE}`}>
              {panelKind === 'filters' ? g : getSubcategoryLabel(g, locale)}
            </button>
          ))}
        </div>
      )}

      {!selectedClipId && !allowOverlayTrack && (
        <p className="p-2 rounded bg-[#202026] border border-[#00D4DA]/25 text-[11px] text-[#00D4DA]">{selectClipNotice}</p>
      )}

      <div className={`grid ${wideGrid ? 'grid-cols-2 sm:grid-cols-3 gap-2' : isTouchLayout ? 'grid-cols-2 gap-2' : 'grid-cols-2 gap-1.5 max-h-[420px] overflow-y-auto pr-0.5'}`}>
        {filtered.map((desc) => {
          const isLive = activePreviewId === desc.id;
          const canApplyDirect = Boolean(selectedClipId) || panelKind === 'transitions';
          const btnSize = isTouchLayout ? 'w-8 h-8' : 'w-6 h-6';
          return (
            <div
              key={desc.id}
              onMouseEnter={!isTouchLayout ? () => setActivePreviewId(desc.id) : undefined}
              onMouseLeave={!isTouchLayout ? () => setActivePreviewId((prev) => (prev === desc.id ? null : prev)) : undefined}
              style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 112px' }}
              className={`group p-1.5 rounded-lg border bg-[#202026] space-y-1.5 transition-colors ${isLive ? 'border-[#00D4DA]/75' : 'border-white/10 hover:border-[#00D4DA]/50'}`}
            >
              <ExcatEffectThumbBox
                descriptor={desc}
                tagLabel={tagLabel(desc)}
                liveActive={isLive}
                isTouchLayout={isTouchLayout}
                customKey={customThumbKey}
                customPair={customThumbPair}
                onToggleLivePreview={() => setActivePreviewId((prev) => (prev === desc.id ? null : desc.id))}
                onDoubleTapApply={() => { if (canApplyDirect) onApplyToClip(desc.id); else if (allowOverlayTrack) onAddOverlayClip(desc); }}
              />
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-[11px] text-white truncate">{desc.name}</div>
                  <div className="text-[9px] text-[#A1A1AA] truncate">{desc.description}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {allowOverlayTrack && (
                    <button type="button" onClick={() => onAddOverlayClip(desc)} title={locale === 'en' ? 'Add as timeline track' : 'Tambah ke track timeline'} aria-label={`Overlay ${desc.name}`} className={`${btnSize} rounded bg-[#2B2B33] hover:bg-[#3A3A46] text-[#E4E4E7] border border-white/10 inline-flex items-center justify-center ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`}>
                      <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <button type="button" disabled={!canApplyDirect} onClick={() => onApplyToClip(desc.id)} title={locale === 'en' ? 'Apply to clip / seam' : 'Terapkan ke klip / sambungan'} aria-label={`Apply ${desc.name}`} className={`${btnSize} rounded inline-flex items-center justify-center ${EXCAT_BTN_PRIMARY}`}>
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
