// SPDX-License-Identifier: MIT
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { attachExcatRuntimeBridge } from '@/lib/excat/api/runtime-bridge';
import { asLen, ticksToSeconds } from '@/lib/excat/core/ticks';
import { captureFrameStill } from '@/lib/excat/export/export-apart';
import type { ExcatDockTabId } from '@/lib/excat/i18n/index';
import { triggerBlobDownload } from '@/hooks/excat/session-helpers';
import { useExcatAiTasks } from '@/hooks/excat/useExcatAiTasks';
import { useExcatKeymap } from '@/hooks/excat/useExcatKeymap';
import { useExcatLocale } from '@/hooks/excat/useExcatLocale';
import { useExcatSession } from '@/hooks/excat/useExcatSession';
import { useExcatTransport } from '@/hooks/excat/useExcatTransport';
import { useExcatViewportMode } from '@/hooks/excat/useExcatViewportMode';
import type { TimelineToolMode } from '@/hooks/excat/useTimelinePointer';
import { ExcatInspectorPanel, type InspectorTabId } from './ExcatInspectorPanel';
import { ExcatLeftDock, type ExternalLutPreset } from './ExcatLeftDock';
import { ExcatPreviewMonitor } from './ExcatPreviewMonitor';
import { ExcatTimelineDock } from './ExcatTimelineDock';
import { ExcatTopBar } from './ExcatTopBar';
import { ExcatOnboardingTour, triggerExcatTourReplay } from './guides/ExcatOnboardingTour';
import { ExcatWorkspaceModals } from './modals/ExcatWorkspaceModals';
import { ExcatTabletBottomBar } from './tablet/ExcatTabletBottomBar';
import { ExcatTabletSheet } from './tablet/ExcatTabletSheet';

export interface ExcatWorkspaceProps {
  readonly leadingNavSlot?: React.ReactNode;
  readonly externalLuts?: readonly ExternalLutPreset[];
}

export function ExcatWorkspace({ leadingNavSlot, externalLuts }: ExcatWorkspaceProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gpuCanvasRef = useRef<HTMLCanvasElement>(null);
  const zoomFitRef = useRef<(() => void) | null>(null);
  const [modal, setModal] = useState<'none' | 'projects' | 'export' | 'guide' | 'ai'>('none');
  const [maskBrushOpen, setMaskBrushOpen] = useState(false);
  const [toolMode, setToolMode] = useState<TimelineToolMode>('select');
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [dockTab, setDockTab] = useState<ExcatDockTabId>('media');
  const [inspTab, setInspTab] = useState<InspectorTabId>('video');
  const [tabletDrawer, setTabletDrawer] = useState<'none' | 'dock' | 'inspector'>('none');
  const [extEditMode, setExtEditMode] = useState<'transform' | 'crop' | null>(null);

  const { isTablet, isPortrait, isTouchCapable, override, cycleOverride } = useExcatViewportMode();
  const { locale, toggleLocale, t } = useExcatLocale('id');
  const session = useExcatSession();
  const aiTasks = useExcatAiTasks({ doc: session.doc, projectId: session.projectId, storage: session.storage, framePool: session.framePool, dispatcher: session.dispatcher, runner: session.runner, pcmMap: session.pcmMap, onJob: session.setJobProgress, onNotice: session.setNotice });
  const transport = useExcatTransport(session.doc, session.framePool, canvasRef, session.pcmMap, gpuCanvasRef);
  const seq = session.doc.sequences[session.doc.activeSequenceId];
  const selectedClip = session.selectedClipId ? seq.clips[session.selectedClipId] ?? null : null;
  const selectedVisualClip = selectedClip && seq.lanes[selectedClip.laneId]?.kind !== 'audio' && !selectedClip.disabled ? selectedClip : null;
  const selectedVisualMedia = selectedVisualClip?.mediaId ? session.doc.media[selectedVisualClip.mediaId] ?? null : null;
  const clipProgress = selectedClip && selectedClip.length > 0 ? Math.max(0, Math.min(1, (transport.playhead - selectedClip.start) / selectedClip.length)) : 0;

  useEffect(() => attachExcatRuntimeBridge(session.dispatcher), [session.dispatcher]);

  useExcatKeymap({
    fps: seq.frame.rate, onTogglePlay: transport.toggle, onShuttle: transport.shuttle, onStepFrame: transport.stepFrame,
    onSplitSelected: () => { if (session.selectedClipId) session.dispatcher.dispatch({ op: 'clipSplit', clipIds: [session.selectedClipId], at: transport.getPlayhead() }); },
    onTrimLeftRipple: () => { if (session.selectedClipId) session.dispatcher.dispatch({ op: 'clipTrimRippleEdge', clipId: session.selectedClipId, edge: 'left', at: transport.getPlayhead(), ripple: true }); },
    onTrimRightRipple: () => { if (session.selectedClipId) session.dispatcher.dispatch({ op: 'clipTrimRippleEdge', clipId: session.selectedClipId, edge: 'right', at: transport.getPlayhead(), ripple: true }); },
    onRemoveSelected: () => { if (session.selectedClipId) { session.dispatcher.dispatch({ op: 'clipRemove', clipIds: [session.selectedClipId] }); session.setSelectedClipId(null); } },
    onAddMarker: () => session.dispatcher.dispatch({ op: 'markerSet', at: transport.getPlayhead(), label: 'Marker', kind: 'note' }),
    onUndo: () => session.dispatcher.undo(), onRedo: () => session.dispatcher.redo(), onSave: () => { void session.saveCurrentProject(); },
    onSelectToolMode: setToolMode, onToggleSnap: () => setSnapEnabled((v) => !v), onZoomFit: () => zoomFitRef.current?.(),
    onToggleMagnet: () => session.dispatcher.dispatch({ op: 'sequenceSetLinkage', magnetic: !seq.magnetic }),
    onToggleLinkage: () => session.dispatcher.dispatch({ op: 'sequenceSetLinkage', linkedAudio: !seq.linkedAudio }),
  });

  const handleCaptureStill = async () => {
    const blob = await captureFrameStill(session.doc, session.framePool, transport.getPlayhead(), 'image/png');
    if (blob) triggerBlobDownload(blob, `${session.projectName.replace(/\s+/g, '-').toLowerCase()}-frame.png`);
  };

  const { importMediaFiles, importSrtFile, importCapCutFile, setNotice, applyTemplateDoc } = session;
  const { getPlayhead } = transport;
  const { runWhisperCaptions, runBeatMarkers } = aiTasks;
  const handleImportMedia = useCallback((files: FileList | File[]) => importMediaFiles(files, getPlayhead()), [importMediaFiles, getPlayhead]);
  const handleImportSrt = useCallback((file: File) => { void importSrtFile(file); }, [importSrtFile]);
  const handleImportCapCut = useCallback((file: File) => { void importCapCutFile(file); }, [importCapCutFile]);
  const handleRunWhisperCaptions = useCallback(() => { void runWhisperCaptions(); }, [runWhisperCaptions]);

  const dockNode = (fullW: boolean, wideG = false) => (
    <ExcatLeftDock doc={session.doc} dispatcher={session.dispatcher} selectedClipId={session.selectedClipId} getPlayhead={getPlayhead} locale={locale} t={t} externalLuts={externalLuts} visualCache={session.visualCache} externalTab={dockTab} onTabChange={setDockTab} fullWidth={fullW} wideGrid={wideG} isTouchLayout={isTablet || isTouchCapable} onImportMedia={handleImportMedia} onImportSrt={handleImportSrt} onImportCapCut={handleImportCapCut} onRunBeatMarkers={runBeatMarkers} onRunWhisperCaptions={handleRunWhisperCaptions} onApplyTemplateDoc={applyTemplateDoc} onNotify={setNotice} />
  );
  const inspectorNode = (fullW: boolean) => (
    <ExcatInspectorPanel sequence={seq} selectedClip={selectedClip} playhead={transport.playhead} dispatcher={session.dispatcher} clipProgress={clipProgress} locale={locale} t={t} externalTab={inspTab} onTabChange={setInspTab} fullWidth={fullW} onRunAiCutout={(c) => { void aiTasks.runClipCutout(c); }} onRunStabilize={aiTasks.runClipStabilize} onOpenMaskBrush={() => setMaskBrushOpen((v) => !v)} onIsolateVoice={aiTasks.applyVoiceIsolation} />
  );

  return (
    <div className="w-full h-[100dvh] flex flex-col bg-[#0B0B0E] text-[#F4F4F5] overflow-hidden overscroll-none select-none">
      <ExcatTopBar leadingNavSlot={leadingNavSlot} projectName={session.projectName} sequence={seq} dispatcher={session.dispatcher} jobProgress={session.jobProgress} locale={locale} t={t} isTablet={isTablet} viewportOverride={override} onCycleViewport={cycleOverride} onToggleLocale={toggleLocale} onOpenProjects={() => setModal('projects')} onSaveProject={() => { void session.saveCurrentProject(); }} onOpenGuide={() => setModal('guide')} onOpenAiModels={() => setModal('ai')} onOpenExport={() => setModal('export')} />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {!isTablet && dockNode(false, false)}
        {isTablet && !isPortrait && tabletDrawer === 'dock' && (
          <ExcatTabletSheet open isPortrait={false} side="left" title={t.dock.tabs[dockTab]} onClose={() => setTabletDrawer('none')}>{dockNode(true, false)}</ExcatTabletSheet>
        )}

        <ExcatPreviewMonitor canvasRef={canvasRef} gpuCanvasRef={gpuCanvasRef} fps={seq.frame.rate} width={seq.frame.width} height={seq.frame.height} playhead={transport.playhead} getPlayhead={transport.getPlayhead} subscribePlayhead={transport.subscribePlayhead} durationTicks={transport.durationTicks} playing={transport.playing} resting={transport.resting} shuttleRate={transport.shuttleRate} readStereoLevels={transport.readStereoLevels} previewQuality={transport.previewQuality} gpuBackend={transport.gpuBackend} selectedVisualClip={selectedVisualClip} selectedVisualMedia={selectedVisualMedia} dispatcher={session.dispatcher} notice={session.notice} locale={locale} t={t} maskBrushOpen={maskBrushOpen} isTouchLayout={isTablet || isTouchCapable} externalEditMode={extEditMode} onExternalEditModeChange={setExtEditMode} onCommitMaskStroke={(stroke) => { if (selectedVisualClip) void aiTasks.paintMaskStroke(selectedVisualClip, ticksToSeconds(asLen(Math.max(0, transport.getPlayhead() - selectedVisualClip.start))), stroke); }} onCloseMaskBrush={() => setMaskBrushOpen(false)} onChangeQuality={transport.setPreviewQuality} onDismissNotice={() => session.setNotice(null)} onTogglePlay={transport.toggle} onSeek={transport.seek} onStepFrame={transport.stepFrame} onCaptureStill={() => { void handleCaptureStill(); }} />

        {!isTablet && inspectorNode(false)}
        {isTablet && !isPortrait && tabletDrawer === 'inspector' && (
          <ExcatTabletSheet open isPortrait={false} side="right" title={t.inspector.clipPropsTitle} onClose={() => setTabletDrawer('none')}>{inspectorNode(true)}</ExcatTabletSheet>
        )}
      </div>

      {isTablet && isPortrait && tabletDrawer !== 'none' && (
        <ExcatTabletSheet open isPortrait side={tabletDrawer === 'dock' ? 'left' : 'right'} title={tabletDrawer === 'dock' ? t.dock.tabs[dockTab] : t.inspector.clipPropsTitle} onClose={() => setTabletDrawer('none')}>
          {tabletDrawer === 'dock' ? dockNode(true, true) : inspectorNode(true)}
        </ExcatTabletSheet>
      )}

      <ExcatTimelineDock doc={session.doc} dispatcher={session.dispatcher} playhead={transport.playhead} getPlayhead={transport.getPlayhead} subscribePlayhead={transport.subscribePlayhead} durationTicks={transport.durationTicks} selectedClipId={session.selectedClipId} toolMode={toolMode} snapEnabled={snapEnabled} isTouchLayout={isTablet || isTouchCapable} zoomFitRef={zoomFitRef} locale={locale} t={t} visualCache={session.visualCache} onSetToolMode={setToolMode} onToggleSnap={() => setSnapEnabled((v) => !v)} onSelectClip={session.setSelectedClipId} onSeek={transport.seek} onScrubStart={transport.beginScrub} onScrubMove={transport.scrubTo} onScrubEnd={transport.endScrub} />

      {isTablet && (
        <ExcatTabletBottomBar locale={locale} selectedClip={selectedClip} playhead={transport.playhead} getPlayhead={transport.getPlayhead} dispatcher={session.dispatcher} onOpenDockTab={(nextTab) => { setDockTab(nextTab); setTabletDrawer((cur) => (cur === 'dock' && dockTab === nextTab ? 'none' : 'dock')); }} onOpenInspectorTab={(nextTab) => { setInspTab(nextTab); setTabletDrawer('inspector'); }} onToggleMonitorMode={(m) => setExtEditMode((cur) => (cur === m ? null : m))} onClearSelection={() => { session.setSelectedClipId(null); setTabletDrawer('none'); }} />
      )}

      <ExcatWorkspaceModals session={session} playhead={transport.getPlayhead()} locale={locale} t={t} projectsOpen={modal === 'projects'} exportOpen={modal === 'export'} guideOpen={modal === 'guide'} aiModelsOpen={modal === 'ai'} onCloseProjects={() => setModal('none')} onCloseExport={() => setModal('none')} onCloseGuide={() => setModal('none')} onCloseAiModels={() => setModal('none')} onReplayTour={triggerExcatTourReplay} />
      <ExcatOnboardingTour locale={locale} t={t} />
    </div>
  );
}
