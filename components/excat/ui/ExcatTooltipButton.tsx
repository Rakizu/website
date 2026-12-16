// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { EXCAT_BTN_DANGER, EXCAT_BTN_PRIMARY, EXCAT_BTN_SECONDARY, EXCAT_FOCUS_RING, EXCAT_PRESS } from './button-styles';

interface ExcatTooltipButtonProps {
  readonly label: string;
  readonly ariaLabel?: string;
  readonly description?: string;
  readonly shortcut?: string;
  readonly active?: boolean;
  readonly toggle?: boolean;
  readonly disabled?: boolean;
  readonly danger?: boolean;
  readonly compact?: boolean;
  readonly touchSize?: boolean;
  readonly placement?: 'top' | 'bottom';
  readonly variant?: 'default' | 'primary';
  readonly onClick: () => void;
  readonly children: React.ReactNode;
  readonly textLabel?: string;
}

export function ExcatTooltipButton({
  label, ariaLabel, description, shortcut, active = false, toggle = false, disabled = false, danger = false,
  compact = false, touchSize = false, placement = 'top', variant = 'default', onClick, children, textLabel,
}: ExcatTooltipButtonProps) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const timerRef = useRef<number | null>(null);
  const lastTouchRef = useRef(false);
  const [coords, setCoords] = useState<{ readonly left: number; readonly top: number } | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) { window.clearTimeout(timerRef.current); timerRef.current = null; }
  };

  useEffect(() => () => clearTimer(), []);

  const hoverCapable = () => typeof window === 'undefined' || Boolean(window.matchMedia?.('(hover: hover)').matches);

  const showNow = () => {
    if (disabled || !btnRef.current || lastTouchRef.current || !hoverCapable()) return;
    const r = btnRef.current.getBoundingClientRect();
    const pad = 112;
    const left = Math.max(pad, Math.min(window.innerWidth - pad, r.left + r.width / 2));
    const top = placement === 'bottom' ? Math.min(window.innerHeight - 16, r.bottom + 8) : Math.max(16, r.top - 8);
    setCoords({ left, top });
  };

  const openHover = () => {
    if (!hoverCapable()) return;
    lastTouchRef.current = false;
    clearTimer();
    timerRef.current = window.setTimeout(showNow, 200);
  };

  const hide = () => { clearTimer(); setCoords(null); };

  const tone = variant === 'primary'
    ? EXCAT_BTN_PRIMARY
    : active
      ? `bg-[#00D4DA]/20 text-[#00D4DA] border border-[#00D4DA]/45 hover:bg-[#00D4DA]/28 ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`
      : danger ? EXCAT_BTN_DANGER : EXCAT_BTN_SECONDARY;
  const sizeCls = touchSize ? 'h-9 min-w-[38px] px-2.5' : compact ? 'h-7 px-1.5' : 'h-7 px-2';

  return (
    <div className="relative inline-flex" onMouseEnter={openHover} onMouseLeave={hide}>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        onPointerDown={(e) => { lastTouchRef.current = e.pointerType !== 'mouse'; if (lastTouchRef.current) hide(); }}
        onClick={onClick}
        onFocus={showNow}
        onBlur={hide}
        onKeyDown={(e) => { if (e.key === 'Escape') hide(); }}
        aria-label={ariaLabel ?? (shortcut ? `${label} (${shortcut})` : label)}
        aria-pressed={toggle ? Boolean(active) : active || undefined}
        className={`${sizeCls} rounded text-[11px] font-medium inline-flex items-center justify-center gap-1 ${tone}`}
      >
        {children}
        {textLabel && <span className="hidden xl:inline">{textLabel}</span>}
      </button>

      {coords && !disabled && (
        <div
          role="tooltip"
          style={{ left: coords.left, top: coords.top, transform: placement === 'bottom' ? 'translate(-50%, 0)' : 'translate(-50%, -100%)' }}
          className="pointer-events-none fixed z-[260] w-max max-w-[224px] px-2.5 py-1.5 rounded-md bg-[#0B0B0E] border border-white/15 text-[#F4F4F5] shadow-xl text-left"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
            <span>{label}</span>
            {shortcut && <kbd className="px-1.5 py-0.5 rounded bg-[#27272F] text-[#00D4DA] font-mono text-[10px]">{shortcut}</kbd>}
          </div>
          {description && <p className="mt-0.5 text-[10px] leading-snug text-[#A1A1AA]">{description}</p>}
        </div>
      )}
    </div>
  );
}
