// SPDX-License-Identifier: MIT
'use client';

import React, { useRef } from 'react';
import { X } from 'lucide-react';
import { EXCAT_FOCUS_RING } from '../ui/button-styles';

interface ExcatTabletSheetProps {
  readonly open: boolean;
  readonly isPortrait: boolean;
  readonly side: 'left' | 'right';
  readonly title: string;
  readonly onClose: () => void;
  readonly children: React.ReactNode;
}

/** Non-blocking CapCut Tablet Bottom Sheet (Portrait) / Slide-Over Drawer (Landscape) keeping Player visible. */
export function ExcatTabletSheet({ open, isPortrait, side, title, onClose, children }: ExcatTabletSheetProps) {
  const dragStartY = useRef<number | null>(null);
  if (!open) return null;

  if (isPortrait) {
    return (
      <section aria-label={title} className="h-[42dvh] min-h-[250px] max-h-[54dvh] bg-[#161619] border-t border-[#00D4DA]/40 shadow-2xl flex flex-col shrink-0 z-30">
        <div
          onPointerDown={(e) => { dragStartY.current = e.clientY; try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* synthetic pointer */ } }}
          onPointerUp={(e) => { if (dragStartY.current !== null && e.clientY - dragStartY.current > 48) onClose(); dragStartY.current = null; }}
          onPointerCancel={() => { dragStartY.current = null; }}
          className="h-10 px-3 border-b border-white/10 flex items-center justify-between touch-none shrink-0"
        >
          <span className="text-xs font-bold text-[#00D4DA] truncate">{title}</span>
          <span className="w-10 h-1 rounded-full bg-white/25" aria-hidden="true" />
          <button type="button" onClick={onClose} aria-label="Close sheet" className={`w-9 h-9 rounded-lg bg-[#202026] text-white inline-flex items-center justify-center ${EXCAT_FOCUS_RING}`}>
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-hidden flex flex-col">{children}</div>
      </section>
    );
  }

  return (
    <aside aria-label={title} className={`w-[348px] max-w-[44vw] flex flex-col min-h-0 shrink-0 bg-[#161619] z-30 shadow-2xl ${side === 'left' ? 'border-r border-[#00D4DA]/35' : 'border-l border-[#00D4DA]/35'}`}>
      <div className="h-10 px-3 border-b border-white/10 flex items-center justify-between shrink-0">
        <span className="text-xs font-bold text-[#00D4DA] truncate">{title}</span>
        <button type="button" onClick={onClose} aria-label="Close drawer" className={`w-9 h-9 rounded-lg bg-[#202026] text-white inline-flex items-center justify-center ${EXCAT_FOCUS_RING}`}>
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">{children}</div>
    </aside>
  );
}
