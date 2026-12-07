// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';
import { BookOpen, Keyboard, PlayCircle, Shapes, X } from 'lucide-react';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import {
  IconAutoSnap,
  IconDeleteLeft,
  IconDeleteRight,
  IconDetachAudio,
  IconFreezeFrame,
  IconLinkage,
  IconMagnetTrack,
  IconReverseClip,
  IconSplitRazor,
} from '../ui/ExcatIcons';
import { getGuideIconsGlossary, getGuideShortcuts, getGuideSteps, type GuideIconGlossaryItem } from './excat-guide-data';

interface ExcatGuideModalProps {
  readonly open: boolean;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly onClose: () => void;
  readonly onReplayTour: () => void;
}

function renderGlossaryIcon(id: GuideIconGlossaryItem['iconId']) {
  const cls = 'w-4 h-4 text-[#00D4DA] shrink-0';
  if (id === 'split') return <IconSplitRazor className={cls} />;
  if (id === 'deleteLeft') return <IconDeleteLeft className={cls} />;
  if (id === 'deleteRight') return <IconDeleteRight className={cls} />;
  if (id === 'magnet') return <IconMagnetTrack className={cls} />;
  if (id === 'snap') return <IconAutoSnap className={cls} />;
  if (id === 'linkage') return <IconLinkage className={cls} />;
  if (id === 'freeze') return <IconFreezeFrame className={cls} />;
  if (id === 'reverse') return <IconReverseClip className={cls} />;
  return <IconDetachAudio className={cls} />;
}

export function ExcatGuideModal({ open, locale, t, onClose, onReplayTour }: ExcatGuideModalProps) {
  const [tab, setTab] = useState<'flow' | 'shortcuts' | 'icons'>('flow');
  if (!open) return null;

  const steps = getGuideSteps(locale);
  const shortcuts = getGuideShortcuts(locale);
  const icons = getGuideIconsGlossary(locale);

  return (
    <div role="dialog" aria-modal="true" aria-label={t.guide.modalTitle} className="fixed inset-0 z-[250] bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-xl border border-white/12 bg-[#161619] text-[#F4F4F5] shadow-2xl overflow-hidden text-xs">
        <div className="px-4 py-3 bg-[#1B1B20] border-b border-white/10 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">{t.guide.modalTitle}</h2>
          <button type="button" onClick={onClose} aria-label={t.common.close} className="w-7 h-7 rounded-md hover:bg-[#2B2B33] text-[#A1A1AA] hover:text-white inline-flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-4 pt-2.5 border-b border-white/10 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'flow', label: t.guide.tabFlow, Icon: BookOpen },
                { id: 'shortcuts', label: t.guide.tabShortcuts, Icon: Keyboard },
                { id: 'icons', label: t.guide.tabIcons, Icon: Shapes },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-t-md font-semibold inline-flex items-center gap-1.5 border-b-2 cursor-pointer ${
                  tab === id ? 'border-[#00D4DA] text-[#00D4DA] bg-[#202026]' : 'border-transparent text-[#A1A1AA] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => { onClose(); onReplayTour(); }}
            className="mb-1.5 h-7 px-2.5 rounded bg-[#00D4DA]/15 border border-[#00D4DA]/40 text-[#00D4DA] font-semibold inline-flex items-center gap-1.5 hover:bg-[#00D4DA]/25 cursor-pointer"
          >
            <PlayCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.guide.replayTourBtn}</span>
          </button>
        </div>

        <div className="p-4 max-h-[68vh] overflow-y-auto space-y-2.5">
          {tab === 'flow' && steps.map((s) => (
            <div key={s.id} className="p-3 rounded-lg bg-[#202026] border border-white/8 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-white">{s.title}</span>
                <span className="text-[10px] font-mono text-[#00D4DA]">{s.targetLabel}</span>
              </div>
              <p className="text-[11px] text-[#D4D4D8] leading-relaxed">{s.body}</p>
            </div>
          ))}

          {tab === 'shortcuts' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {shortcuts.map((sc) => (
                <div key={sc.keys} className="p-2.5 rounded-lg bg-[#202026] border border-white/8 flex items-center justify-between gap-2">
                  <span className="text-[#E4E4E7]">{sc.action}</span>
                  <kbd className="px-2 py-0.5 rounded bg-[#0B0B0E] border border-white/12 text-[#00D4DA] font-mono text-[10px] shrink-0">
                    {sc.keys}
                  </kbd>
                </div>
              ))}
            </div>
          )}

          {tab === 'icons' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {icons.map((item) => (
                <div key={item.iconId} className="p-2.5 rounded-lg bg-[#202026] border border-white/8 flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded bg-[#161619] border border-white/10 flex items-center justify-center shrink-0">
                    {renderGlossaryIcon(item.iconId)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-bold text-white">
                      <span>{item.name}</span>
                      {item.shortcut && <kbd className="text-[9px] font-mono text-[#00D4DA]">[{item.shortcut}]</kbd>}
                    </div>
                    <p className="text-[11px] text-[#A1A1AA] mt-0.5 leading-snug">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
