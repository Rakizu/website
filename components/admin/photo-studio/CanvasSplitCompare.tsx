import React, { useEffect, useRef } from 'react';
import { MoveHorizontal } from 'lucide-react';

interface CanvasSplitCompareProps {
  sourceCanvas: HTMLCanvasElement | null;
  ratio: number;
  onChangeRatio: (next: number) => void;
}

export function CanvasSplitCompare({
  sourceCanvas,
  ratio,
  onChangeRatio,
}: CanvasSplitCompareProps) {
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    const dest = overlayCanvasRef.current;
    if (!dest || !sourceCanvas) return;
    dest.width = sourceCanvas.width;
    dest.height = sourceCanvas.height;
    const ctx = dest.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, dest.width, dest.height);
    ctx.drawImage(sourceCanvas, 0, 0);
  }, [sourceCanvas]);

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const next = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / Math.max(1, rect.width)));
    onChangeRatio(next);
  };

  return (
    <div ref={trackRef} className="absolute inset-0 z-10 pointer-events-none select-none">
      <div
        className="w-full h-full overflow-hidden"
        style={{ clipPath: `inset(0 ${Math.round((1 - ratio) * 1000) / 10}% 0 0)` }}
      >
        <canvas ref={overlayCanvasRef} className="w-full h-full block object-contain" />
      </div>

      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#0B1E4D]/85 text-white text-[11px] font-semibold">
        Asli
      </span>
      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-[#0B1E4D]/85 text-white text-[11px] font-semibold">
        Hasil
      </span>

      <div
        role="slider"
        tabIndex={0}
        aria-label="Geser pembanding asli dan hasil"
        aria-valuemin={5}
        aria-valuemax={95}
        aria-valuenow={Math.round(ratio * 100)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') onChangeRatio(Math.max(0.05, ratio - 0.04));
          if (e.key === 'ArrowRight') onChangeRatio(Math.min(0.95, ratio + 0.04));
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          draggingRef.current = true;
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateFromClientX(e.clientX);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        style={{ left: `${ratio * 100}%` }}
        className="pointer-events-auto absolute top-0 bottom-0 -translate-x-1/2 w-6 flex items-center justify-center cursor-ew-resize focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
      >
        <span aria-hidden="true" className="w-0.5 h-full bg-[#FDFCFA] shadow-sm" />
        <span
          aria-hidden="true"
          className="absolute w-7 h-7 rounded-full bg-[#0B1E4D] text-white border-2 border-[#FDFCFA] shadow-md flex items-center justify-center"
        >
          <MoveHorizontal className="w-3.5 h-3.5" />
        </span>
      </div>
    </div>
  );
}
