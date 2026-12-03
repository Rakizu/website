'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, MessageCircle, X } from 'lucide-react';
import type { WaPelayananItem } from '@/lib/spmb/constants';
import { normalizeSpmbSubpath } from '@/lib/site-urls';

interface SpmbPortalContextValue {
  onSpmbHost: boolean;
  schoolHomeUrl: string;
  spmbHref: (subpath: string) => string;
}

const SpmbPortalContext = createContext<SpmbPortalContextValue>({
  onSpmbHost: false,
  schoolHomeUrl: '/',
  spmbHref: (subpath: string) => {
    const clean = normalizeSpmbSubpath(subpath);
    return clean === '/' ? '/spmb' : `/spmb${clean}`;
  },
});

export function useSpmbPortalUrls(): SpmbPortalContextValue {
  return useContext(SpmbPortalContext);
}

interface SpmbPortalShellProps {
  schoolName: string;
  academicYearCode: string;
  npsn: string;
  address: string;
  waPelayanan: WaPelayananItem[];
  onSpmbHost: boolean;
  schoolHomeUrl: string;
  children: React.ReactNode;
}

export function SpmbPortalShell({
  schoolName,
  academicYearCode,
  npsn,
  address,
  waPelayanan,
  onSpmbHost,
  schoolHomeUrl,
  children,
}: SpmbPortalShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const portalContext = useMemo<SpmbPortalContextValue>(() => {
    const spmbHref = (subpath: string) => {
      const normalized = normalizeSpmbSubpath(subpath);
      if (onSpmbHost) return normalized;
      const queryIdx = normalized.indexOf('?');
      const pathPart = queryIdx >= 0 ? normalized.slice(0, queryIdx) || '/' : normalized;
      const queryPart = queryIdx >= 0 ? normalized.slice(queryIdx) : '';
      return `${pathPart === '/' ? '/spmb' : `/spmb${pathPart}`}${queryPart}`;
    };

    return { onSpmbHost, schoolHomeUrl, spmbHref };
  }, [onSpmbHost, schoolHomeUrl]);

  const portalLinks = useMemo(
    () => [
      { id: 'daftar', href: portalContext.spmbHref('/'), label: 'Formulir Daftar', external: false },
      {
        id: 'cek-status',
        href: portalContext.spmbHref('/cek-status'),
        label: 'Cek Status & Berkas',
        external: false,
      },
      {
        id: 'home',
        href: schoolHomeUrl,
        label: 'Beranda Sekolah',
        external: /^https?:\/\//i.test(schoolHomeUrl),
      },
    ],
    [portalContext, schoolHomeUrl]
  );

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const isNavActive = (id: string) => {
    if (!pathname || id === 'home') return false;
    if (id === 'daftar') {
      return pathname === '/' || pathname === '/spmb';
    }
    if (id === 'cek-status') {
      return (
        pathname === '/cek-status' ||
        pathname.startsWith('/cek-status/') ||
        pathname === '/spmb/cek-status' ||
        pathname.startsWith('/spmb/cek-status/')
      );
    }
    return false;
  };

  return (
    <SpmbPortalContext.Provider value={portalContext}>
      <div className="min-h-[100dvh] flex flex-col bg-[#F8F7F4] text-[#141D33] font-body">
        <header className="sticky top-0 z-40 min-h-[64px] bg-[#FDFCFA] border-b border-[#0B1E4D]/15">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <Link
              href={portalContext.spmbHref('/')}
              className="flex items-center gap-3 min-h-12 py-1 pr-2 rounded-lg focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2"
            >
              <Image
                src="/uploads/school-logo.png"
                alt={`Logo ${schoolName}`}
                width={38}
                height={38}
                priority
                className="w-9 h-9 object-contain shrink-0"
              />
              <div className="leading-tight">
                <div className="font-heading font-bold text-sm sm:text-base text-[#0B1E4D]">
                  SPMB {schoolName}
                </div>
                <div className="text-xs font-medium text-[#4D5B7C]">
                  Tahun Ajaran {academicYearCode}
                </div>
              </div>
            </Link>

            <nav aria-label="Navigasi Portal SPMB" className="hidden lg:flex items-center gap-1.5">
              {portalLinks.map((item) => {
                const active = isNavActive(item.id);
                const linkClass = `min-h-12 px-4 rounded-xl text-sm font-heading font-semibold inline-flex items-center transition-colors focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2 ${
                  active
                    ? 'bg-[#0B1E4D] text-white'
                    : 'text-[#0B1E4D] hover:bg-[#E6EAF2]'
                }`;
                return item.external ? (
                  <a key={item.id} href={item.href} className={linkClass}>
                    {item.label}
                  </a>
                ) : (
                  <Link
                    key={item.id}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={linkClass}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls="spmb-mobile-nav"
              aria-label={mobileOpen ? 'Tutup menu portal' : 'Buka menu portal'}
              className="lg:hidden min-h-12 min-w-12 px-3.5 rounded-xl border border-[#7B89A6] bg-[#FDFCFA] text-[#0B1E4D] font-heading font-semibold text-sm inline-flex items-center gap-2 hover:bg-[#E6EAF2] focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2"
            >
              {mobileOpen ? (
                <X className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{mobileOpen ? 'Tutup' : 'Menu'}</span>
            </button>
          </div>

          {mobileOpen ? (
            <nav
              id="spmb-mobile-nav"
              aria-label="Menu seluler Portal SPMB"
              className="lg:hidden border-t border-[#0B1E4D]/12 bg-[#FDFCFA] px-4 py-3 flex flex-col gap-2"
            >
              {portalLinks.map((item) => {
                const active = isNavActive(item.id);
                const mobileClass = `min-h-12 px-4 rounded-xl text-sm font-heading font-semibold flex items-center justify-between focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2 ${
                  active ? 'bg-[#0B1E4D] text-white' : 'text-[#0B1E4D] bg-[#F8F7F4]'
                }`;
                return item.external ? (
                  <a
                    key={item.id}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={mobileClass}
                  >
                    <span>{item.label}</span>
                  </a>
                ) : (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={mobileClass}
                  >
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          ) : null}
        </header>

        <main className="flex-1 w-full">{children}</main>

      <footer className="border-t border-[#0B1E4D]/12 bg-[#FDFCFA] text-[#141D33] mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-md">
            <div className="font-heading font-bold text-base text-[#0B1E4D]">{schoolName}</div>
            <p className="text-sm text-[#4D5B7C] leading-relaxed">
              {address} (NPSN {npsn})
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
              Kontak Pelayanan Resmi SPMB
            </div>
            <div className="flex flex-wrap gap-3">
              {waPelayanan.map((wa) => (
                <a
                  key={wa.nomor}
                  href={`https://wa.me/${wa.wa_intl}?text=${encodeURIComponent(`Assalamu'alaikum ${wa.nama}, saya ingin bertanya terkait SPMB ${schoolName} ${academicYearCode}.`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-12 px-4 py-2 rounded-xl border border-[#7B89A6] bg-[#F8F7F4] text-sm font-semibold text-[#0B1E4D] hover:bg-[#E6EAF2] inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2"
                >
                  <MessageCircle className="w-4 h-4 text-[#065F46] shrink-0" aria-hidden="true" />
                  <span>
                    {wa.nama} ({wa.nomor})
                  </span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </footer>
      </div>
    </SpmbPortalContext.Provider>
  );
}
