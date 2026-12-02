'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ADMIN_CMS_ITEMS = [
  { href: '/admin/artikel', label: 'Artikel' },
  { href: '/admin/ekskul', label: 'Ekskul' },
  { href: '/admin/prestasi', label: 'Prestasi' },
  { href: '/admin/guru', label: 'Pendidik' },
  { href: '/admin/fasilitas', label: 'Fasilitas' },
  { href: '/admin/identitas', label: 'Identitas' },
  { href: '/admin/konten', label: 'Konten' },
] as const;

export function AdminHeaderNav({ hasSpmbAccess = false }: { hasSpmbAccess?: boolean }) {
  const pathname = usePathname();
  const navItems = hasSpmbAccess
    ? [...ADMIN_CMS_ITEMS, { href: '/spmb/panitia', label: 'Portal SPMB' }]
    : ADMIN_CMS_ITEMS;

  return (
    <nav
      aria-label="Navigasi CMS Admin"
      className="w-full lg:w-auto flex items-center gap-1 md:gap-1.5 overflow-x-auto pb-1 lg:pb-0 pt-2 lg:pt-0 border-t border-slate-100 lg:border-t-0"
    >
      {navItems.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={`shrink-0 min-h-[44px] inline-flex items-center px-3.5 md:px-4 rounded-full text-xs font-bold tracking-wide transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2 ${
              isActive
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
