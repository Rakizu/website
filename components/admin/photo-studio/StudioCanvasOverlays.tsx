import type { PointerEvent } from 'react';
import React from 'react';
import { Trash2 } from 'lucide-react';
import type { CropRect, PrivacyBox } from '@/lib/studio/core/types';

interface StudioCanvasOverlaysProps {
  showCropHandles: boolean;
  showPrivacyBoxes: boolean;
  crop: CropRect;
  privacyRegions: PrivacyBox[];
  draftBox: CropRect | null;
  isComparing: boolean;
  onStartCropDrag: (kind: 'move-crop' | 'nw' | 'ne' | 'sw' | 'se', e: PointerEvent) => void;
  onRemovePrivacyBox: (id: string) => void;
}

export function StudioCanvasOverlays({
  showCropHandles,
  showPrivacyBoxes,
  crop,
  privacyRegions,
  draftBox,
  isComparing,
  onStartCropDrag,
  onRemovePrivacyBox,
}: StudioCanvasOverlaysProps) {
  return (
    <>
      {showCropHandles && (
        <div
          onPointerDown={(e) => onStartCropDrag('move-crop', e)}
          style={{
            left: `${crop.x * 100}%`,
            top: `${crop.y * 100}%`,
            width: `${crop.w * 100}%`,
            height: `${crop.h * 100}%`,
          }}
          className="absolute border-2 border-white shadow-[0_0_0_9999px_rgba(4,10,26,0.42)] cursor-move"
        >
          <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div key={idx} className="border border-white/30" />
            ))}
          </div>
          {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
            <button
              key={corner}
              type="button"
              aria-label={`Ubah ukuran potong ${corner}`}
              onPointerDown={(e) => onStartCropDrag(corner, e)}
              className={`absolute w-5 h-5 border-[#0B1E4D] bg-white shadow-sm cursor-pointer ${
                corner === 'nw'
                  ? '-top-2 -left-2 border-t-4 border-l-4 rounded-tl'
                  : corner === 'ne'
                    ? '-top-2 -right-2 border-t-4 border-r-4 rounded-tr'
                    : corner === 'sw'
                      ? '-bottom-2 -left-2 border-b-4 border-l-4 rounded-bl'
                      : '-bottom-2 -right-2 border-b-4 border-r-4 rounded-br'
              }`}
            />
          ))}
        </div>
      )}

      {showPrivacyBoxes &&
        privacyRegions.map((box, idx) => (
          <div
            key={box.id}
            style={{
              left: `${box.x * 100}%`,
              top: `${box.y * 100}%`,
              width: `${box.w * 100}%`,
              height: `${box.h * 100}%`,
            }}
            className="absolute border-2 border-dashed border-[#C79A45] bg-[#0B1E4D]/10 flex items-start justify-end p-1"
          >
            <button
              type="button"
              onClick={() => onRemovePrivacyBox(box.id)}
              aria-label={`Hapus kotak sensor ${idx + 1}`}
              className="w-6 h-6 rounded bg-[#0B1E4D] text-white inline-flex items-center justify-center hover:bg-red-700 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        ))}

      {draftBox && (
        <div
          style={{
            left: `${draftBox.x * 100}%`,
            top: `${draftBox.y * 100}%`,
            width: `${draftBox.w * 100}%`,
            height: `${draftBox.h * 100}%`,
          }}
          className="absolute border-2 border-[#1B45B4] bg-[#1B45B4]/15 pointer-events-none"
        />
      )}

      {isComparing && (
        <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md bg-[#0B1E4D] text-white text-xs font-bold">
          Menampilkan Foto Asli
        </div>
      )}
    </>
  );
}
