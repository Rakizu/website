// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { attachExcatRuntimeBridge } from '@/lib/excat/api/runtime-bridge';
import { asLen, ticksToSeconds } from '@/lib/excat/core/ticks';
import { captureFrameStill } from '@/lib/excat/export/export-apart';
import { triggerBlobDownload } from '@/hooks/excat/session-helpers';
import { useExcatAiTasks } from '@/hooks/excat/useExcatAiTasks';
import { useExcatKeymap } from '@/hooks/excat/useExcatKeymap';
import { useExcatLocale } from '@/hooks/excat/useExcatLocale';
import { useExcatSession } from '@/hooks/excat/useExcatSession';
import { useExcatTransport } from '@/hooks/excat/useExcatTransport';
import type { TimelineToolMode } from '@/hooks/excat/useTimelinePointer';
import { ExcatInspectorPanel } from './ExcatInspectorPanel';
import { ExcatLeftDock, type ExternalLutPreset } from './ExcatLeftDock';
import { ExcatPreviewMonitor } from './ExcatPreviewMonitor';
import { ExcatTimelineDock } from './ExcatTimelineDock';
import { ExcatTopBar } from './ExcatTopBar';
import { ExcatOnboardingTour, triggerExcatTourReplay } from './guides/ExcatOnboardingTour';
import { ExcatWorkspaceModals } from './modals/ExcatWorkspaceModals';

export interface ExcatWorkspaceProps {
  readonly leadingNavSlot?: React.ReactNode;
  readonly externalLuts?: readonly ExternalLutPreset[];
}

export function ExcatWorkspace({ leadingNavSlot, externalLuts }: ExcatWorkspaceProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const zoomFitRef = useRef<(() => void) | null>(null);
  const [modal, setModal] = useState<'none' | 'projects' | 'export' | 'guide' | 'ai'>('none');
  const [maskBrushOpen, setMaskBrushOpen] = useState(false);
  const [toolMode, setToolMode] = useState<TimelineToolMode>('select');
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [mobilePane, setMobilePane] = useState<'monitor' | 'assets' | 'inspector'>('monitor');

  const { locale, toggleLocale, t } = useExcatLocale('id');
  const session = useExcatSession();
  const aiTasks = useExcatAiTasks({
    doc: session.doc, projectId: session.projectId, storage: session.storage, framePool: session.framePool,
    dispatcher: session.dispatcher, runner: session.runner, pcmMap: session.pcmMap, onJob: session.setJobProgress, onNotice: session.setNotice,
  });
  const transport = useExcatTransport(session.doc, session.framePool, canvasRef, session.pcmMap);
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

  return (
    <div className="w-full h-[100dvh] flex flex-col bg-[#0B0B0E] text-[#F4F4F5] overflow-hidden">
      <ExcatTopBar leadingNavSlot={leadingNavSlot} projectName={session.projectName} sequence={seq} dispatcher={session.dispatcher} jobProgress={session.jobProgress} locale={locale} t={t} onToggleLocale={toggleLocale} onOpenProjects={() => setModal('projects')} onSaveProject={() => { void session.saveCurrentProject(); }} onOpenGuide={() => setModal('guide')} onOpenAiModels={() => setModal('ai')} onOpenExport={() => setModal('export')} />

      <div className="lg:hidden flex border-b border-white/10 bg-[#161619] px-2 py-1 gap-1 shrink-0">
        {(['monitor', 'assets', 'inspector'] as const).map((pane) => (
          <button key={pane} type="button" onClick={() => setMobilePane(pane)} aria-pressed={mobilePane === pane} className={`flex-1 py-1 rounded text-[11px] font-bold cursor-pointer ${mobilePane === pane ? 'bg-[#00D4DA] text-[#071316]' : 'bg-[#202026] text-[#A1A1AA]'}`}>
            {pane === 'monitor' ? t.topBar.mobileMonitor : pane === 'assets' ? t.topBar.mobileAssets : t.topBar.mobileInspector}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div className={`${mobilePane === 'assets' ? 'flex' : 'hidden'} lg:flex min-h-0`}>
          <ExcatLeftDock doc={session.doc} dispatcher={session.dispatcher} selectedClipId={session.selectedClipId} playhead={transport.playhead} getPlayhead={transport.getPlayhead} locale={locale} t={t} externalLuts={externalLuts} onImportMedia={(files) => session.importMediaFiles(files, transport.getPlayhead())} onImportSrt={(file) => { void session.importSrtFile(file); }} onImportCapCut={(file) => { void session.importCapCutFile(file); }} onRunBeatMarkers={aiTasks.runBeatMarkers} onRunWhisperCaptions={() => { void aiTasks.runWhisperCaptions(); }} onApplyTemplateDoc={session.applyTemplateDoc} onNotify={session.setNotice} />
        </div>

        <div className={`${mobilePane === 'monitor' ? 'flex' : 'hidden'} lg:flex flex-1 min-w-0 min-h-0`}>
          <ExcatPreviewMonitor canvasRef={canvasRef} fps={seq.frame.rate} width={seq.frame.width} height={seq.frame.height} playhead={transport.playhead} getPlayhead={transport.getPlayhead} subscribePlayhead={transport.subscribePlayhead} durationTicks={transport.durationTicks} playing={transport.playing} resting={transport.resting} shuttleRate={transport.shuttleRate} readStereoLevels={transport.readStereoLevels} previewQuality={transport.previewQuality} gpuBackend={transport.gpuBackend} selectedVisualClip={selectedVisualClip} selectedVisualMedia={selectedVisualMedia} dispatcher={session.dispatcher} notice={session.notice} locale={locale} t={t} maskBrushOpen={maskBrushOpen} onCommitMaskStroke={(stroke) => { if (selectedVisualClip) void aiTasks.paintMaskStroke(selectedVisualClip, ticksToSeconds(asLen(Math.max(0, transport.getPlayhead() - selectedVisualClip.start))), stroke); }} onCloseMaskBrush={() => setMaskBrushOpen(false)} onChangeQuality={transport.setPreviewQuality} onDismissNotice={() => session.setNotice(null)} onTogglePlay={transport.toggle} onSeek={transport.seek} onStepFrame={transport.stepFrame} onCaptureStill={() => { void handleCaptureStill(); }} />
        </div>

        <div className={`${mobilePane === 'inspector' ? 'flex' : 'hidden'} lg:flex min-h-0`}>
          <ExcatInspectorPanel sequence={seq} selectedClip={selectedClip} playhead={transport.playhead} dispatcher={session.dispatcher} clipProgress={clipProgress} locale={locale} t={t} onRunAiCutout={(c) => { void aiTasks.runClipCutout(c); }} onRunStabilize={aiTasks.runClipStabilize} onOpenMaskBrush={() => setMaskBrushOpen((v) => !v)} onIsolateVoice={aiTasks.applyVoiceIsolation} />
        </div>
      </div>

      <ExcatTimelineDock doc={session.doc} dispatcher={session.dispatcher} playhead={transport.playhead} getPlayhead={transport.getPlayhead} subscribePlayhead={transport.subscribePlayhead} durationTicks={transport.durationTicks} selectedClipId={session.selectedClipId} toolMode={toolMode} snapEnabled={snapEnabled} zoomFitRef={zoomFitRef} locale={locale} t={t} visualCache={session.visualCache} onSetToolMode={setToolMode} onToggleSnap={() => setSnapEnabled((v) => !v)} onSelectClip={session.setSelectedClipId} onSeek={transport.seek} />

      <ExcatWorkspaceModals session={session} playhead={transport.getPlayhead()} locale={locale} t={t} projectsOpen={modal === 'projects'} exportOpen={modal === 'export'} guideOpen={modal === 'guide'} aiModelsOpen={modal === 'ai'} onCloseProjects={() => setModal('none')} onCloseExport={() => setModal('none')} onCloseGuide={() => setModal('none')} onCloseAiModels={() => setModal('none')} onReplayTour={triggerExcatTourReplay} />

      <ExcatOnboardingTour locale={locale} t={t} />
    </div>
  );
}
