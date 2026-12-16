// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import { Cpu, Download, FolderOpen, HelpCircle, Loader2, Redo2, Save, Undo2 } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { Sequence } from '@/lib/excat/core/types';
import type { JobProgress } from '@/lib/excat/host/job-runner';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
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
  readonly onToggleLocale: () => void;
  readonly onOpenProjects: () => void;
  readonly onSaveProject: () => void;
  readonly onOpenGuide: () => void;
  readonly onOpenAiModels?: () => void;
  readonly onOpenExport: () => void;
}

const ASPECT_PRESETS: readonly { readonly id: string; readonly w: number; readonly h: number }[] = [
  { id: '16:9', w: 1920, h: 1080 },
  { id: '9:16', w: 1080, h: 1920 },
  { id: '1:1', w: 1080, h: 1080 },
  { id: '4:5', w: 1080, h: 1350 },
];

export function ExcatTopBar({
  leadingNavSlot,
  projectName,
  sequence,
  dispatcher,
  jobProgress,
  locale,
  t,
  onToggleLocale,
  onOpenProjects,
  onSaveProject,
  onOpenGuide,
  onOpenAiModels,
  onOpenExport,
}: ExcatTopBarProps) {
  const curAspect = `${sequence.frame.width}:${sequence.frame.height}`;

  return (
    <header className="h-10 px-2.5 bg-[#161619] border-b border-white/10 text-[#F4F4F5] flex items-center justify-between gap-2 shrink-0 select-none">
      <div className="flex items-center gap-1.5 min-w-0">
        {leadingNavSlot}
        <span className="px-2 py-0.5 rounded bg-[#00D4DA] text-[#071316] text-[11px] font-extrabold tracking-wide shrink-0">
          EXCat
        </span>
        <ExcatTooltipButton
          label={t.common.menu}
          description={t.topBar.projectsTooltip}
          onClick={onOpenProjects}
          textLabel={projectName}
        >
          <FolderOpen className="w-3.5 h-3.5 text-[#00D4DA] shrink-0" aria-hidden="true" />
        </ExcatTooltipButton>
        <ExcatTooltipButton
          label={t.topBar.saveLabel}
          description={t.topBar.saveTooltip}
          shortcut="Ctrl+S"
          compact
          onClick={onSaveProject}
        >
          <Save className="w-3.5 h-3.5" aria-hidden="true" />
        </ExcatTooltipButton>
        <ExcatTooltipButton
          label={t.topBar.guideLabel}
          description={t.topBar.guideTooltip}
          onClick={onOpenGuide}
          textLabel={t.topBar.guideLabel}
        >
          <HelpCircle className="w-3.5 h-3.5 text-[#00D4DA]" aria-hidden="true" />
        </ExcatTooltipButton>
      </div>

      <div className="flex items-center gap-1 rounded-md border border-white/10 bg-[#0E0E11] p-0.5 shrink-0">
        <div className="hidden md:flex items-center gap-0.5 pr-1 border-r border-white/10">
          {ASPECT_PRESETS.map((preset) => {
            const active = curAspect === `${preset.w}:${preset.h}`;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => dispatcher.dispatch({ op: 'sequenceSetFrame', frame: { width: preset.w, height: preset.h } })}
                aria-pressed={active}
                className={`h-6 px-2 rounded text-[10px] font-bold cursor-pointer ${
                  active ? 'bg-[#00D4DA] text-[#071316]' : 'text-[#A1A1AA] hover:text-white hover:bg-[#202026]'
                }`}
              >
                {preset.id}
              </button>
            );
          })}
        </div>

        <ExcatTooltipButton label="Undo" description={t.topBar.undoTooltip} shortcut="Ctrl+Z" compact disabled={!dispatcher.canUndo} onClick={() => dispatcher.undo()}>
          <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
        </ExcatTooltipButton>
        <ExcatTooltipButton label="Redo" description={t.topBar.redoTooltip} shortcut="Ctrl+Shift+Z" compact disabled={!dispatcher.canRedo} onClick={() => dispatcher.redo()}>
          <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
        </ExcatTooltipButton>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {jobProgress && (
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2 h-7 rounded bg-[#202026] border border-[#00D4DA]/35 text-[11px] font-semibold text-[#00D4DA]">
            <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
            <span className="max-w-[120px] truncate">{jobProgress.stage}</span>
            <span className="font-mono">{jobProgress.percent}%</span>
          </div>
        )}
        {onOpenAiModels && (
          <ExcatTooltipButton label="AI Models" description="Whisper, Cutout & Local TTS" compact onClick={onOpenAiModels}>
            <Cpu className="w-3.5 h-3.5 text-[#00D4DA]" aria-hidden="true" />
          </ExcatTooltipButton>
        )}
        <ExcatPerfBadge />
        <button
          type="button"
          onClick={onToggleLocale}
          title={t.topBar.langToggleTooltip}
          aria-label={t.topBar.langToggleTooltip}
          className="h-7 px-2 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] text-[10px] font-mono font-bold text-[#F4F4F5] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00D4DA]"
        >
          <span className={locale === 'id' ? 'text-[#00D4DA]' : 'text-[#71717A]'}>ID</span>
          <span className="text-[#52525B] mx-1">/</span>
          <span className={locale === 'en' ? 'text-[#00D4DA]' : 'text-[#71717A]'}>EN</span>
        </button>
        <button
          type="button"
          onClick={onOpenExport}
          title={t.topBar.exportTooltip}
          className="h-7 px-3 rounded bg-[#00D4DA] hover:bg-[#24E3E8] text-[#071316] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.topBar.exportLabel}</span>
        </button>
      </div>
    </header>
  );
}
