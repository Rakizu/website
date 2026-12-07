'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import { IslamicPattern } from '@/components/ui/IslamicPattern';
import { CurtainLink } from '@/components/ui/CurtainLink';
import { ArticleExplore } from '@/components/sections/ArticleExplore';
import { useSectionImageWarmup } from '@/lib/hooks/useSectionImageWarmup';

export interface ArticleSummary {
  id: string;
  judul: string;
  kategori: string;
  tanggal: string;
  excerpt: string;
  image: string;
}

interface ArticleReaderShellProps {
  articles: ArticleSummary[];
  children: React.ReactNode;
}

export const ArticleReaderShell: React.FC<ArticleReaderShellProps> = ({
  articles,
  children,
}) => {
  const params = useParams<{ id?: string }>();
  const activeId = typeof params?.id === 'string' ? params.id : '';

  const slotRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const prevNextRef = useRef<HTMLDivElement>(null);
  const isPrevNextWarm = useSectionImageWarmup(prevNextRef, {
    rootMargin: '1800px 0px',
    idleDelayMs: 1400,
  });

  const { prevArtikel, nextArtikel, remainingArticles } = useMemo(() => {
    if (articles.length === 0) {
      return { prevArtikel: null, nextArtikel: null, remainingArticles: [] };
    }
    const idx = articles.findIndex((a) => a.id === activeId);
    const hasMatch = idx !== -1;
    const prev =
      hasMatch && articles.length > 1
        ? articles[(idx - 1 + articles.length) % articles.length]
        : null;
    const next =
      hasMatch && articles.length > 1
        ? articles[(idx + 1) % articles.length]
        : null;
    const remaining = articles.filter((a) => a.id !== activeId);
    return { prevArtikel: prev, nextArtikel: next, remainingArticles: remaining };
  }, [articles, activeId]);

  // Zero-reflow scroll progress: geometry cached outside scroll frames via ResizeObserver
  useEffect(() => {
    const slot = slotRef.current;
    const bar = progressRef.current;
    if (!slot || !bar) return;

    const metrics = { top: 0, maxScroll: 1 };
    let rafId: number | null = null;

    const measure = () => {
      const target = slot.querySelector<HTMLElement>('[data-article-paper="true"]') ?? slot;
      const rect = target.getBoundingClientRect();
      const absTop = rect.top + window.scrollY;
      metrics.top = Math.max(0, absTop - 96);
      metrics.maxScroll = Math.max(1, target.offsetHeight - window.innerHeight * 0.55);
      updateBar();
    };

    const updateBar = () => {
      rafId = null;
      const raw = (window.scrollY - metrics.top) / metrics.maxScroll;
      const clamped = raw <= 0 ? 0 : raw >= 1 ? 1 : raw;
      bar.style.transform = `scale3d(${clamped}, 1, 1)`;
    };

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(updateBar);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(slot);
    window.addEventListener('resize', measure, { passive: true });
    window.addEventListener('scroll', scheduleUpdate, { passive: true });

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', scheduleUpdate);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [activeId]);

  return (
    <main data-theme="light" className="bg-canvas text-ink min-h-[100dvh] relative overflow-x-clip">
      <IslamicPattern fixed color="#0B1E4D" opacity={0.06} vignette="radial-soft" />

      {/* Top Reading Progress Indicator */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 w-full h-1 z-[60] pointer-events-none bg-gold/15"
      >
        <div
          ref={progressRef}
          className="h-full w-full bg-gold origin-left will-change-transform transform-gpu"
          style={{ transform: 'scale3d(0, 1, 1)' }}
        />
      </div>

      {/* Persistent Back Navigation Bar (Mobile & Desktop, >=44px touch target) */}
      <nav
        aria-label="Navigasi ruang baca"
        className="w-full max-w-[1400px] mx-auto px-5 sm:px-8 md:px-12 pt-24 md:pt-28 relative z-20"
      >
        <CurtainLink
          href="/#artikel"
          isRoute={false}
          className="inline-flex items-center gap-2.5 min-h-[44px] px-4 py-2 rounded-full bg-card-bg border border-ink/12 text-ink hover:border-gold-deep/60 hover:text-royale shadow-[0_6px_18px_rgba(9,18,41,0.05)] transition-colors duration-200 text-sm font-heading font-semibold uppercase tracking-[0.12em] focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
        >
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
          >
            <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Kembali ke Berita</span>
        </CurtainLink>
      </nav>

      {/* Swappable Article Paper Content Slot */}
      <div ref={slotRef} className="relative z-10">
        {children}
      </div>

      {/* Persistent Explore More Articles Grid */}
      {remainingArticles.length > 0 && (
        <ArticleExplore articles={remainingArticles} />
      )}

      {/* Flush Prev / Next Article Split Footer (seamless into dark global Footer) */}
      {(prevArtikel || nextArtikel) && (
        <div ref={prevNextRef} className="w-full flex flex-col md:flex-row border-t border-ink/10 relative z-10 bg-dark-ink-2">
          {prevArtikel && (
            <CurtainLink
              href={`/artikel/${prevArtikel.id}`}
              isRoute={true}
              preloadImage={prevArtikel.image}
              className={`group block w-full ${nextArtikel ? 'md:w-1/2 border-b md:border-b-0 md:border-r border-card-bg/10' : ''} relative h-[38vh] md:h-[46vh] overflow-hidden flex items-center justify-center focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-[-4px]`}
            >
              <div className="absolute inset-0 z-0 bg-dark-ink-2">
                <Image
                  src={prevArtikel.image}
                  alt={prevArtikel.judul}
                  fill
                  loading={isPrevNextWarm ? 'eager' : 'lazy'}
                  decoding="async"
                  className="object-cover opacity-25 group-hover:opacity-45 group-hover:scale-105 transition-[transform,opacity] duration-700 ease-out"
                  sizes="(max-width: 768px) 100vw, 50vw"
                />
              </div>
              <div className="absolute inset-0 bg-dark-ink-2/85 group-hover:bg-navy/75 transition-colors duration-700 z-10" />

              <div className="relative z-20 text-center flex flex-col items-center px-6">
                <span className="text-gold-soft text-[13px] md:text-sm uppercase tracking-[0.28em] font-semibold mb-4 block transform group-hover:-translate-y-1 transition-transform duration-500">
                  Sebelumnya
                </span>
                <h2 className="text-2xl md:text-4xl font-heading text-card-bg max-w-sm tracking-tight leading-tight transform group-hover:scale-[1.03] transition-transform duration-700 ease-out">
                  {prevArtikel.judul}
                </h2>
              </div>
            </CurtainLink>
          )}

          {nextArtikel && (
            <CurtainLink
              href={`/artikel/${nextArtikel.id}`}
              isRoute={true}
              preloadImage={nextArtikel.image}
              className={`group block w-full ${prevArtikel ? 'md:w-1/2' : ''} relative h-[38vh] md:h-[46vh] overflow-hidden flex items-center justify-center focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-[-4px]`}
            >
              <div className="absolute inset-0 z-0 bg-dark-ink-2">
                <Image
                  src={nextArtikel.image}
                  alt={nextArtikel.judul}
                  fill
                  loading={isPrevNextWarm ? 'eager' : 'lazy'}
                  decoding="async"
                  className="object-cover opacity-25 group-hover:opacity-45 group-hover:scale-105 transition-[transform,opacity] duration-700 ease-out"
                  sizes="(max-width: 768px) 100vw, 50vw"
                />
              </div>
              <div className="absolute inset-0 bg-dark-ink-2/85 group-hover:bg-navy/75 transition-colors duration-700 z-10" />

              <div className="relative z-20 text-center flex flex-col items-center px-6">
                <span className="text-gold-soft text-[13px] md:text-sm uppercase tracking-[0.28em] font-semibold mb-4 block transform group-hover:-translate-y-1 transition-transform duration-500">
                  Selanjutnya
                </span>
                <h2 className="text-2xl md:text-4xl font-heading text-card-bg max-w-sm tracking-tight leading-tight transform group-hover:scale-[1.03] transition-transform duration-700 ease-out">
                  {nextArtikel.judul}
                </h2>
              </div>
            </CurtainLink>
          )}
        </div>
      )}
    </main>
  );
};
