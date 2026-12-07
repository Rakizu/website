import React from 'react';

interface StudioFluidSliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  formatValue?: (val: number) => string;
  trackGradient?: string;
  onChange: (value: number) => void;
}

export function StudioFluidSlider({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  defaultValue = 0,
  formatValue,
  trackGradient,
  onChange,
}: StudioFluidSliderProps) {
  const span = Math.max(1e-5, max - min);
  const pct = Math.max(0, Math.min(100, ((value - min) / span) * 100));
  const isBipolar = min < 0 && max > 0;
  const zeroPct = isBipolar ? Math.max(0, Math.min(100, ((0 - min) / span) * 100)) : 0;
  const fillLeft = isBipolar ? Math.min(zeroPct, pct) : 0;
  const fillWidth = isBipolar ? Math.abs(pct - zeroPct) : pct;
  const isModified = Math.abs(value - defaultValue) > 1e-6;
  const display = formatValue ? formatValue(value) : value > 0 && isBipolar ? `+${value}` : `${value}`;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-[#141D33] leading-none">
          {label}
        </label>
        <button
          type="button"
          onClick={() => {
            if (isModified) onChange(defaultValue);
          }}
          title={isModified ? 'Klik untuk kembalikan ke nilai awal' : undefined}
          className={`font-mono text-xs tabular-nums px-2 py-0.5 rounded-md transition-colors ${
            isModified
              ? 'bg-[#E6EAF2] text-[#0B1E4D] font-bold hover:bg-[#D5DDF0] cursor-pointer'
              : 'bg-[#F8F7F4] text-[#4D5B7C] font-medium cursor-default'
          }`}
        >
          {display}
        </button>
      </div>

      <div
        className="relative h-8 flex items-center select-none group"
        onDoubleClick={() => onChange(defaultValue)}
      >
        <div
          className="relative w-full h-2 rounded-full bg-[#DCE3F0] overflow-hidden"
          style={trackGradient ? { background: trackGradient } : undefined}
        >
          {!trackGradient && (
            <div
              className="absolute top-0 bottom-0 rounded-full bg-[#1B45B4]"
              style={{ left: `${fillLeft}%`, width: `${fillWidth}%` }}
            />
          )}
          {isBipolar && (
            <span
              aria-hidden="true"
              className="absolute top-0 bottom-0 w-0.5 bg-[#0B1E4D]/35 -translate-x-1/2"
              style={{ left: `${zeroPct}%` }}
            />
          )}
        </div>

        <span
          aria-hidden="true"
          className="pointer-events-none absolute w-4 h-4 -translate-x-1/2 rounded-full bg-[#FDFCFA] border-2 border-[#0B1E4D] shadow-sm transition-transform duration-100 group-hover:scale-110 group-focus-within:scale-110 group-focus-within:ring-2 group-focus-within:ring-[#1B45B4]/40"
          style={{ left: `${pct}%` }}
        />

        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </div>
    </div>
  );
}
