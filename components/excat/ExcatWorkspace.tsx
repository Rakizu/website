// SPDX-License-Identifier: MIT
'use client';

import React, { useRef, useState } from 'react';
import { captureFrameStill } from '@/lib/excat/export/export-apart';
import { triggerBlobDownload } from '@/hooks/excat/session-helpers';
import { useExcatKeymap } from '@/hooks/excat/useExcatKeymap';
import { useExcatSession } from '@/hooks/excat/useExcatSession';
import { useExcatTransport } from '@/hooks/excat/useExcatTransport';
import { ExcatInspectorPanel } from './ExcatInspectorPanel';
import { ExcatLeftDock, type ExternalLutPreset } from './ExcatLeftDock';
import { ExcatPreviewMonitor } from './ExcatPreviewMonitor';
import { ExcatTimelineDock } from './ExcatTimelineDock';
import { ExcatTopBar } from './ExcatTopBar';
import { ExcatExportModal } from './modals/ExcatExportModal';
import { ExcatProjectModal } from './modals/ExcatProjectModal';

export interface ExcatWorkspaceProps {
  readonly leadingNavSlot?: React.ReactNode;
  readonly externalLuts?: readonly ExternalLutPreset[];
}

export function ExcatWorkspace({ leadingNavSlot, externalLuts }: ExcatWorkspaceProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<'monitor' | 'assets' | 'inspector'>('monitor');

  const session = useExcatSession();
  const transport = useExcatTransport(session.doc, session.framePool, canvasRef);
  const seq = session.doc.sequences[session.doc.activeSequenceId];
  const selectedClip = session.selectedClipId ? seq.clips[session.selectedClipId] ?? null : null;
  const clipProgress = selectedClip && selectedClip.length > 0
    ? Math.max(0, Math.min(1, (transport.playhead - selectedClip.start) / selectedClip.length))
    : 0;

  useExcatKeymap({
    fps: seq.frame.rate,
    onTogglePlay: transport.toggle,
    onShuttle: transport.shuttle,
    onStepFrame: transport.stepFrame,
    onSplitSelected: () => {
      if (session.selectedClipId) {
        session.dispatcher.dispatch({ op: 'clipSplit', clipIds: [session.selectedClipId], at: transport.playhead });
      }
    },
    onRemoveSelected: () => {
      if (session.selectedClipId) {
        session.dispatcher.dispatch({ op: 'clipRemove', clipIds: [session.selectedClipId] });
        session.setSelectedClipId(null);
      }
    },
    onAddMarker: () => session.dispatcher.dispatch({ op: 'markerSet', at: transport.playhead, label: 'Marker', kind: 'note' }),
    onUndo: () => session.dispatcher.undo(),
    onRedo: () => session.dispatcher.redo(),
    onSave: () => { void session.saveCurrentProject(); },
  });

  const handleCaptureStill = async () => {
    const blob = await captureFrameStill(session.doc, session.framePool, transport.playhead, 'image/png');
    if (blob) triggerBlobDownload(blob, `${session.projectName.replace(/\s+/g, '-').toLowerCase()}-frame.png`);
  };

  return (
    <div className="w-full h-[100dvh] flex flex-col bg-[#F8F7F4] text-[#141D33] overflow-hidden">
      <ExcatTopBar
        leadingNavSlot={leadingNavSlot}
        projectName={session.projectName}
        sequence={seq}
        dispatcher={session.dispatcher}
        jobProgress={session.jobProgress}
        onOpenProjects={() => setProjectsOpen(true)}
        onSaveProject={() => { void session.saveCurrentProject(); }}
        onOpenExport={() => setExportOpen(true)}
      />

      <div className="lg:hidden flex border-b border-[#0B1E4D]/12 bg-[#FDFCFA] px-2 py-1 gap-1 shrink-0">
        {(['monitor', 'assets', 'inspector'] as const).map((pane) => (
          <button
            key={pane}
            type="button"
            onClick={() => setMobilePane(pane)}
            aria-pressed={mobilePane === pane}
            className={`flex-1 py-1 rounded text-[11px] font-bold cursor-pointer ${
              mobilePane === pane ? 'bg-[#0B1E4D] text-white' : 'bg-[#F8F7F4] text-[#4D5B7C]'
            }`}
          >
            {pane === 'monitor' ? 'Monitor' : pane === 'assets' ? 'Aset & Efek' : 'Properti'}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div className={`${mobilePane === 'assets' ? 'flex' : 'hidden'} lg:flex min-h-0`}>
          <ExcatLeftDock
            doc={session.doc}
            dispatcher={session.dispatcher}
            selectedClipId={session.selectedClipId}
            playhead={transport.playhead}
            externalLuts={externalLuts}
            onImportMedia={(files) => { void session.importMediaFiles(files, transport.playhead); }}
            onImportSrt={(file) => { void session.importSrtFile(file); }}
            onImportCapCut={(file) => { void session.importCapCutFile(file); }}
            onRunBeatMarkers={session.runBeatMarkers}
            onRunWhisperCaptions={() => { void session.runWhisperCaptions(); }}
          />
        </div>

        <div className={`${mobilePane === 'monitor' ? 'flex' : 'hidden'} lg:flex flex-1 min-w-0 min-h-0`}>
          <ExcatPreviewMonitor
            canvasRef={canvasRef}
            fps={seq.frame.rate}
            playhead={transport.playhead}
            durationTicks={transport.durationTicks}
            playing={transport.playing}
            resting={transport.resting}
            shuttleRate={transport.shuttleRate}
            notice={session.notice}
            onDismissNotice={() => session.setNotice(null)}
            onTogglePlay={transport.toggle}
            onSeek={transport.seek}
            onStepFrame={transport.stepFrame}
            onCaptureStill={() => { void handleCaptureStill(); }}
          />
        </div>

        <div className={`${mobilePane === 'inspector' ? 'flex' : 'hidden'} lg:flex min-h-0`}>
          <ExcatInspectorPanel
            sequence={seq}
            selectedClip={selectedClip}
            dispatcher={session.dispatcher}
            clipProgress={clipProgress}
          />
        </div>
      </div>

      <ExcatTimelineDock
        sequence={seq}
        dispatcher={session.dispatcher}
        playhead={transport.playhead}
        durationTicks={transport.durationTicks}
        selectedClipId={session.selectedClipId}
        onSelectClip={session.setSelectedClipId}
        onSeek={transport.seek}
      />

      <ExcatProjectModal
        open={projectsOpen}
        recents={session.recents}
        onClose={() => setProjectsOpen(false)}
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
        projectName={session.projectName}
        playhead={transport.playhead}
        framePool={session.framePool}
        pcmMap={session.pcmMap}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
}
