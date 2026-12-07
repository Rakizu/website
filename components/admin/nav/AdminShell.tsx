'use client';

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import {
  getGroupedAdminNav,
  resolveAdminPageMeta,
  type CmsNavRole,
} from '@/lib/auth/staff-utils';
import { AdminSidebar } from './AdminSidebar';
import { AdminMobileDrawer } from './AdminMobileDrawer';
import { AdminTopBar } from './AdminTopBar';

const SIDEBAR_STORAGE_KEY = 'tj_admin_sidebar_collapsed';
const SIDEBAR_CHANGE_EVENT = 'tj-admin-sidebar-change';
const OPEN_NAV_EVENT = 'tj-admin-open-nav';

export function openAdminNavDrawer(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(OPEN_NAV_EVENT));
  }
}

function subscribeSidebarPref(callback: () => void): () => void {
  window.addEventListener('storage', callback);
  window.addEventListener(SIDEBAR_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(SIDEBAR_CHANGE_EVENT, callback);
  };
}

function readSidebarPref(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

interface AdminShellProps {
  role: CmsNavRole;
  fullName: string;
  hasSpmbAccess: boolean;
  children: React.ReactNode;
}

export function AdminShell({
  role,
  fullName,
  hasSpmbAccess,
  children,
}: AdminShellProps) {
  const pathname = usePathname() || '/admin';
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [fallbackCollapsed, setFallbackCollapsed] = useState(false);

  const savedCollapsed = useSyncExternalStore(
    subscribeSidebarPref,
    readSidebarPref,
    () => false
  );

  useEffect(() => {
    const onOpenNav = () => setMobileOpen(true);
    window.addEventListener(OPEN_NAV_EVENT, onOpenNav);
    return () => window.removeEventListener(OPEN_NAV_EVENT, onOpenNav);
  }, []);

  const groups = useMemo(
    () => getGroupedAdminNav(role, hasSpmbAccess),
    [role, hasSpmbAccess]
  );
  const pageMeta = useMemo(() => resolveAdminPageMeta(pathname), [pathname]);

  // Article editor has its own fullscreen chrome & Zen focus mode.
  if (pathname.startsWith('/admin/artikel/editor/')) {
    return <main className="flex-1 flex flex-col relative w-full">{children}</main>;
  }

  const isStudioRoute =
    pathname === '/admin/studio-foto' ||
    pathname.startsWith('/admin/studio-foto/') ||
    pathname === '/admin/studio-video' ||
    pathname.startsWith('/admin/studio-video/');
  if (isStudioRoute) {
    return (
      <div className="w-full h-[100dvh] flex flex-col bg-[#F8F7F4] text-[#141D33] overflow-hidden">
        <div id="admin-global-header" className="contents">
          <AdminMobileDrawer
            open={mobileOpen}
            allowDesktop
            groups={groups}
            pathname={pathname}
            role={role}
            fullName={fullName}
            onClose={() => setMobileOpen(false)}
            returnFocusRef={menuButtonRef}
          />
        </div>
        <main className="flex-1 min-h-0 flex flex-col relative w-full overflow-hidden">
          {children}
        </main>
      </div>
    );
  }

  const effectiveCollapsed = fallbackCollapsed || savedCollapsed;

  const handleToggleCollapse = () => {
    const next = !effectiveCollapsed;
    setFallbackCollapsed(false);
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      window.dispatchEvent(new Event(SIDEBAR_CHANGE_EVENT));
    } catch {
      setFallbackCollapsed(next);
    }
  };

  return (
    <div className="w-full min-h-[100dvh] flex bg-[#F8F7F4] text-[#141D33]">
      <div id="admin-global-header" className="contents">
        <AdminSidebar
          groups={groups}
          pathname={pathname}
          role={role}
          fullName={fullName}
          collapsed={effectiveCollapsed}
          onToggleCollapse={handleToggleCollapse}
        />

        <AdminMobileDrawer
          open={mobileOpen}
          groups={groups}
          pathname={pathname}
          role={role}
          fullName={fullName}
          onClose={() => setMobileOpen(false)}
          returnFocusRef={menuButtonRef}
        />
      </div>

      <div className="flex-1 min-w-0 flex flex-col">
        <AdminTopBar
          groupLabel={pageMeta.groupLabel}
          pageTitle={pageMeta.title}
          mobileOpen={mobileOpen}
          menuButtonRef={menuButtonRef}
          onOpenMobile={() => setMobileOpen(true)}
        />

        <main className="flex-1 flex flex-col relative w-full z-10 selection:bg-blue-100 selection:text-slate-900">
          {children}
        </main>
      </div>
    </div>
  );
}
