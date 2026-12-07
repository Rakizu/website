'use client';

import React from 'react';
import { LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import type { AdminNavGroup, CmsNavRole } from '@/lib/auth/staff-utils';
import { AdminNavItemLink } from './AdminNavItemLink';

interface AdminSidebarProps {
  groups: AdminNavGroup[];
  pathname: string;
  role: CmsNavRole;
  fullName: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function AdminSidebar({
  groups,
  pathname,
  role,
  fullName,
  collapsed,
  onToggleCollapse,
}: AdminSidebarProps) {
  const roleLabel = role === 'writer' ? 'Writer · Penulis' : 'Publisher · Admin';

  return (
    <aside
      aria-label="Navigasi Utama Admin"
      className={`hidden lg:flex lg:flex-col sticky top-0 h-[100dvh] shrink-0 bg-[#FDFCFA] border-r border-[#0B1E4D]/12 transition-[width] duration-200 motion-reduce:transition-none ${
        collapsed ? 'w-[72px]' : 'w-[252px]'
      }`}
    >
      <div className={`h-14 border-b border-[#0B1E4D]/12 flex items-center shrink-0 ${collapsed ? 'justify-center px-2' : 'justify-between px-3.5'}`}>
        {!collapsed && (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0B1E4D] text-white flex items-center justify-center font-heading font-bold text-xs tracking-wider shrink-0">
              TJ
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#0B1E4D] leading-tight truncate">Studio CMS</div>
              <div className="text-[11px] font-medium text-[#4D5B7C] leading-tight truncate">Portal Resmi</div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Lebarkan bilah navigasi' : 'Ciutkan bilah navigasi'}
          title={collapsed ? 'Lebarkan menu' : 'Ciutkan menu'}
          className="w-9 h-9 rounded-lg border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2"
        >
          {collapsed ? (
            <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      <nav aria-label="Kelompok Menu Admin" className="flex-1 overflow-y-auto py-3 px-2.5 space-y-4">
        {groups.map((group, idx) => (
          <div key={group.id}>
            {!collapsed ? (
              <div className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#4D5B7C]">
                {group.label}
              </div>
            ) : idx > 0 ? (
              <hr className="border-[#0B1E4D]/12 mb-2 mx-1" />
            ) : null}

            <ul className="space-y-1">
              {group.items.map((item) => {
                const isActive =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <AdminNavItemLink
                      item={item}
                      isActive={isActive}
                      collapsed={collapsed}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[#0B1E4D]/12 bg-[#F8F7F4]/70 shrink-0 space-y-2.5">
        {!collapsed && (
          <div className="px-1 min-w-0">
            <div className="text-xs font-bold text-[#141D33] truncate">
              {fullName || 'Staf Sekolah'}
            </div>
            <div className="text-[11px] font-semibold text-[#4D5B7C] truncate">
              {roleLabel}
            </div>
          </div>
        )}

        <form action="/api/auth/logout" method="POST" className="m-0">
          <button
            type="submit"
            title={collapsed ? 'Keluar dari Studio' : undefined}
            aria-label={collapsed ? 'Keluar dari Studio' : undefined}
            className={`w-full min-h-10 rounded-lg border border-[#0B1E4D]/18 bg-[#FDFCFA] hover:bg-red-700 hover:text-white hover:border-red-700 text-xs font-bold text-[#141D33] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2 ${
              collapsed ? 'px-2' : 'px-3'
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Keluar</span>}
          </button>
        </form>
      </div>
    </aside>
  );
}
