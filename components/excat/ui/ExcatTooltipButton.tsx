// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';

interface ExcatTooltipButtonProps {
  readonly label: string;
  readonly description?: string;
  readonly shortcut?: string;
  readonly active?: boolean;
  readonly disabled?: boolean;
  readonly danger?: boolean;
  readonly compact?: boolean;
  readonly onClick: () => void;
  readonly children: React.ReactNode;
  readonly textLabel?: string;
}

export function ExcatTooltipButton({
  label,
  description,
  shortcut,
  active = false,
  disabled = false,
  danger = false,
  compact = false,
  onClick,
  children,
  textLabel,
}: ExcatTooltipButtonProps) {
  const [hover, setHover] = useState(false);

  const tone = active
    ? 'bg-[#00D4DA]/20 text-[#00D4DA] border-[#00D4DA]/45'
    : danger
      ? 'bg-[#202026] text-red-400 border-white/10 hover:bg-red-500/15'
      : 'bg-[#202026] text-[#E4E4E7] border-white/10 hover:bg-[#2B2B33] hover:text-white';

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        aria-label={shortcut ? `${label} (${shortcut})` : label}
        aria-pressed={active || undefined}
        className={`${compact ? 'h-7 px-1.5' : 'h-7 px-2'} rounded border text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#00D4DA] ${tone}`}
      >
        {children}
        {textLabel && <span className="hidden xl:inline">{textLabel}</span>}
      </button>

      {hover && !disabled && (
        <div
          role="tooltip"
          className="pointer-events-none fixed sm:absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-[260] w-max max-w-[220px] px-2.5 py-1.5 rounded-md bg-[#0B0B0E] border border-white/15 text-[#F4F4F5] shadow-xl text-left"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
            <span>{label}</span>
            {shortcut && (
              <kbd className="px-1.5 py-0.5 rounded bg-[#27272F] text-[#00D4DA] font-mono text-[10px]">
                {shortcut}
              </kbd>
            )}
          </div>
          {description && <p className="mt-0.5 text-[10px] leading-snug text-[#A1A1AA]">{description}</p>}
        </div>
      )}
    </div>
  );
}
