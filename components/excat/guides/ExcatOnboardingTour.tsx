// SPDX-License-Identifier: MIT
'use client';

import React, { useState, useSyncExternalStore } from 'react';
import { HelpCircle, X } from 'lucide-react';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import { getGuideSteps } from './excat-guide-data';

const TOUR_KEY = 'excat_tour_seen_v1';
const TOUR_EVENT = 'excat:tour';

function subscribeTour(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(TOUR_EVENT, cb);
  return () => window.removeEventListener(TOUR_EVENT, cb);
}

function isTourDismissed(): boolean {
  try {
    return Boolean(window.localStorage.getItem(TOUR_KEY));
  } catch {
    return true;
  }
}

export function triggerExcatTourReplay(): void {
  try {
    window.localStorage.removeItem(TOUR_KEY);
    window.dispatchEvent(new Event(TOUR_EVENT));
  } catch {
    // Ignore storage access errors.
  }
}

interface ExcatOnboardingTourProps {
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
}

export function ExcatOnboardingTour({ locale, t }: ExcatOnboardingTourProps) {
  const dismissed = useSyncExternalStore(subscribeTour, isTourDismissed, () => true);
  const [stepIdx, setStepIdx] = useState(0);
  const steps = getGuideSteps(locale);

  const dismiss = () => {
    try {
      window.localStorage.setItem(TOUR_KEY, '1');
      window.dispatchEvent(new Event(TOUR_EVENT));
    } catch {
      // Ignore storage errors.
    }
    setStepIdx(0);
  };

  if (dismissed) return null;
  const cur = steps[stepIdx] ?? steps[0];
  const isLast = stepIdx >= steps.length - 1;

  return (
    <aside
      aria-label={t.guide.tourBadge}
      className="fixed bottom-4 right-4 z-[240] w-[320px] sm:w-[356px] rounded-xl border border-[#00D4DA]/45 bg-[#161619] text-[#F4F4F5] shadow-2xl p-3.5 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#00D4DA]/15 text-[#00D4DA] font-bold text-[10px] uppercase tracking-wide">
          <HelpCircle className="w-3 h-3" aria-hidden="true" />
          <span>{t.guide.tourBadge} · {stepIdx + 1}/{steps.length}</span>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t.guide.tourSkip}
          className="w-6 h-6 rounded hover:bg-[#2B2B33] text-[#A1A1AA] hover:text-white inline-flex items-center justify-center cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-2.5 space-y-1">
        <div className="text-[10px] font-mono font-semibold text-[#00D4DA]">{cur.targetLabel}</div>
        <h4 className="text-sm font-bold text-white">{cur.title}</h4>
        <p className="text-[11px] leading-relaxed text-[#D4D4D8]">{cur.body}</p>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <button type="button" onClick={dismiss} className="text-[11px] font-medium text-[#A1A1AA] hover:text-white cursor-pointer">
          {t.guide.tourSkip}
        </button>
        <div className="flex items-center gap-1.5">
          {stepIdx > 0 && (
            <button type="button" onClick={() => setStepIdx((i) => Math.max(0, i - 1))} className="h-7 px-2.5 rounded border border-white/15 bg-[#202026] hover:bg-[#2B2B33] font-semibold cursor-pointer">
              {t.guide.tourPrev}
            </button>
          )}
          <button type="button" onClick={() => (isLast ? dismiss() : setStepIdx((i) => Math.min(steps.length - 1, i + 1)))} className="h-7 px-3 rounded bg-[#00D4DA] hover:bg-[#1BE3E9] text-[#071316] font-bold cursor-pointer">
            {isLast ? t.guide.tourFinish : t.guide.tourNext}
          </button>
        </div>
      </div>
    </aside>
  );
}
