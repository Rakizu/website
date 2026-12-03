'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { getAdminNavItems, type CmsNavRole } from '@/lib/auth/staff-utils';

export function AdminHeaderNav({
  role,
  hasSpmbAccess = false,
}: {
  role: CmsNavRole;
  hasSpmbAccess?: boolean;
}) {
  const pathname = usePathname();
  const navItems = getAdminNavItems(role, hasSpmbAccess);

  return (
    <nav
      aria-label="Navigasi CMS Admin"
      className="w-full lg:w-auto flex items-center gap-1 md:gap-1.5 overflow-x-auto pb-1 lg:pb-0 pt-2 lg:pt-0 border-t border-slate-100 lg:border-t-0"
    >
      {navItems.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const navClass = `shrink-0 min-h-[44px] inline-flex items-center px-3.5 md:px-4 rounded-full text-xs font-bold tracking-wide transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2 ${
          isActive
            ? 'bg-slate-900 text-white shadow-sm'
            : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
        }`;

        // Use top-level navigation for Portal SPMB so cross-subdomain redirects avoid RSC CORS fetches.
        if (item.href === '/spmb/panitia') {
          return (
            <a key={item.href} href={item.href} className={navClass}>
              {item.label}
            </a>
          );
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            aria-current={isActive ? 'page' : undefined}
            className={navClass}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
