'use client';

import Link from 'next/link';
import React from 'react';
import {
  BookOpen,
  Building2,
  Compass,
  ExternalLink,
  FileText,
  Film,
  GraduationCap,
  LayoutTemplate,
  Scissors,
  Shield,
  Trophy,
  UserCircle,
  Users,
} from 'lucide-react';
import type { AdminGroupedNavItem, AdminNavIconKey } from '@/lib/auth/staff-utils';

const ICON_MAP: Record<AdminNavIconKey, React.ComponentType<{ className?: string }>> = {
  artikel: FileText,
  'studio-foto': Scissors,
  'studio-video': Film,
  guru: GraduationCap,
  prestasi: Trophy,
  ekskul: Compass,
  fasilitas: Building2,
  identitas: Shield,
  konten: LayoutTemplate,
  tim: Users,
  spmb: ExternalLink,
  profil: UserCircle,
  panduan: BookOpen,
};

interface AdminNavItemLinkProps {
  item: AdminGroupedNavItem;
  isActive: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}

export function AdminNavItemLink({
  item,
  isActive,
  collapsed,
  onNavigate,
}: AdminNavItemLinkProps) {
  const Icon = ICON_MAP[item.icon];
  const baseClass = `relative min-h-11 rounded-lg flex items-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2 ${
    collapsed ? 'justify-center px-2' : 'gap-3 px-3'
  } ${
    isActive
      ? 'bg-[#E6EAF2] text-[#0B1E4D] font-bold'
      : 'text-[#141D33] hover:bg-[#F8F7F4] hover:text-[#0B1E4D] font-medium'
  }`;

  const content = (
    <>
      {isActive && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-2 bottom-2 w-1 rounded-r bg-[#C79A45]"
        />
      )}
      <Icon
        className={`w-[18px] h-[18px] shrink-0 ${
          isActive ? 'text-[#0B1E4D]' : 'text-[#4D5B7C]'
        }`}
        aria-hidden="true"
      />
      {!collapsed && <span className="text-sm leading-tight truncate">{item.label}</span>}
    </>
  );

  // Use native anchor for Portal SPMB so cross-subdomain redirects avoid RSC CORS fetches.
  if (item.href === '/spmb/panitia') {
    return (
      <a
        href={item.href}
        title={item.label}
        aria-label={collapsed ? item.label : undefined}
        className={baseClass}
      >
        {content}
      </a>
    );
  }

  return (
    <Link
      href={item.href}
      prefetch={false}
      onClick={onNavigate}
      title={collapsed ? `${item.label} - ${item.description}` : undefined}
      aria-label={collapsed ? item.label : undefined}
      aria-current={isActive ? 'page' : undefined}
      className={baseClass}
    >
      {content}
    </Link>
  );
}
