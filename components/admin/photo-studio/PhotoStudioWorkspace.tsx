'use client';

import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import type { CmsMediaDomain } from '@/lib/cloudinary/naming';
import { ASPECT_OPTIONS, getModifiedStudioTools } from '@/lib/studio/core/presets';
import type { UploadedStudioResult } from '@/lib/studio/core/types';
import { useCustomPresets } from '@/hooks/studio/useCustomPresets';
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
  menuLeadingSlot?: React.ReactNode;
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
  menuLeadingSlot,
  topSlot,
}: PhotoStudioWorkspaceProps) {
  const [privacyDrawEnabled, setPrivacyDrawEnabled] = useState(false);
  const [privacyStyle, setPrivacyStyle] = useState<'mosaic' | 'blur'>('mosaic');
  const [maskBrushMode, setMaskBrushMode] = useState<'erase' | 'restore' | null>(null);
  const [maskBrushRadius, setMaskBrushRadius] = useState(0.035);
  const [wandPickActive, setWandPickActive] = useState(false);
  const [mobilePane, setMobilePane] = useState<'canvas' | 'controls'>('canvas');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const session = useStudioSession({ source, domain, entitySlug, slot, year, onSaved });
  const presetStore = useCustomPresets();
  const s = session.history.state;
  const { estimate } = useStudioPreview({
    canvasRef,
    assets: session.assets,
    state: s,
    isComparing: session.history.isComparing,
    domain,
    entitySlug,
    slot,
    year,
  });

  const modifiedTools = useMemo(() => getModifiedStudioTools(s), [s]);
  const aspectLabel = ASPECT_OPTIONS.find((item) => item.id === session.profile.defaultAspect)?.label || 'Bebas';

  const handleImportPresets = async (files: FileList | File[]) => {
    const imported = await presetStore.importPresetFiles(files);
    if (imported) {
      session.history.applyEdit((prev) => ({ ...prev, tone: { ...prev.tone, preset: 'normal', customPresetId: imported.id } }));
    }
  };

  const handleSavePreset = (name: string) => {
    const created = presetStore.saveToneAsPreset(name, s.tone);
    session.history.applyEdit((prev) => ({ ...prev, tone: { ...prev.tone, preset: 'normal', customPresetId: created.id } }));
  };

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
        leadingSlot={menuLeadingSlot}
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
        <div role="alert" className="mx-4 mt-2.5 px-3.5 py-2 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{session.loadError || session.saveError}</span>
        </div>
      )}

      <div className="lg:hidden flex border-b border-[#0B1E4D]/12 bg-[#FDFCFA] px-3 py-1.5 gap-1.5">
        {(['canvas', 'controls'] as const).map((pane) => (
          <button key={pane} type="button" onClick={() => setMobilePane(pane)} aria-pressed={mobilePane === pane} className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${mobilePane === pane ? 'bg-[#0B1E4D] text-white' : 'bg-[#F8F7F4] text-[#4D5B7C]'}`}>
            {pane === 'canvas' ? 'Kanvas Foto' : 'Panel Kontrol'}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <StudioToolRail activeTool={session.activeTool} modifiedTools={modifiedTools} onSelectTool={session.setActiveTool} />

        <div className={`${mobilePane === 'canvas' ? 'flex' : 'hidden'} lg:flex flex-1 min-w-0 min-h-0 flex-col`}>
          {!session.assets && !session.loadError ? (
            <div className="flex-1 flex items-center justify-center bg-[#E6EAF2] text-xs font-semibold text-[#4D5B7C]">
              Memuat foto ke kanvas Studio...
            </div>
          ) : (
            <StudioCanvasStage
              canvasRef={canvasRef} stageRef={stageRef} sourceCanvas={session.assets?.sourceCanvas || null}
              activeTool={session.activeTool} framing={s.framing}
              isTransparentBg={s.background.mode === 'transparent' && Boolean(session.bgAi.cutoutCanvas)}
              isComparing={session.history.isComparing}
              sourceSize={{ w: session.assets?.sourceWidth || 1, h: session.assets?.sourceHeight || 1 }}
              privacyRegions={s.privacyRegions} privacyDrawEnabled={privacyDrawEnabled} privacyStyle={privacyStyle}
              maskBrushMode={maskBrushMode} maskBrushRadius={maskBrushRadius} wandPickActive={wandPickActive}
              onPickWandSeed={(pt) => {
                setWandPickActive(false);
                session.history.applyEdit((prev) => ({ ...prev, background: { ...prev.background, wandSeedPoint: pt } }));
              }}
              onStepBrushRadius={(delta) => setMaskBrushRadius((r) => Math.max(0.015, Math.min(0.09, Number((r + delta).toFixed(3)))))}
              aiRunning={session.bgAi.status === 'running'} aiProgressText={session.bgAi.progressText}
              aiProgressPercent={session.bgAi.progressPercent} aiEngineQuality={s.background.engineQuality}
              stateSnapshot={s} onUpdateState={session.history.applyEdit} onCommitSnapshot={session.history.commitDragSnapshot}
              onRemovePrivacyBox={(id) => session.history.applyEdit((prev) => ({ ...prev, privacyRegions: prev.privacyRegions.filter((r) => r.id !== id) }))}
            />
          )}
        </div>

        <div className={`${mobilePane === 'controls' ? 'flex' : 'hidden'} lg:flex min-h-0 flex-1 lg:flex-initial`}>
          <StudioInspectorPanel
            activeTool={session.activeTool} state={s} assets={session.assets} estimate={estimate}
            aiStatus={session.bgAi.status} aiError={session.bgAi.error}
            activeEngineUsed={session.bgAi.engineUsed} fallbackReason={session.bgAi.fallbackReason}
            privacyDrawEnabled={privacyDrawEnabled} privacyStyle={privacyStyle}
            maskBrushMode={maskBrushMode} maskBrushRadius={maskBrushRadius} wandPickActive={wandPickActive}
            customPresets={presetStore.customPresets} presetImportError={presetStore.importError}
            onSetBrushMode={(m) => { setWandPickActive(false); setMaskBrushMode(m); }}
            onSetBrushRadius={setMaskBrushRadius} onToggleWandPick={(v) => { setMaskBrushMode(null); setWandPickActive(v); }}
            onSetPrivacyDrawEnabled={setPrivacyDrawEnabled} onSetPrivacyStyle={setPrivacyStyle}
            onApplyEdit={session.history.applyEdit} onRunCutout={session.runCutout} onSelectAspect={session.selectAspect}
            onImportPresetFiles={handleImportPresets} onSaveToneAsPreset={handleSavePreset}
            onExportCustomPreset={presetStore.exportCustomPreset} onDeleteCustomPreset={presetStore.deleteCustomPreset}
          />
        </div>
      </div>
    </div>
  );
}
