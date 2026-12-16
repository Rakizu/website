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
import { EXCAT_BTN_PRIMARY, EXCAT_CHIP_ACTIVE, EXCAT_CHIP_IDLE, EXCAT_FOCUS_RING, EXCAT_PRESS } from '../ui/button-styles';
import { ExcatEffectHoverCanvas } from './ExcatEffectHoverCanvas';

interface ExcatEffectCardGridProps {
  readonly descriptors: readonly EffectDescriptor[];
  readonly selectedClipId: string | null;
  readonly locale: ExcatLocale;
  readonly panelKind: 'effects' | 'transitions' | 'filters' | 'adjust';
  readonly selectClipNotice: string;
  readonly onApplyToClip: (effectId: string) => void;
  readonly onAddOverlayClip: (desc: EffectDescriptor) => void;
}

const FILTER_GROUPS: readonly ('All' | FilterGroupName)[] = ['All', 'Everyday', 'Portrait', 'Cinematic', 'Film', 'Scenery', 'Vibe'];

function previewTone(desc: EffectDescriptor): string {
  if (desc.category === 'transition') return 'bg-[#19202B]';
  if (desc.category === 'animation') return 'bg-[#1E1C28]';
  if (desc.category === 'color' || desc.category === 'lut') return 'bg-[#211E18]';
  if (desc.category === 'body') return 'bg-[#152224]';
  return 'bg-[#18191F]';
}

export function ExcatEffectCardGrid({
  descriptors,
  selectedClipId,
  locale,
  panelKind,
  selectClipNotice,
  onApplyToClip,
  onAddOverlayClip,
}: ExcatEffectCardGridProps) {
  const [query, setQuery] = useState('');
  const [subGroup, setSubGroup] = useState('All');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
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
          className={`w-full h-7 pl-7 pr-2 rounded border border-white/12 bg-[#0E0E11] text-[11px] text-white placeholder:text-[#71717A] ${EXCAT_FOCUS_RING}`}
        />
      </div>

      {groupChips.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {groupChips.map((g) => (
            <button key={g} type="button" aria-pressed={activeGroup === g} onClick={() => setSubGroup(g)} className={`px-2 py-0.5 rounded text-[9px] font-semibold ${activeGroup === g ? EXCAT_CHIP_ACTIVE : EXCAT_CHIP_IDLE}`}>
              {panelKind === 'filters' ? g : getSubcategoryLabel(g, locale)}
            </button>
          ))}
        </div>
      )}

      {!selectedClipId && !allowOverlayTrack && (
        <p className="p-2 rounded bg-[#202026] border border-[#00D4DA]/25 text-[11px] text-[#00D4DA]">{selectClipNotice}</p>
      )}

      <div className="grid grid-cols-2 gap-1.5 max-h-[420px] overflow-y-auto pr-0.5">
        {filtered.map((desc) => {
          const isHover = hoveredId === desc.id;
          return (
            <div
              key={desc.id}
              onMouseEnter={() => setHoveredId(desc.id)}
              onMouseLeave={() => setHoveredId((prev) => (prev === desc.id ? null : prev))}
              className="group relative p-1.5 rounded-lg border border-white/10 bg-[#202026] hover:border-[#00D4DA]/50 space-y-1 transition-colors"
            >
              <div className={`relative h-12 rounded ${previewTone(desc)} border border-white/8 overflow-hidden flex items-center justify-center text-[9px] font-mono text-white/80 uppercase tracking-wider`}>
                <span>{tagLabel(desc)}</span>
                <ExcatEffectHoverCanvas descriptor={desc} active={isHover} />
              </div>
              <div className="font-semibold text-[11px] text-white truncate pr-12">{desc.name}</div>
              <div className="text-[9px] text-[#A1A1AA] truncate">{desc.description}</div>

              <div className="absolute bottom-1.5 right-1.5 flex gap-0.5">
                {allowOverlayTrack && (
                  <button type="button" onClick={() => onAddOverlayClip(desc)} title={locale === 'en' ? 'Add as timeline track' : 'Tambah ke track timeline'} aria-label={`Overlay ${desc.name}`} className={`w-6 h-6 rounded bg-[#2B2B33] hover:bg-[#3A3A46] text-[#E4E4E7] border border-white/10 inline-flex items-center justify-center ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`}>
                    <Layers className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
                <button type="button" disabled={!selectedClipId} onClick={() => onApplyToClip(desc.id)} title={locale === 'en' ? 'Apply to selected clip' : 'Terapkan ke klip terpilih'} aria-label={`Apply ${desc.name}`} className={`w-6 h-6 rounded inline-flex items-center justify-center ${EXCAT_BTN_PRIMARY}`}>
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
