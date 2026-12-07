'use client';

import React from 'react';
import { ExternalLink, Menu } from 'lucide-react';

interface AdminTopBarProps {
  groupLabel: string;
  pageTitle: string;
  mobileOpen: boolean;
  menuButtonRef: React.RefObject<HTMLButtonElement | null>;
  onOpenMobile: () => void;
}

export function AdminTopBar({
  groupLabel,
  pageTitle,
  mobileOpen,
  menuButtonRef,
  onOpenMobile,
}: AdminTopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 bg-[#FDFCFA] border-b border-[#0B1E4D]/12 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          ref={menuButtonRef}
          type="button"
          onClick={onOpenMobile}
          aria-expanded={mobileOpen}
          aria-controls="admin-mobile-drawer"
          aria-label="Buka menu navigasi admin"
          className="lg:hidden min-h-11 px-3 rounded-lg border border-[#0B1E4D]/18 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-xs font-bold text-[#0B1E4D] inline-flex items-center gap-2 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2"
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
          <span>Menu</span>
        </button>

        <div className="min-w-0 flex items-center gap-2 text-sm">
          <span className="hidden sm:inline text-xs font-semibold text-[#4D5B7C] shrink-0">
            {groupLabel}
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-[#A8B4CC]">
            /
          </span>
          <span className="font-bold text-[#0B1E4D] truncate">{pageTitle}</span>
        </div>
      </div>

      <a
        href="/"
        target="_blank"
        rel="noreferrer"
        className="min-h-10 px-3 rounded-lg border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-xs font-semibold text-[#141D33] inline-flex items-center gap-1.5 shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2"
      >
        <span>Lihat Website</span>
        <ExternalLink className="w-3.5 h-3.5 text-[#4D5B7C]" aria-hidden="true" />
      </a>
    </header>
  );
}
