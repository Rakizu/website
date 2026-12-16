// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useState } from 'react';
import { Check, Cpu, Download, FolderOpen, HelpCircle, Loader2, Monitor, Redo2, Save, Tablet, Undo2 } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { ViewportOverride } from '@/lib/excat/core/touch-gesture-math';
import type { Sequence } from '@/lib/excat/core/types';
import type { JobProgress } from '@/lib/excat/host/job-runner';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import { EXCAT_BTN_PRIMARY, EXCAT_BTN_SECONDARY, EXCAT_FOCUS_RING, EXCAT_PRESS } from './ui/button-styles';
import { ExcatPerfBadge } from './ui/ExcatPerfBadge';
import { ExcatTooltipButton } from './ui/ExcatTooltipButton';

interface ExcatTopBarProps {
  readonly leadingNavSlot?: React.ReactNode;
  readonly projectName: string;
  readonly sequence: Sequence;
  readonly dispatcher: ExcatDispatcher;
  readonly jobProgress: JobProgress | null;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly isTablet?: boolean;
  readonly viewportOverride?: ViewportOverride;
  readonly onCycleViewport?: () => void;
  readonly onToggleLocale: () => void;
  readonly onOpenProjects: () => void;
  readonly onSaveProject: () => void;
  readonly onOpenGuide: () => void;
  readonly onOpenAiModels?: () => void;
  readonly onOpenExport: () => void;
}

const ASPECT_PRESETS: readonly { readonly id: string; readonly w: number; readonly h: number }[] = [
  { id: '16:9', w: 1920, h: 1080 }, { id: '9:16', w: 1080, h: 1920 },
  { id: '1:1', w: 1080, h: 1080 }, { id: '4:5', w: 1080, h: 1350 },
];

export function ExcatTopBar({
  leadingNavSlot, projectName, sequence, dispatcher, jobProgress, locale, t,
  isTablet, viewportOverride = 'auto', onCycleViewport,
  onToggleLocale, onOpenProjects, onSaveProject, onOpenGuide, onOpenAiModels, onOpenExport,
}: ExcatTopBarProps) {
  const curAspect = `${sequence.frame.width}:${sequence.frame.height}`;
  const [savedFlash, setSavedFlash] = useState(false);

  const cycleAspect = () => {
    const idx = ASPECT_PRESETS.findIndex((p) => `${p.w}:${p.h}` === curAspect);
    const next = ASPECT_PRESETS[(idx + 1) % ASPECT_PRESETS.length];
    dispatcher.dispatch({ op: 'sequenceSetFrame', frame: { width: next.w, height: next.h } });
  };

  useEffect(() => {
    if (!savedFlash) return;
    const id = window.setTimeout(() => setSavedFlash(false), 1200);
    return () => window.clearTimeout(id);
  }, [savedFlash]);

  const handleSave = () => { onSaveProject(); setSavedFlash(true); };

  return (
    <header className="min-h-10 pt-[env(safe-area-inset-top)] px-2.5 bg-[#161619] border-b border-white/10 text-[#F4F4F5] flex items-center justify-between gap-2 shrink-0 select-none">
      <div className="flex items-center gap-1.5 min-w-0">
        {leadingNavSlot}
        <span className="px-2 py-0.5 rounded bg-[#00D4DA] text-[#071316] text-[11px] font-extrabold tracking-wide shrink-0">EXCat</span>
        <ExcatTooltipButton placement="bottom" touchSize={isTablet} label={t.common.menu} description={t.topBar.projectsTooltip} onClick={onOpenProjects} textLabel={projectName}>
          <FolderOpen className="w-3.5 h-3.5 text-[#00D4DA] shrink-0" aria-hidden="true" />
        </ExcatTooltipButton>
        <ExcatTooltipButton placement="bottom" touchSize={isTablet} label={savedFlash ? (locale === 'en' ? 'Saved' : 'Tersimpan') : t.topBar.saveLabel} description={t.topBar.saveTooltip} shortcut="Ctrl+S" active={savedFlash} compact onClick={handleSave}>
          {savedFlash ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> : <Save className="w-3.5 h-3.5" aria-hidden="true" />}
        </ExcatTooltipButton>
        {isTablet && (
          <>
            <ExcatTooltipButton placement="bottom" touchSize label="Undo" description={t.topBar.undoTooltip} compact disabled={!dispatcher.canUndo} onClick={() => dispatcher.undo()}>
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
            </ExcatTooltipButton>
            <ExcatTooltipButton placement="bottom" touchSize label="Redo" description={t.topBar.redoTooltip} compact disabled={!dispatcher.canRedo} onClick={() => dispatcher.redo()}>
              <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
            </ExcatTooltipButton>
          </>
        )}
        <ExcatTooltipButton placement="bottom" touchSize={isTablet} label={t.topBar.guideLabel} description={t.topBar.guideTooltip} onClick={onOpenGuide} textLabel={t.topBar.guideLabel}>
          <HelpCircle className="w-3.5 h-3.5 text-[#00D4DA]" aria-hidden="true" />
        </ExcatTooltipButton>
      </div>

      <div className="hidden lg:flex items-center gap-0.5 rounded-md border border-white/10 bg-[#0E0E11] p-0.5 shrink-0">
        {ASPECT_PRESETS.map((preset) => {
          const active = curAspect === `${preset.w}:${preset.h}`;
          return (
            <button key={preset.id} type="button" onClick={() => dispatcher.dispatch({ op: 'sequenceSetFrame', frame: { width: preset.w, height: preset.h } })} aria-pressed={active} className={`h-7 px-2.5 rounded text-[10px] font-bold ${EXCAT_PRESS} ${EXCAT_FOCUS_RING} ${active ? 'bg-[#00D4DA] text-[#071316]' : 'text-[#A1A1AA] hover:text-white hover:bg-[#202026]'}`}>
              {preset.id}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {jobProgress && (
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2 h-7 rounded bg-[#202026] border border-[#00D4DA]/35 text-[11px] font-semibold text-[#00D4DA]">
            <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
            <span className="max-w-[120px] truncate">{jobProgress.stage}</span>
            <span className="font-mono">{jobProgress.percent}%</span>
          </div>
        )}
        <button type="button" onClick={cycleAspect} title="Aspect Ratio" aria-label={`Aspect Ratio: ${curAspect}`} className={`lg:hidden ${isTablet ? 'h-9 px-2' : 'h-7 px-2'} rounded text-[10px] font-mono font-bold ${EXCAT_BTN_SECONDARY}`}>
          {curAspect}
        </button>
        {onCycleViewport && (
          <button type="button" onClick={onCycleViewport} title="Layout: Auto / Tablet / Desktop" aria-label={`Layout mode: ${viewportOverride}`} className={`${isTablet ? 'h-9 px-2.5' : 'h-7 px-2'} rounded text-[10px] font-bold inline-flex items-center gap-1 ${viewportOverride === 'tablet' ? 'bg-[#00D4DA]/20 text-[#00D4DA] border border-[#00D4DA]/45' : EXCAT_BTN_SECONDARY}`}>
            {viewportOverride === 'desktop' ? <Monitor className="w-3.5 h-3.5" aria-hidden="true" /> : <Tablet className="w-3.5 h-3.5" aria-hidden="true" />}
            <span className="hidden sm:inline uppercase">{viewportOverride}</span>
          </button>
        )}
        {onOpenAiModels && (
          <ExcatTooltipButton placement="bottom" touchSize={isTablet} label="AI Models" description="Whisper, Cutout & Local TTS" compact onClick={onOpenAiModels}>
            <Cpu className="w-3.5 h-3.5 text-[#00D4DA]" aria-hidden="true" />
          </ExcatTooltipButton>
        )}
        <div className="hidden lg:inline-flex"><ExcatPerfBadge /></div>
        <button type="button" onClick={onToggleLocale} title={t.topBar.langToggleTooltip} aria-label={t.topBar.langToggleTooltip} className={`${isTablet ? 'h-9 px-2.5' : 'h-7 px-2'} rounded text-[10px] font-mono font-bold ${EXCAT_BTN_SECONDARY}`}>
          <span className={locale === 'id' ? 'text-[#00D4DA]' : 'text-[#71717A]'}>ID</span><span className="text-[#52525B] mx-1">/</span><span className={locale === 'en' ? 'text-[#00D4DA]' : 'text-[#71717A]'}>EN</span>
        </button>
        <button type="button" onClick={onOpenExport} title={t.topBar.exportTooltip} className={`${isTablet ? 'h-9 px-3.5' : 'h-7 px-3'} rounded text-xs inline-flex items-center gap-1.5 ${EXCAT_BTN_PRIMARY}`}>
          <Download className="w-3.5 h-3.5" aria-hidden="true" /><span>{t.topBar.exportLabel}</span>
        </button>
      </div>
    </header>
  );
}
