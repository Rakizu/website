'use client';

import React, { useEffect, useRef } from 'react';
import { ExternalLink, LogOut, X } from 'lucide-react';
import type { AdminNavGroup, CmsNavRole } from '@/lib/auth/staff-utils';
import { AdminNavItemLink } from './AdminNavItemLink';

interface AdminMobileDrawerProps {
  open: boolean;
  allowDesktop?: boolean;
  groups: AdminNavGroup[];
  pathname: string;
  role: CmsNavRole;
  fullName: string;
  onClose: () => void;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
}

export function AdminMobileDrawer({
  open,
  allowDesktop = false,
  groups,
  pathname,
  role,
  fullName,
  onClose,
  returnFocusRef,
}: AdminMobileDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      closeBtnRef.current?.focus();
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      returnFocusRef.current?.focus();
    }
  }, [open, onClose, returnFocusRef]);

  if (!open) return null;
  const roleLabel = role === 'writer' ? 'Writer · Penulis' : 'Publisher · Admin';

  return (
    <div className={`fixed inset-0 z-[160] ${allowDesktop ? 'flex' : 'lg:hidden flex'}`}>
      <button
        type="button"
        aria-label="Tutup panel navigasi"
        onClick={onClose}
        className="fixed inset-0 bg-[#040A1A]/55 cursor-pointer"
      />

      <div
        id="admin-mobile-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Menu Navigasi Studio CMS"
        className="relative z-10 w-[290px] max-w-[85vw] h-full bg-[#FDFCFA] border-r border-[#0B1E4D]/15 shadow-2xl flex flex-col"
      >
        <div className="h-14 px-4 border-b border-[#0B1E4D]/12 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0B1E4D] text-white flex items-center justify-center font-heading font-bold text-xs tracking-wider">
              TJ
            </div>
            <span className="text-sm font-bold text-[#0B1E4D]">Studio CMS</span>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup menu"
            className="w-10 h-10 rounded-lg border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Kelompok Menu Mobile" className="flex-1 overflow-y-auto py-3 px-3 space-y-4">
          {groups.map((group) => (
            <div key={group.id}>
              <div className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#4D5B7C]">
                {group.label}
              </div>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const isActive =
                    pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={item.href}>
                      <AdminNavItemLink
                        item={item}
                        isActive={isActive}
                        collapsed={false}
                        onNavigate={onClose}
                      />
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="p-3.5 border-t border-[#0B1E4D]/12 bg-[#F8F7F4]/70 shrink-0 space-y-2.5">
          <div>
            <div className="text-xs font-bold text-[#141D33] truncate">
              {fullName || 'Staf Sekolah'}
            </div>
            <div className="text-[11px] font-semibold text-[#4D5B7C] truncate">
              {roleLabel}
            </div>
          </div>

          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="w-full min-h-10 px-3 rounded-lg border border-[#0B1E4D]/15 bg-[#FDFCFA] hover:bg-[#E6EAF2] text-xs font-bold text-[#141D33] inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#4D5B7C]" aria-hidden="true" />
            <span>Lihat Website</span>
          </a>

          <form action="/api/auth/logout" method="POST" className="m-0">
            <button
              type="submit"
              className="w-full min-h-11 px-3 rounded-lg border border-[#0B1E4D]/18 bg-[#FDFCFA] hover:bg-red-700 hover:text-white hover:border-red-700 text-xs font-bold text-[#141D33] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
