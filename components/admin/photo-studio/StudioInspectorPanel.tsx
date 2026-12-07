import React from 'react';
import type {
  AspectPresetId,
  BgEngineQuality,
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
  onSetBrushMode: (m: 'erase' | 'restore' | null) => void;
  onSetBrushRadius: (r: number) => void;
  onSetPrivacyDrawEnabled: (v: boolean) => void;
  onSetPrivacyStyle: (s: 'mosaic' | 'blur') => void;
  onApplyEdit: (updater: (prev: StudioEditState) => StudioEditState, record?: boolean) => void;
  onRunCutout: () => void;
  onSelectAspect: (aspect: AspectPresetId) => void;
}

export function StudioInspectorPanel({
  activeTool,
  state,
  assets,
  estimate,
  aiStatus,
  aiError,
  activeEngineUsed,
  fallbackReason,
  privacyDrawEnabled,
  privacyStyle,
  maskBrushMode,
  maskBrushRadius,
  onSetBrushMode,
  onSetBrushRadius,
  onSetPrivacyDrawEnabled,
  onSetPrivacyStyle,
  onApplyEdit,
  onRunCutout,
  onSelectAspect,
}: StudioInspectorPanelProps) {
  return (
    <aside
      aria-label="Panel Kontrol dan Output Studio"
      className="w-full lg:w-[328px] shrink-0 bg-[#FDFCFA] border-t lg:border-t-0 lg:border-l border-[#0B1E4D]/12 flex flex-col min-h-0"
    >
      <div className="flex-1 overflow-y-auto p-4">
        {activeTool === 'cutout' && (
          <CutoutBgPanel
            background={state.background}
            hasCutout={Boolean(assets?.cutoutCanvas)}
            aiStatus={aiStatus}
            aiError={aiError}
            activeEngineUsed={activeEngineUsed}
            fallbackReason={fallbackReason}
            maskBrushMode={maskBrushMode}
            maskBrushRadius={maskBrushRadius}
            onSetBrushMode={onSetBrushMode}
            onSetBrushRadius={onSetBrushRadius}
            onRunCutout={onRunCutout}
            onRestoreOriginal={() =>
              onApplyEdit((p) => ({ ...p, background: { ...p.background, mode: 'original' } }))
            }
            onChangeBg={(patch) =>
              onApplyEdit((p) => ({ ...p, background: { ...p.background, ...patch } }))
            }
          />
        )}

        {activeTool === 'autofix' && (
          <AutoFixPanel
            sourceCanvas={assets?.sourceCanvas || null}
            tone={state.tone}
            onToggleAutoEnhance={() =>
              onApplyEdit((p) => ({ ...p, tone: { ...p.tone, autoEnhance: !p.tone.autoEnhance } }))
            }
            onSelectPreset={(preset) =>
              onApplyEdit((p) => ({ ...p, tone: { ...p.tone, preset } }))
            }
            onChangeStrength={(presetStrength) =>
              onApplyEdit((p) => ({ ...p, tone: { ...p.tone, presetStrength } }))
            }
          />
        )}

        {activeTool === 'crop' && (
          <CropFramePanel
            framing={state.framing}
            onSelectAspect={onSelectAspect}
            onChangeFraming={(patch) =>
              onApplyEdit((p) => ({ ...p, framing: { ...p.framing, ...patch } }))
            }
            onRotate={(delta) =>
              onApplyEdit((p) => ({
                ...p,
                framing: {
                  ...p.framing,
                  rotation: (((p.framing.rotation + delta + 360) % 360) as 0 | 90 | 180 | 270),
                },
              }))
            }
          />
        )}

        {activeTool === 'tone' && (
          <ToneSlidersPanel
            tone={state.tone}
            onChangeTone={(patch) => onApplyEdit((p) => ({ ...p, tone: { ...p.tone, ...patch } }))}
            onResetTone={() =>
              onApplyEdit((p) => ({
                ...p,
                tone: { ...p.tone, brightness: 0, shadows: 0, highlights: 0, contrast: 0, vibrance: 0, saturation: 0, warmth: 0, sharpness: 0 },
              }))
            }
          />
        )}

        {activeTool === 'privacy' && (
          <PrivacyLogoPanel
            regions={state.privacyRegions}
            drawEnabled={privacyDrawEnabled}
            drawStyle={privacyStyle}
            watermark={state.watermark}
            onToggleDraw={onSetPrivacyDrawEnabled}
            onChangeStyle={onSetPrivacyStyle}
            onAddCenterBox={() =>
              onApplyEdit((p) => ({
                ...p,
                privacyRegions: [...p.privacyRegions, { id: `pv-${Date.now()}`, x: 0.38, y: 0.35, w: 0.24, h: 0.22, style: privacyStyle }],
              }))
            }
            onRemoveBox={(id) =>
              onApplyEdit((p) => ({ ...p, privacyRegions: p.privacyRegions.filter((r) => r.id !== id) }))
            }
            onChangeWatermark={(patch) => onApplyEdit((p) => ({ ...p, watermark: { ...p.watermark, ...patch } }))}
          />
        )}
      </div>

      <StudioOutputCard
        sourceBytes={assets?.sourceBytes || 0}
        estimate={estimate}
        format={state.output.format}
        qualityPreset={state.output.qualityPreset}
        hasCutoutTransparent={
          state.background.mode === 'transparent' && Boolean(assets?.cutoutCanvas)
        }
        onChangeFormat={(format) =>
          onApplyEdit((p) => ({ ...p, output: { ...p.output, format } }))
        }
        onChangeQuality={(qualityPreset) =>
          onApplyEdit((p) => ({ ...p, output: { ...p.output, qualityPreset } }))
        }
      />
    </aside>
  );
}
