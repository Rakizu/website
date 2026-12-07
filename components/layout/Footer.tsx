'use client';

import React, { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { usePathname } from 'next/navigation';
import { dispatchWarmSection } from '@/lib/hooks/useSectionImageWarmup';
import type { FooterConfigCms } from '@/lib/validators/konten';

gsap.registerPlugin(ScrollTrigger);

const BASE_NAV_LINKS = [
  { label: 'Visi', href: '#visi' },
  { label: 'Fasilitas', href: '#fasilitas' },
  { label: 'Guru', href: '#guru' },
  { label: 'Kurikulum', href: '#kurikulum' },
  { label: 'Akademik', href: '#ekskul-akademik' },
  { label: 'Ekskul', href: '#ekskul-non-akademik' },
  { label: 'Prestasi', href: '#hall-of-fame' },
  { label: 'Artikel', href: '#artikel' },
];

export interface FooterProps {
  schoolName?: string;
  tagline?: string;
  npsn?: string;
  address?: string;
  contactEmail?: string;
  footerConfig?: FooterConfigCms;
  hiddenAnchors?: string[];
}

export const Footer = ({
  schoolName = '',
  tagline = '',
  npsn = '',
  address = '',
  contactEmail = '',
  footerConfig,
  hiddenAnchors = [],
}: FooterProps) => {
  const container = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const isDisabledRoute = pathname?.startsWith('/admin') || pathname?.startsWith('/spmb');
  const isCompact = pathname?.startsWith('/artikel');

  const hiddenSet = new Set(hiddenAnchors);
  const navLinks = BASE_NAV_LINKS.filter((link) => !hiddenSet.has(link.href));

  const bigHeadline = footerConfig?.bigHeadline?.trim() || 'Mari Melangkah';
  const taglineSuffix = footerConfig?.taglineSuffix?.trim() || '';
  const whatsappClean = (footerConfig?.whatsapp || '').replace(/\D/g, '');
  const socialLinks = [
    { label: 'Instagram', href: footerConfig?.instagramUrl?.trim() || '' },
    { label: 'YouTube', href: footerConfig?.youtubeUrl?.trim() || '' },
    { label: 'Facebook', href: footerConfig?.facebookUrl?.trim() || '' },
    { label: 'TikTok', href: footerConfig?.tiktokUrl?.trim() || '' },
  ].filter((item) => Boolean(item.href));

  const copyrightLine =
    footerConfig?.copyrightText?.trim() ||
    `\u00A9 ${new Date().getFullYear()} ${schoolName}. Seluruh hak cipta dilindungi.`;

  useGSAP(
    () => {
      if (!container.current || isCompact || isDisabledRoute) return;

      const text = container.current.querySelector('.footer-text');
      if (!text) return;

      gsap.fromTo(
        text,
        { opacity: 0, rotationX: -90, transformPerspective: 1000, transformOrigin: 'bottom center' },
        {
          opacity: 1,
          rotationX: 0,
          duration: 1.8,
          ease: 'back.out(1.4)',
          scrollTrigger: {
            trigger: container.current,
            start: 'top 75%',
            once: true,
          },
        }
      );
    },
    { scope: container }
  );

  if (isDisabledRoute) {
    return null;
  }

  return (
    <footer
      ref={container}
      data-theme="dark"
      className={`bg-dark-ink-2 text-card-bg ${isCompact ? 'pt-16 md:pt-24' : 'pt-32 md:pt-48'} pb-12 border-t border-white/10 overflow-hidden relative`}
    >
      <div
        aria-hidden="true"
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,rgba(199,154,69,0.09)_0%,transparent_70%)] pointer-events-none"
      />

      <div className="max-w-[1200px] mx-auto px-6 md:px-16 flex flex-col items-center text-center relative z-10">
        {!isCompact && (
          <div className="overflow-hidden mb-16 md:mb-24 perspective-[1000px]">
            <h2 className="footer-text origin-bottom text-[12vw] font-heading font-black uppercase tracking-tighter leading-[0.8] text-white">
              {bigHeadline}
            </h2>
          </div>
        )}

        <div
          className={`flex flex-col md:flex-row justify-between w-full ${isCompact ? 'mt-4' : 'mt-12 pt-16 border-t border-white/10'} gap-16 md:gap-12 text-left`}
        >
          <div className="max-w-sm">
            <div className="font-heading font-bold text-3xl mb-6 text-white tracking-tight">
              {schoolName}
            </div>
            <p className="text-mist leading-relaxed mb-8 text-lg font-body max-w-[35ch]">
              {tagline}
              {taglineSuffix ? ` ${taglineSuffix}` : ''}
            </p>
            <div className="inline-flex items-center gap-3 bg-white/5 border border-white/12 px-4 py-2 rounded-full">
              <span aria-hidden="true" className="w-2 h-2 rotate-45 bg-gold inline-block" />
              <span className="text-sm font-semibold uppercase tracking-[0.16em] text-card-bg/90">
                NPSN: {npsn}
              </span>
            </div>
          </div>

          <div className="flex flex-col md:flex-row gap-16 md:gap-28">
            <div className="flex flex-col gap-6">
              <h4 className="text-sm uppercase tracking-[0.16em] font-semibold text-mist/85">
                Navigasi
              </h4>
              <div className="grid grid-cols-2 gap-x-12 gap-y-3">
                {navLinks.map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    onMouseEnter={() => dispatchWarmSection(link.href)}
                    onFocus={() => dispatchWarmSection(link.href)}
                    onClick={(e) => {
                      e.preventDefault();
                      dispatchWarmSection(link.href);
                      window.dispatchEvent(
                        new CustomEvent('navigate-curtain', { detail: { href: link.href } })
                      );
                    }}
                    className="group relative min-h-[44px] flex items-center text-card-bg/85 hover:text-gold-soft transition-colors duration-300 font-body text-lg rounded-sm focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-4"
                  >
                    <span className="relative overflow-hidden">
                      {link.label}
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 left-0 w-full h-[1px] bg-gold-soft origin-right scale-x-0 group-hover:scale-x-100 group-hover:origin-left transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)]"
                      />
                    </span>
                  </a>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-6">
              <h4 className="text-sm uppercase tracking-[0.16em] font-semibold text-mist/85">
                Kontak &amp; Lokasi
              </h4>
              <div className="flex flex-col gap-4 text-mist max-w-[260px] font-body text-base">
                <p className="leading-relaxed">{address}</p>

                {contactEmail && (
                  <a
                    href={`mailto:${contactEmail}`}
                    className="min-h-[44px] hover:text-gold-soft transition-colors inline-flex items-center gap-3 group rounded-sm focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-4"
                  >
                    <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-gold/20 transition-colors duration-300 shrink-0">
                      <svg
                        aria-hidden="true"
                        className="w-4 h-4 text-mist group-hover:text-gold-soft transition-colors"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                        />
                      </svg>
                    </div>
                    <span className="text-sm font-medium break-all">{contactEmail}</span>
                  </a>
                )}

                {whatsappClean && (
                  <a
                    href={`https://wa.me/${whatsappClean}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] hover:text-gold-soft transition-colors inline-flex items-center gap-3 group rounded-sm focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-4"
                  >
                    <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-gold/20 transition-colors duration-300 shrink-0">
                      <svg
                        aria-hidden="true"
                        className="w-4 h-4 text-mist group-hover:text-gold-soft transition-colors"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                        />
                      </svg>
                    </div>
                    <span className="text-sm font-medium">WhatsApp Resmi</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="w-full flex flex-col md:flex-row items-center justify-between mt-20 pt-8 border-t border-white/10 text-sm text-mist/85 font-body gap-4">
          <p>{copyrightLine}</p>
          {socialLinks.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              {socialLinks.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] inline-flex items-center px-3 text-card-bg/85 hover:text-gold-soft transition-colors rounded-sm focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-4"
                >
                  {item.label}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
};
