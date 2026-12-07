// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import type { Tick } from '@/lib/excat/core/ticks';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import type { useExcatSession } from '@/hooks/excat/useExcatSession';
import { ExcatGuideModal } from '../guides/ExcatGuideModal';
import { ExcatAiModelsModal } from './ExcatAiModelsModal';
import { ExcatExportModal } from './ExcatExportModal';
import { ExcatProjectModal } from './ExcatProjectModal';

interface ExcatWorkspaceModalsProps {
  readonly session: ReturnType<typeof useExcatSession>;
  readonly playhead: Tick;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly projectsOpen: boolean;
  readonly exportOpen: boolean;
  readonly guideOpen: boolean;
  readonly aiModelsOpen: boolean;
  readonly onCloseProjects: () => void;
  readonly onCloseExport: () => void;
  readonly onCloseGuide: () => void;
  readonly onCloseAiModels: () => void;
  readonly onReplayTour: () => void;
}

export function ExcatWorkspaceModals({
  session,
  playhead,
  locale,
  t,
  projectsOpen,
  exportOpen,
  guideOpen,
  aiModelsOpen,
  onCloseProjects,
  onCloseExport,
  onCloseGuide,
  onCloseAiModels,
  onReplayTour,
}: ExcatWorkspaceModalsProps) {
  return (
    <>
      <ExcatProjectModal
        open={projectsOpen}
        recents={session.recents}
        t={t}
        onClose={onCloseProjects}
        onCreateProject={(n, f) => { void session.createNewProject(n, f); }}
        onOpenProject={(id) => { void session.openSavedProject(id); }}
        onDeleteProject={(id) => { void session.deleteSavedProject(id); }}
        onSaveLocalFolder={() => { void session.saveLocalFolder(); }}
        onLoadLocalFolder={() => { void session.loadLocalFolder(); }}
        onExportZip={(inc) => { void session.exportBundleZip(inc); }}
        onImportZip={(f) => { void session.importBundleZip(f); }}
        onImportCapCut={(f) => { void session.importCapCutFile(f); }}
      />
      <ExcatExportModal
        open={exportOpen}
        doc={session.doc}
        projectId={session.projectId}
        projectName={session.projectName}
        storage={session.storage}
        playhead={playhead}
        framePool={session.framePool}
        pcmMap={session.pcmMap}
        locale={locale}
        t={t}
        onClose={onCloseExport}
      />
      <ExcatGuideModal open={guideOpen} locale={locale} t={t} onClose={onCloseGuide} onReplayTour={onReplayTour} />
      <ExcatAiModelsModal
        open={aiModelsOpen}
        locale={locale}
        onClose={onCloseAiModels}
        onClearAiCache={() => session.setNotice(locale === 'en' ? 'Local AI cache cleared.' : 'Cache AI lokal dibersihkan.')}
      />
    </>
  );
}
