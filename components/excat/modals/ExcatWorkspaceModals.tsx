// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import type { Tick } from '@/lib/excat/core/ticks';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import type { useExcatSession } from '@/hooks/excat/useExcatSession';

const ExcatGuideModal = dynamic(() => import('../guides/ExcatGuideModal').then((m) => ({ default: m.ExcatGuideModal })), { ssr: false });
const ExcatAiModelsModal = dynamic(() => import('./ExcatAiModelsModal').then((m) => ({ default: m.ExcatAiModelsModal })), { ssr: false });
const ExcatExportModal = dynamic(() => import('./ExcatExportModal').then((m) => ({ default: m.ExcatExportModal })), { ssr: false });
const ExcatProjectModal = dynamic(() => import('./ExcatProjectModal').then((m) => ({ default: m.ExcatProjectModal })), { ssr: false });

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
  const [ever, setEver] = useState({ p: false, e: false, g: false, a: false });
  if ((projectsOpen && !ever.p) || (exportOpen && !ever.e) || (guideOpen && !ever.g) || (aiModelsOpen && !ever.a)) {
    setEver({ p: ever.p || projectsOpen, e: ever.e || exportOpen, g: ever.g || guideOpen, a: ever.a || aiModelsOpen });
  }

  return (
    <>
      {(ever.p || projectsOpen) && (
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
      )}
      {(ever.e || exportOpen) && (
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
      )}
      {(ever.g || guideOpen) && <ExcatGuideModal open={guideOpen} locale={locale} t={t} onClose={onCloseGuide} onReplayTour={onReplayTour} />}
      {(ever.a || aiModelsOpen) && (
        <ExcatAiModelsModal
          open={aiModelsOpen}
          locale={locale}
          onClose={onCloseAiModels}
          onClearAiCache={() => session.setNotice(locale === 'en' ? 'Local AI cache cleared.' : 'Cache AI lokal dibersihkan.')}
        />
      )}
    </>
  );
}
