import React from 'react';
import { Columns2, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';

interface StudioCanvasFooterProps {
  hintText: string;
  splitCompare: boolean;
  viewZoom: number;
  onToggleSplit: () => void;
  onZoomBy: (delta: number) => void;
  onFitToScreen: () => void;
}

export function StudioCanvasFooter({
  hintText,
  splitCompare,
  viewZoom,
  onToggleSplit,
  onZoomBy,
  onFitToScreen,
}: StudioCanvasFooterProps) {
  return (
    <div className="h-8 flex items-center justify-between gap-2 px-3 bg-[#FDFCFA] border-t border-[#0B1E4D]/12 text-[11px] text-[#4D5B7C] shrink-0">
      <p className="truncate font-medium">{hintText}</p>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onToggleSplit}
          aria-pressed={splitCompare}
          title="Bandingkan geser Asli | Hasil (Tombol \)"
          className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
            splitCompare ? 'bg-[#0B1E4D] text-white' : 'hover:bg-[#E6EAF2] text-[#141D33]'
          }`}
        >
          <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Split</span>
        </button>

        <button
          type="button"
          onClick={() => onZoomBy(-0.2)}
          aria-label="Perkecil tampilan kanvas"
          className="w-7 h-7 rounded-md hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] cursor-pointer"
        >
          <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <span className="px-1.5 text-xs font-mono font-bold text-[#141D33] tabular-nums">
          {Math.round(viewZoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => onZoomBy(0.2)}
          aria-label="Perbesar tampilan kanvas"
          className="w-7 h-7 rounded-md hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onFitToScreen}
          title="Pas layar (Tekan 0)"
          aria-label="Pas layar"
          className="px-2 py-1 rounded-md hover:bg-[#E6EAF2] text-xs font-semibold text-[#141D33] inline-flex items-center gap-1 cursor-pointer"
        >
          <Maximize2 className="w-3 h-3" aria-hidden="true" />
          <span className="hidden md:inline">Pas</span>
        </button>
      </div>
    </div>
  );
}
