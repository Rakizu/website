import React, { useState, type RefObject } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import type { FramingSpec, PrivacyBox, StudioToolId } from '@/lib/studio/core/types';
import { useCanvasGesture } from '@/hooks/studio/useCanvasGesture';
import { StudioCanvasOverlays } from './StudioCanvasOverlays';

const HELPER_TEXT: Record<StudioToolId, string> = {
  cutout: 'Klik Hapus Background untuk memisahkan subjek, lalu pilih warna pas foto atau transparan.',
  autofix: 'Klik Perbaiki Foto Otomatis untuk menormalkan foto gelap atau pilih preset di kanan.',
  crop: 'Geser siku putih pada foto untuk memotong, atau aktifkan Muatkan Utuh agar kepala aman.',
  tone: 'Geser slider sesuai kebutuhan. Klik dua kali angka di kanan slider untuk kembali ke 0.',
  privacy: 'Aktifkan Tarik Kotak Sensor lalu seret di atas wajah atau data yang ingin ditutup.',
};

interface StudioCanvasStageProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  stageRef: RefObject<HTMLDivElement | null>;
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
  aiRunning: boolean;
  aiProgressText: string;
  aiProgressPercent: number;
  stateSnapshot: Parameters<typeof useCanvasGesture>[0]['state'];
  onUpdateState: Parameters<typeof useCanvasGesture>[0]['onUpdateState'];
  onCommitSnapshot: Parameters<typeof useCanvasGesture>[0]['onCommitSnapshot'];
  onRemovePrivacyBox: (id: string) => void;
}

export function StudioCanvasStage({
  canvasRef,
  stageRef,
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
  aiRunning,
  aiProgressText,
  aiProgressPercent,
  stateSnapshot,
  onUpdateState,
  onCommitSnapshot,
  onRemovePrivacyBox,
}: StudioCanvasStageProps) {
  const [viewZoom, setViewZoom] = useState(1);

  const { draftBox, startCropDrag, startStagePointerDown, onPointerMove, onPointerUp } =
    useCanvasGesture({
      stageRef,
      activeTool,
      state: stateSnapshot,
      sourceSize,
      privacyDrawEnabled,
      privacyStyle,
      maskBrushMode,
      maskBrushRadius,
      onUpdateState,
      onCommitSnapshot,
    });

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-[#E6EAF2] relative overflow-hidden">
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 overflow-auto">
        <div
          ref={stageRef}
          onPointerDown={startStagePointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          style={{
            transform: `scale(${viewZoom})`,
            transformOrigin: 'center center',
            backgroundImage: isTransparentBg
              ? 'linear-gradient(45deg, #CBD5E1 25%, #FFFFFF 25%), linear-gradient(-45deg, #CBD5E1 25%, #FFFFFF 25%), linear-gradient(45deg, transparent 75%, #CBD5E1 75%), linear-gradient(-45deg, transparent 75%, #CBD5E1 75%)'
              : undefined,
            backgroundSize: '18px 18px',
            backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0',
          }}
          className={`relative inline-block shadow-md border border-[#0B1E4D]/20 bg-[#FDFCFA] select-none ${
            (activeTool === 'privacy' && privacyDrawEnabled) || (activeTool === 'cutout' && maskBrushMode)
              ? 'cursor-crosshair'
              : ''
          }`}
        >
          <canvas
            ref={canvasRef}
            className="block max-w-full max-h-[58vh] lg:max-h-[66vh] w-auto h-auto"
          />

          <StudioCanvasOverlays
            showCropHandles={activeTool === 'crop' && framing.frameMode === 'crop' && !isComparing}
            showPrivacyBoxes={activeTool === 'privacy' && !isComparing}
            crop={framing.cropRect}
            privacyRegions={privacyRegions}
            draftBox={draftBox}
            isComparing={isComparing}
            onStartCropDrag={startCropDrag}
            onRemovePrivacyBox={onRemovePrivacyBox}
          />
        </div>
      </div>

      {aiRunning && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 bg-[#040A1A]/65 flex items-center justify-center p-4 z-20"
        >
          <div className="w-full max-w-xs rounded-xl bg-[#FDFCFA] border border-[#0B1E4D]/20 p-4 space-y-2.5 shadow-lg">
            <div className="flex items-center justify-between text-xs font-bold text-[#0B1E4D]">
              <span>{aiProgressText || 'Memproses latar belakang...'}</span>
              <span>{aiProgressPercent}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#E6EAF2] overflow-hidden">
              <div
                className="h-full bg-[#1B45B4] transition-all duration-200"
                style={{ width: `${Math.max(8, aiProgressPercent)}%` }}
              />
            </div>
            <p className="text-[11px] text-[#4D5B7C]">
              Berjalan lokal di browser Anda. Pemakaian pertama mengunduh model sekali saja.
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 px-4 py-2 bg-[#FDFCFA] border-t border-[#0B1E4D]/12 text-xs text-[#4D5B7C]">
        <p className="truncate">{HELPER_TEXT[activeTool]}</p>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setViewZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
            aria-label="Perkecil tampilan kanvas"
            className="w-7 h-7 rounded-md hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setViewZoom(1)}
            className="px-2 py-1 rounded-md hover:bg-[#E6EAF2] text-[11px] font-bold text-[#141D33] cursor-pointer"
          >
            {Math.round(viewZoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setViewZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
            aria-label="Perbesar tampilan kanvas"
            className="w-7 h-7 rounded-md hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
