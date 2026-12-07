import React, { type RefObject } from 'react';
import type { BgEngineQuality, FramingSpec, PrivacyBox, StudioToolId } from '@/lib/studio/core/types';
import { useCanvasGesture } from '@/hooks/studio/useCanvasGesture';
import { useCanvasViewport } from '@/hooks/studio/useCanvasViewport';
import { CanvasSplitCompare } from './CanvasSplitCompare';
import { StudioCanvasFooter } from './StudioCanvasFooter';
import { StudioCanvasOverlays } from './StudioCanvasOverlays';
import { StudioProgressOverlay } from './StudioProgressOverlay';

const HELPER_TEXT: Record<StudioToolId, string> = {
  cutout: 'Ctrl+Scroll untuk zoom · Spasi+Tarik untuk geser kanvas · Tekan \\ untuk bandingkan.',
  autofix: 'Pilih template atau impor file .cube/.xmp/.json lalu atur kekuatannya di kanan.',
  crop: 'Seret siku bingkai putih di kanvas untuk memotong foto secara langsung.',
  tone: 'Geser slider untuk atur cahaya & warna. Klik angka di kanan slider untuk reset cepat.',
  privacy: 'Aktifkan Tarik Kotak Sensor lalu seret di atas area yang perlu disamarkan.',
};

interface StudioCanvasStageProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  stageRef: RefObject<HTMLDivElement | null>;
  sourceCanvas: HTMLCanvasElement | null;
  activeTool: StudioToolId;
  framing: FramingSpec;
  isTransparentBg: boolean;
  isComparing: boolean;
  sourceSize: { w: number; h: number };
  privacyRegions: PrivacyBox[];
  privacyDrawEnabled: boolean;
  privacyStyle: 'mosaic' | 'blur';
  maskBrushMode: 'erase' | 'restore' | null;
  maskBrushRadius: number;
  wandPickActive: boolean;
  onPickWandSeed: (pt: { x: number; y: number }) => void;
  onStepBrushRadius: (delta: number) => void;
  aiRunning: boolean;
  aiProgressText: string;
  aiProgressPercent: number;
  aiEngineQuality: BgEngineQuality;
  stateSnapshot: Parameters<typeof useCanvasGesture>[0]['state'];
  onUpdateState: Parameters<typeof useCanvasGesture>[0]['onUpdateState'];
  onCommitSnapshot: Parameters<typeof useCanvasGesture>[0]['onCommitSnapshot'];
  onRemovePrivacyBox: (id: string) => void;
}

export function StudioCanvasStage({
  canvasRef,
  stageRef,
  sourceCanvas,
  activeTool,
  framing,
  isTransparentBg,
  isComparing,
  sourceSize,
  privacyRegions,
  privacyDrawEnabled,
  privacyStyle,
  maskBrushMode,
  maskBrushRadius,
  wandPickActive,
  onPickWandSeed,
  onStepBrushRadius,
  aiRunning,
  aiProgressText,
  aiProgressPercent,
  aiEngineQuality,
  stateSnapshot,
  onUpdateState,
  onCommitSnapshot,
  onRemovePrivacyBox,
}: StudioCanvasStageProps) {
  const viewport = useCanvasViewport({
    canBrushShortcut: activeTool === 'cutout' && Boolean(maskBrushMode),
    onStepBrushRadius,
  });

  const gesture = useCanvasGesture({
    stageRef,
    activeTool,
    state: stateSnapshot,
    sourceSize,
    privacyDrawEnabled,
    privacyStyle,
    maskBrushMode,
    maskBrushRadius,
    wandPickActive,
    onPickWandSeed,
    onUpdateState,
    onCommitSnapshot,
  });

  const interactiveCursor = viewport.spacePressed
    ? 'cursor-grab'
    : (activeTool === 'privacy' && privacyDrawEnabled) ||
        (activeTool === 'cutout' && (maskBrushMode || wandPickActive))
      ? 'cursor-crosshair'
      : '';

  const hintText = wandPickActive
    ? 'Klik area warna latar pada foto untuk mengambil sampel warna.'
    : HELPER_TEXT[activeTool];

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-[#E6EAF2] relative overflow-hidden">
      <div
        onWheel={viewport.handleWheel}
        onPointerDown={(e) => viewport.startPanDrag(e)}
        onPointerMove={(e) => viewport.movePanDrag(e)}
        onPointerUp={() => viewport.endPanDrag()}
        className="flex-1 flex items-center justify-center p-2 sm:p-3 overflow-auto"
      >
        <div
          ref={stageRef}
          onPointerDown={(e) => {
            if (!viewport.spacePressed) gesture.startStagePointerDown(e);
          }}
          onPointerMove={gesture.onPointerMove}
          onPointerUp={gesture.onPointerUp}
          style={{
            transform: `translate(${viewport.pan.x}px, ${viewport.pan.y}px) scale(${viewport.viewZoom})`,
            transformOrigin: 'center center',
            backgroundImage: isTransparentBg
              ? 'linear-gradient(45deg, #CBD5E1 25%, #FFFFFF 25%), linear-gradient(-45deg, #CBD5E1 25%, #FFFFFF 25%), linear-gradient(45deg, transparent 75%, #CBD5E1 75%), linear-gradient(-45deg, transparent 75%, #CBD5E1 75%)'
              : undefined,
            backgroundSize: '18px 18px',
            backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0',
          }}
          className={`relative inline-block shadow-md border border-[#0B1E4D]/20 bg-[#FDFCFA] select-none transition-transform duration-75 ${interactiveCursor}`}
        >
          <canvas ref={canvasRef} className="block max-w-full max-h-[calc(100dvh-160px)] lg:max-h-[calc(100dvh-96px)] w-auto h-auto" />

          {viewport.splitCompare && !isComparing && (
            <CanvasSplitCompare
              sourceCanvas={sourceCanvas}
              ratio={viewport.splitRatio}
              onChangeRatio={viewport.setSplitRatio}
            />
          )}

          <StudioCanvasOverlays
            showCropHandles={activeTool === 'crop' && framing.frameMode === 'crop' && !isComparing && !viewport.splitCompare}
            showPrivacyBoxes={activeTool === 'privacy' && !isComparing}
            crop={framing.cropRect}
            privacyRegions={privacyRegions}
            draftBox={gesture.draftBox}
            isComparing={isComparing}
            onStartCropDrag={gesture.startCropDrag}
            onRemovePrivacyBox={onRemovePrivacyBox}
          />
        </div>
      </div>

      <StudioProgressOverlay visible={aiRunning} label={aiProgressText} percent={aiProgressPercent} engineQuality={aiEngineQuality} />

      <StudioCanvasFooter
        hintText={hintText}
        splitCompare={viewport.splitCompare}
        viewZoom={viewport.viewZoom}
        onToggleSplit={() => viewport.setSplitCompare((v) => !v)}
        onZoomBy={viewport.zoomBy}
        onFitToScreen={viewport.fitToScreen}
      />
    </div>
  );
}
