// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import { ArrowRightLeft, Film, LayoutTemplate, Music, Palette, SlidersHorizontal, Sticker, Type } from 'lucide-react';
import type { ExcatDockTabId, ExcatMessages } from '@/lib/excat/i18n/index';
import { EXCAT_FOCUS_RING, EXCAT_PRESS } from '../ui/button-styles';
import { IconEffectFx } from '../ui/ExcatIcons';

const TAB_ICONS: readonly { id: ExcatDockTabId; Icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'media', Icon: Film },
  { id: 'audio', Icon: Music },
  { id: 'text', Icon: Type },
  { id: 'stickers', Icon: Sticker },
  { id: 'effects', Icon: IconEffectFx },
  { id: 'transitions', Icon: ArrowRightLeft },
  { id: 'filters', Icon: Palette },
  { id: 'adjust', Icon: SlidersHorizontal },
  { id: 'templates', Icon: LayoutTemplate },
];

interface ExcatDockTabBarProps {
  readonly activeTab: ExcatDockTabId;
  readonly t: ExcatMessages;
  readonly onSelect: (tab: ExcatDockTabId) => void;
}

export function ExcatDockTabBar({ activeTab, t, onSelect }: ExcatDockTabBarProps) {
  return (
    <nav role="tablist" aria-label="Asset Library Tabs" className="px-1.5 pt-1.5 pb-1 border-b border-white/10 flex items-center gap-0.5 overflow-x-auto shrink-0">
      {TAB_ICONS.map(({ id, Icon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(id)}
            className={`px-2 py-1.5 rounded-t-md border-b-2 flex flex-col items-center gap-0.5 text-[10px] font-medium shrink-0 ${EXCAT_PRESS} ${EXCAT_FOCUS_RING} ${
              active ? 'bg-[#202026] border-[#00D4DA] text-[#00D4DA] font-semibold' : 'border-transparent text-[#A1A1AA] hover:text-white hover:bg-[#202026]/60'
            }`}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.dock.tabs[id]}</span>
          </button>
        );
      })}
    </nav>
  );
}
