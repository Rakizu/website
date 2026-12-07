'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import gsap from 'gsap';
import { CurtainLink } from '@/components/ui/CurtainLink';
import { useSectionImageWarmup } from '@/lib/hooks/useSectionImageWarmup';
import Image from 'next/image';

interface Artikel {
  id: string;
  judul: string;
  kategori: string;
  tanggal: string;
  excerpt: string;
  image: string;
}

interface ArticleExploreProps {
  articles: Artikel[];
}

export const ArticleExplore: React.FC<ArticleExploreProps> = ({ articles }) => {
  const [query, setQuery] = useState('');
  const sectionRef = useRef<HTMLElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const isFirstFilterRender = useRef(true);
  const isWarm = useSectionImageWarmup(sectionRef, {
    anchorId: '#artikel',
    rootMargin: '1800px 0px',
    idleDelayMs: 900,
  });

  const filtered = useMemo(() => {
    if (!query.trim()) return articles;
    return articles.filter(a => 
      a.judul.toLowerCase().includes(query.toLowerCase()) || 
      a.kategori.toLowerCase().includes(query.toLowerCase())
    );
  }, [articles, query]);

  // Animate grid items only when search query updates (avoid initial layout jitter)
  useEffect(() => {
    if (isFirstFilterRender.current) {
      isFirstFilterRender.current = false;
      return;
    }
    if (!gridRef.current) return;
    const cards = gridRef.current.querySelectorAll('.explore-card');
    if (cards.length === 0) return;
    
    gsap.killTweensOf(cards);
    gsap.fromTo(cards, 
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, stagger: 0.06, duration: 0.45, ease: "power3.out" }
    );
  }, [filtered]);

  return (
    <section ref={sectionRef} id="artikel" className="py-24 md:py-32 bg-card-bg text-ink border-t border-ink/10 relative z-10">
      <div className="max-w-[1400px] mx-auto px-6 md:px-16">
        
        {/* Giant Typographic Search */}
        <div className="mb-20 relative group max-w-4xl">
          <input 
            type="text" 
            aria-label="Cari artikel"
            placeholder="Cari Artikel..." 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={(e) => {
              const inputElement = e.target as HTMLInputElement;
              const rect = inputElement.getBoundingClientRect();
              const viewportHeight = window.innerHeight;
              
              // Hanya gulir ke atas JIKA posisi input berada di bawah 45% dari layar
              if (rect.top > viewportHeight * 0.45) {
                const section = inputElement.closest('section');
                if (section) {
                  setTimeout(() => {
                    const win = window as unknown as {
                      __lenis?: { scrollTo: (el: HTMLElement, opts?: { duration?: number }) => void };
                    };
                    if (win.__lenis) {
                      win.__lenis.scrollTo(section, { duration: 0.7 });
                    } else {
                      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                  }, 150);
                }
              }
            }}
            className="w-full bg-transparent border-none outline-none font-heading text-2xl md:text-4xl lg:text-5xl tracking-tight text-ink placeholder:text-muted-fg/55 py-4 transition-colors"
          />
          {/* Animated Gold Underline */}
          <div className="absolute bottom-0 left-0 w-full h-[2px] bg-ink/10 overflow-hidden">
            <div className="h-full w-full bg-gold origin-left scale-x-0 group-focus-within:scale-x-100 transition-transform duration-700 ease-in-out" />
          </div>
        </div>

        {/* Clean Responsive Grid (eliminates multi-column reflow overhead) */}
        <div ref={gridRef} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 items-start">
          {filtered.length > 0 ? (
            filtered.map((a) => (
              <CurtainLink 
                key={a.id} 
                href={`/artikel/${a.id}`} 
                isRoute={true}
                preloadImage={a.image}
                className="explore-card group block relative overflow-hidden bg-dark-ink/[0.03] rounded-xl p-4 md:p-6 border border-ink/10 hover:border-gold/45 transition-colors duration-500 focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
              >
                <div className="w-full aspect-[4/3] rounded-lg overflow-hidden mb-6 relative">
                  <div className="absolute inset-0 bg-dark-ink/20 group-hover:bg-transparent transition-colors duration-500 z-10" />
                  <Image 
                    src={a.image} 
                    alt={a.judul}
                    fill
                    loading={isWarm ? 'eager' : 'lazy'}
                    decoding="async"
                    className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3 mb-4">
                  <span className="text-[13px] md:text-sm uppercase tracking-[0.14em] font-semibold text-gold-deep">
                    {a.kategori}
                  </span>
                  <span className="text-[13px] md:text-sm font-mono text-muted-fg">
                    {a.tanggal}
                  </span>
                </div>
                <h3 className="text-2xl font-heading font-medium tracking-tight text-ink group-hover:text-royale transition-colors duration-300">
                  {a.judul}
                </h3>
              </CurtainLink>
            ))
          ) : (
            <div className="col-span-full py-20 text-center text-muted-fg text-xl break-inside-avoid">
              Maaf, artikel yang Anda cari tidak ditemukan.
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
