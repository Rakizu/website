'use client';

import React, { useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import type { CmsMediaDomain } from '@/lib/cloudinary/naming';
import { ASPECT_OPTIONS } from '@/lib/studio/core/presets';
import type { UploadedStudioResult } from '@/lib/studio/core/types';
import { useStudioSession } from '@/hooks/studio/useStudioSession';
import { useStudioPreview } from '@/hooks/studio/useStudioPreview';
import { StudioMenuBar } from './StudioMenuBar';
import { StudioToolRail } from './StudioToolRail';
import { StudioCanvasStage } from './StudioCanvasStage';
import { StudioInspectorPanel } from './StudioInspectorPanel';

export interface PhotoStudioWorkspaceProps {
  source: File | string;
  domain: CmsMediaDomain;
  entitySlug: string;
  slot?: string;
  year?: string;
  mode: 'modal' | 'standalone';
  onSaved: (result: UploadedStudioResult) => void;
  onCancel?: () => void;
  topSlot?: React.ReactNode;
}

export function PhotoStudioWorkspace({
  source,
  domain,
  entitySlug,
  slot,
  year,
  mode,
  onSaved,
  onCancel,
  topSlot,
}: PhotoStudioWorkspaceProps) {
  const [privacyDrawEnabled, setPrivacyDrawEnabled] = useState(false);
  const [privacyStyle, setPrivacyStyle] = useState<'mosaic' | 'blur'>('mosaic');
  const [maskBrushMode, setMaskBrushMode] = useState<'erase' | 'restore' | null>(null);
  const [maskBrushRadius, setMaskBrushRadius] = useState(0.035);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const session = useStudioSession({ source, domain, entitySlug, slot, year, onSaved });
  const { estimate } = useStudioPreview({
    canvasRef,
    assets: session.assets,
    state: session.history.state,
    isComparing: session.history.isComparing,
    domain,
    entitySlug,
    slot,
    year,
  });

  const aspectLabel =
    ASPECT_OPTIONS.find((item) => item.id === session.profile.defaultAspect)?.label || 'Bebas';

  return (
    <div className="flex flex-col h-full bg-[#F8F7F4] text-[#141D33] overflow-hidden">
      <StudioMenuBar
        profileLabel={session.profile.label}
        defaultAspectLabel={aspectLabel}
        canUndo={session.history.canUndo}
        canRedo={session.history.canRedo}
        isComparing={session.history.isComparing}
        isSaving={session.isSaving}
        isBusy={!session.assets || session.bgAi.status === 'running'}
        mode={mode}
        onUndo={session.history.undo}
        onRedo={session.history.redo}
        onReset={() => session.history.reset(session.profile.defaultAspect)}
        onCompareStart={() => session.history.setIsComparing(true)}
        onCompareEnd={() => session.history.setIsComparing(false)}
        onDownload={session.downloadOutput}
        onSave={session.saveToCms}
        onCancel={onCancel}
      />

      {topSlot}

      {(session.loadError || session.saveError) && (
        <div role="alert" className="mx-4 mt-3 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{session.loadError || session.saveError}</span>
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <StudioToolRail activeTool={session.activeTool} onSelectTool={session.setActiveTool} />

        {!session.assets && !session.loadError ? (
          <div className="flex-1 flex items-center justify-center bg-[#E6EAF2] text-xs font-semibold text-[#4D5B7C]">
            Memuat foto ke kanvas Studio...
          </div>
        ) : (
          <StudioCanvasStage
            canvasRef={canvasRef}
            stageRef={stageRef}
            activeTool={session.activeTool}
            framing={session.history.state.framing}
            isTransparentBg={
              session.history.state.background.mode === 'transparent' &&
              Boolean(session.bgAi.cutoutCanvas)
            }
            isComparing={session.history.isComparing}
            sourceSize={{
              w: session.assets?.sourceWidth || 1,
              h: session.assets?.sourceHeight || 1,
            }}
            privacyRegions={session.history.state.privacyRegions}
            privacyDrawEnabled={privacyDrawEnabled}
            privacyStyle={privacyStyle}
            maskBrushMode={maskBrushMode}
            maskBrushRadius={maskBrushRadius}
            aiRunning={session.bgAi.status === 'running'}
            aiProgressText={session.bgAi.progressText}
            aiProgressPercent={session.bgAi.progressPercent}
            aiEngineQuality={session.history.state.background.engineQuality}
            stateSnapshot={session.history.state}
            onUpdateState={session.history.applyEdit}
            onCommitSnapshot={session.history.commitDragSnapshot}
            onRemovePrivacyBox={(id) =>
              session.history.applyEdit((prev) => ({
                ...prev,
                privacyRegions: prev.privacyRegions.filter((r) => r.id !== id),
              }))
            }
          />
        )}

        <StudioInspectorPanel
          activeTool={session.activeTool}
          state={session.history.state}
          assets={session.assets}
          estimate={estimate}
          aiStatus={session.bgAi.status}
          aiError={session.bgAi.error}
          activeEngineUsed={session.bgAi.engineUsed}
          fallbackReason={session.bgAi.fallbackReason}
          privacyDrawEnabled={privacyDrawEnabled}
          privacyStyle={privacyStyle}
          maskBrushMode={maskBrushMode}
          maskBrushRadius={maskBrushRadius}
          onSetBrushMode={setMaskBrushMode}
          onSetBrushRadius={setMaskBrushRadius}
          onSetPrivacyDrawEnabled={setPrivacyDrawEnabled}
          onSetPrivacyStyle={setPrivacyStyle}
          onApplyEdit={session.history.applyEdit}
          onRunCutout={session.runCutout}
          onSelectAspect={session.selectAspect}
        />
      </div>
    </div>
  );
}
