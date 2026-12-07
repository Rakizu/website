import React from 'react';
import type {
  AspectPresetId,
  BgEngineQuality,
  CustomColorPreset,
  OutputEstimate,
  StudioAssets,
  StudioEditState,
  StudioToolId,
} from '@/lib/studio/core/types';
import type { BgRemovalStatus } from '@/hooks/studio/useBackgroundRemoval';
import { StudioOutputCard } from './StudioOutputCard';
import { CutoutBgPanel } from './panels/CutoutBgPanel';
import { AutoFixPanel } from './panels/AutoFixPanel';
import { CropFramePanel } from './panels/CropFramePanel';
import { ToneSlidersPanel } from './panels/ToneSlidersPanel';
import { PrivacyLogoPanel } from './panels/PrivacyLogoPanel';

interface StudioInspectorPanelProps {
  activeTool: StudioToolId;
  state: StudioEditState;
  assets: StudioAssets | null;
  estimate: OutputEstimate | null;
  aiStatus: BgRemovalStatus;
  aiError: string | null;
  activeEngineUsed: BgEngineQuality;
  fallbackReason: string | null;
  privacyDrawEnabled: boolean;
  privacyStyle: 'mosaic' | 'blur';
  maskBrushMode: 'erase' | 'restore' | null;
  maskBrushRadius: number;
  wandPickActive: boolean;
  customPresets: readonly CustomColorPreset[];
  presetImportError: string | null;
  onSetBrushMode: (m: 'erase' | 'restore' | null) => void;
  onSetBrushRadius: (r: number) => void;
  onToggleWandPick: (v: boolean) => void;
  onSetPrivacyDrawEnabled: (v: boolean) => void;
  onSetPrivacyStyle: (s: 'mosaic' | 'blur') => void;
  onApplyEdit: (updater: (prev: StudioEditState) => StudioEditState, record?: boolean) => void;
  onRunCutout: () => void;
  onSelectAspect: (aspect: AspectPresetId) => void;
  onImportPresetFiles: (files: FileList | File[]) => void;
  onSaveToneAsPreset: (name: string) => void;
  onExportCustomPreset: (preset: CustomColorPreset) => void;
  onDeleteCustomPreset: (id: string) => void;
}

export function StudioInspectorPanel(p: StudioInspectorPanelProps) {
  const { activeTool, state, assets, estimate, onApplyEdit } = p;

  return (
    <aside
      aria-label="Panel Kontrol dan Output Studio"
      className="w-full lg:w-[364px] xl:w-[384px] shrink-0 bg-[#FDFCFA] border-t lg:border-t-0 lg:border-l border-[#0B1E4D]/12 flex flex-col min-h-0 flex-1 lg:flex-initial"
    >
      <div className="flex-1 overflow-y-auto p-3.5">
        {activeTool === 'cutout' && (
          <CutoutBgPanel
            background={state.background}
            hasCutout={Boolean(assets?.cutoutCanvas)}
            aiStatus={p.aiStatus}
            aiError={p.aiError}
            activeEngineUsed={p.activeEngineUsed}
            fallbackReason={p.fallbackReason}
            maskBrushMode={p.maskBrushMode}
            maskBrushRadius={p.maskBrushRadius}
            wandPickActive={p.wandPickActive}
            onSetBrushMode={p.onSetBrushMode}
            onSetBrushRadius={p.onSetBrushRadius}
            onToggleWandPick={p.onToggleWandPick}
            onRunCutout={p.onRunCutout}
            onRestoreOriginal={() => onApplyEdit((s) => ({ ...s, background: { ...s.background, mode: 'original' } }))}
            onChangeBg={(patch) => onApplyEdit((s) => ({ ...s, background: { ...s.background, ...patch } }))}
          />
        )}

        {activeTool === 'autofix' && (
          <AutoFixPanel
            sourceCanvas={assets?.sourceCanvas || null}
            tone={state.tone}
            customPresets={p.customPresets}
            importError={p.presetImportError}
            onToggleAutoEnhance={() => onApplyEdit((s) => ({ ...s, tone: { ...s.tone, autoEnhance: !s.tone.autoEnhance } }))}
            onSelectPreset={(preset) => onApplyEdit((s) => ({ ...s, tone: { ...s.tone, preset, customPresetId: null } }))}
            onSelectCustomPreset={(preset) => onApplyEdit((s) => ({ ...s, tone: { ...s.tone, preset: 'normal', customPresetId: preset.id } }))}
            onChangeStrength={(presetStrength) => onApplyEdit((s) => ({ ...s, tone: { ...s.tone, presetStrength } }))}
            onImportFiles={p.onImportPresetFiles}
            onExportPreset={p.onExportCustomPreset}
            onDeletePreset={(id) => {
              p.onDeleteCustomPreset(id);
              if (state.tone.customPresetId === id) {
                onApplyEdit((s) => ({ ...s, tone: { ...s.tone, customPresetId: null } }));
              }
            }}
          />
        )}

        {activeTool === 'crop' && (
          <CropFramePanel
            framing={state.framing}
            onSelectAspect={p.onSelectAspect}
            onChangeFraming={(patch) => onApplyEdit((s) => ({ ...s, framing: { ...s.framing, ...patch } }))}
            onRotate={(delta) =>
              onApplyEdit((s) => ({
                ...s,
                framing: { ...s.framing, rotation: (((s.framing.rotation + delta + 360) % 360) as 0 | 90 | 180 | 270) },
              }))
            }
          />
        )}

        {activeTool === 'tone' && (
          <ToneSlidersPanel
            tone={state.tone}
            onChangeTone={(patch) => onApplyEdit((s) => ({ ...s, tone: { ...s.tone, ...patch } }))}
            onSaveCustomPreset={p.onSaveToneAsPreset}
            onResetTone={() =>
              onApplyEdit((s) => ({
                ...s,
                tone: { ...s.tone, brightness: 0, shadows: 0, highlights: 0, contrast: 0, vibrance: 0, saturation: 0, warmth: 0, sharpness: 0 },
              }))
            }
          />
        )}

        {activeTool === 'privacy' && (
          <PrivacyLogoPanel
            regions={state.privacyRegions}
            drawEnabled={p.privacyDrawEnabled}
            drawStyle={p.privacyStyle}
            watermark={state.watermark}
            onToggleDraw={p.onSetPrivacyDrawEnabled}
            onChangeStyle={p.onSetPrivacyStyle}
            onAddCenterBox={() =>
              onApplyEdit((s) => ({
                ...s,
                privacyRegions: [...s.privacyRegions, { id: `pv-${Date.now()}`, x: 0.38, y: 0.35, w: 0.24, h: 0.22, style: p.privacyStyle }],
              }))
            }
            onRemoveBox={(id) => onApplyEdit((s) => ({ ...s, privacyRegions: s.privacyRegions.filter((r) => r.id !== id) }))}
            onChangeWatermark={(patch) => onApplyEdit((s) => ({ ...s, watermark: { ...s.watermark, ...patch } }))}
          />
        )}
      </div>

      <StudioOutputCard
        sourceBytes={assets?.sourceBytes || 0}
        estimate={estimate}
        format={state.output.format}
        qualityPreset={state.output.qualityPreset}
        hasCutoutTransparent={state.background.mode === 'transparent' && Boolean(assets?.cutoutCanvas)}
        onChangeFormat={(format) => onApplyEdit((s) => ({ ...s, output: { ...s.output, format } }))}
        onChangeQuality={(qualityPreset) => onApplyEdit((s) => ({ ...s, output: { ...s.output, qualityPreset } }))}
      />
    </aside>
  );
}
