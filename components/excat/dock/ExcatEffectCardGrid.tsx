// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';
import { Layers, Plus, Search } from 'lucide-react';
import { FILTER_GROUP_MAP, type FilterGroupName } from '@/lib/excat/effects/catalog-filters-looks';
import type { EffectDescriptor } from '@/lib/excat/effects/index';
import type { ExcatLocale } from '@/lib/excat/i18n/index';
import { ExcatEffectHoverCanvas } from './ExcatEffectHoverCanvas';

interface ExcatEffectCardGridProps {
  readonly descriptors: readonly EffectDescriptor[];
  readonly selectedClipId: string | null;
  readonly locale: ExcatLocale;
  readonly allowOverlayTrack: boolean;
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
  allowOverlayTrack,
  selectClipNotice,
  onApplyToClip,
  onAddOverlayClip,
}: ExcatEffectCardGridProps) {
  const [query, setQuery] = useState('');
  const [filterGroup, setFilterGroup] = useState<'All' | FilterGroupName>('All');
  const [tierFilter, setTierFilter] = useState<'all' | 'free' | 'pro'>('all');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const showFilterGroups = descriptors.some((d) => FILTER_GROUP_MAP.has(d.id));
  const q = query.trim().toLowerCase();

  const filtered = descriptors.filter((d) => {
    const t = d.tier ?? 'free';
    if (tierFilter !== 'all' && t !== tierFilter) return false;
    if (showFilterGroups && filterGroup !== 'All' && FILTER_GROUP_MAP.get(d.id) !== filterGroup) return false;
    if (!q) return true;
    return d.name.toLowerCase().includes(q) || d.description.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-2">
      <div className="flex gap-1">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2 top-2" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={locale === 'en' ? `Search (${descriptors.length})...` : `Cari efek (${descriptors.length})...`}
            className="w-full h-7 pl-7 pr-2 rounded border border-white/12 bg-[#0E0E11] text-[11px] text-white placeholder:text-[#71717A]"
          />
        </div>
        {(['all', 'free', 'pro'] as const).map((tier) => (
          <button key={tier} type="button" onClick={() => setTierFilter(tier)} className={`px-1.5 h-7 rounded text-[9px] font-bold uppercase cursor-pointer ${tierFilter === tier ? 'bg-[#00D4DA]/20 text-[#00D4DA] border border-[#00D4DA]/40' : 'bg-[#202026] text-[#A1A1AA] border border-white/10'}`}>
            {tier}
          </button>
        ))}
      </div>

      {showFilterGroups && (
        <div className="flex flex-wrap gap-1">
          {FILTER_GROUPS.map((g) => (
            <button key={g} type="button" onClick={() => setFilterGroup(g)} className={`px-1.5 py-0.5 rounded text-[9px] font-semibold cursor-pointer ${filterGroup === g ? 'bg-[#00D4DA]/20 text-[#00D4DA]' : 'bg-[#202026] text-[#A1A1AA] hover:text-white'}`}>
              {g}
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
                <span>{desc.category}</span>
                {desc.tier === 'pro' && <span className="absolute top-1 right-1 px-1 rounded bg-[#C79A45]/90 text-[#09090B] text-[8px] font-bold">PRO</span>}
                <ExcatEffectHoverCanvas descriptor={desc} active={isHover} />
              </div>
              <div className="font-semibold text-[11px] text-white truncate pr-10">{desc.name}</div>
              <div className="text-[9px] text-[#A1A1AA] truncate">{desc.description}</div>

              <div className="absolute bottom-1.5 right-1.5 flex gap-0.5">
                {allowOverlayTrack && (
                  <button type="button" onClick={() => onAddOverlayClip(desc)} title={locale === 'en' ? 'Add as timeline clip' : 'Tambah sebagai klip timeline'} aria-label={`Overlay ${desc.name}`} className="w-5 h-5 rounded bg-[#2B2B33] hover:bg-[#4B3B8C] text-[#E4E4E7] inline-flex items-center justify-center cursor-pointer">
                    <Layers className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
                <button type="button" disabled={!selectedClipId} onClick={() => onApplyToClip(desc.id)} title={locale === 'en' ? 'Apply to selected clip' : 'Terapkan ke klip terpilih'} aria-label={`Apply ${desc.name}`} className="w-5 h-5 rounded bg-[#00D4DA] hover:bg-[#24E3E8] text-[#071316] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer">
                  <Plus className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
