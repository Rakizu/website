'use client';

import React, { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Image from 'next/image';
import { FileText } from 'lucide-react';
import { CurtainLink } from '@/components/ui/CurtainLink';
import { useSectionImageWarmup } from '@/lib/hooks/useSectionImageWarmup';
import type { SectionCopyCms } from '@/lib/validators/konten';

gsap.registerPlugin(ScrollTrigger);

interface Artikel {
  id: string;
  judul: string;
  kategori: string;
  tanggal: string;
  excerpt: string;
  image: string;
}

interface ArticleHighlightProps {
  artikel: Artikel[];
  copy?: SectionCopyCms['artikel'];
}

export const ArticleHighlight: React.FC<ArticleHighlightProps> = ({ artikel, copy }) => {
  const container = useRef<HTMLElement>(null);
  const isWarm = useSectionImageWarmup(container, { anchorId: '#artikel', idleDelayMs: 4100 });

  useGSAP(
    () => {
      if (!container.current || artikel.length === 0) return;

      const items = container.current.querySelectorAll('.artikel-item');
      gsap.fromTo(
        items,
        { y: 100, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          stagger: 0.15,
          duration: 1.2,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: container.current,
            start: 'top 70%',
            once: true,
          },
        }
      );
    },
    { scope: container }
  );

  if (artikel.length === 0) return null;

  const judul = copy?.judul || 'Cerita & Kabar Terbaru.';
  const ctaLabel = copy?.ctaLabel || 'Lihat Semua Artikel';

  return (
    <section
      ref={container}
      id="artikel"
      data-theme="dark"
      className="py-32 md:py-48 bg-dark-ink-2 text-card-bg"
    >
      <div className="max-w-[1400px] mx-auto px-6 md:px-16">
        <div className="mb-20 flex flex-col md:flex-row items-start md:items-end justify-between gap-8">
          <h2 className="text-5xl md:text-7xl font-heading font-medium tracking-tighter max-w-[14ch]">
            {judul}
          </h2>
          <button
            type="button"
            onClick={() =>
              document.getElementById('artikel-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
            className="group flex items-center gap-3 min-h-[44px] text-sm uppercase tracking-widest text-mist hover:text-gold-soft hover:translate-x-2 transition-[color,transform] duration-500 cursor-pointer focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-4 rounded-sm"
          >
            {ctaLabel}
            <span
              aria-hidden="true"
              className="w-12 h-px bg-mist origin-left group-hover:bg-gold-soft group-hover:scale-x-150 transition-[background-color,transform] duration-500"
            />
          </button>
        </div>

        <div id="artikel-list" className="flex flex-col divide-y divide-card-bg/10">
          {artikel.map((a, i) => (
            <CurtainLink
              href={`/artikel/${a.id}`}
              key={a.id}
              isRoute={true}
              preloadImage={a.image || undefined}
              className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-4"
            >
              <article className="artikel-item group grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10 py-10 md:py-14 cursor-pointer hover:bg-card-bg/[0.04] transition-colors duration-500 rounded-2xl md:px-8 md:-mx-8">
                <div className="hidden md:flex items-start md:col-span-1 pt-1">
                  <span className="font-mono text-sm text-mist/75 tracking-widest">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                </div>

                <div className="md:col-span-2 flex flex-row md:flex-col gap-4 md:gap-2 items-center md:items-start">
                  <span className="text-sm uppercase tracking-[0.16em] font-medium text-gold-soft">
                    {a.kategori}
                  </span>
                  <span className="text-sm font-mono text-mist">{a.tanggal}</span>
                </div>

                <div className="md:col-span-6 flex flex-col gap-4">
                  <h3 className="text-2xl md:text-3xl font-heading tracking-tight text-card-bg group-hover:text-gold-soft transition-colors duration-500">
                    {a.judul}
                  </h3>
                  <p className="text-mist leading-relaxed max-w-xl hidden md:block">{a.excerpt}</p>
                </div>

                <div className="md:col-span-3 aspect-[16/9] md:aspect-[4/3] relative overflow-hidden rounded-xl bg-navy/60 border border-white/10 group-hover:shadow-[0_20px_40px_-10px_rgba(0,0,0,0.5)] transition-shadow duration-700">
                  {a.image ? (
                    <div className="relative w-full h-full group-hover:scale-105 transition-transform duration-700 ease-[cubic-bezier(0.19,1,0.22,1)]">
                      <Image
                        src={a.image}
                        alt={a.judul}
                        fill
                        loading={isWarm ? 'eager' : 'lazy'}
                        decoding="async"
                        className="object-cover grayscale-[0.5] group-hover:grayscale-0 transition-[filter] duration-700 ease-[cubic-bezier(0.19,1,0.22,1)]"
                        sizes="(max-width: 768px) 92vw, 25vw"
                      />
                    </div>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gold-soft/45">
                      <FileText className="w-10 h-10" aria-hidden="true" />
                    </div>
                  )}
                </div>
              </article>
            </CurtainLink>
          ))}
        </div>
      </div>
    </section>
  );
};
