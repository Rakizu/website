'use client';

import React, { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Image from 'next/image';
import { Building2 } from 'lucide-react';
import { useSectionImageWarmup } from '@/lib/hooks/useSectionImageWarmup';
import type { SectionCopyCms } from '@/lib/validators/konten';

gsap.registerPlugin(ScrollTrigger);

interface Fasilitas {
  id: string;
  nama: string;
  deskripsi: string;
  image: string;
}

interface FacilityGridProps {
  fasilitas: Fasilitas[];
  copy?: SectionCopyCms['fasilitas'];
}

export const FacilityGrid: React.FC<FacilityGridProps> = ({ fasilitas, copy }) => {
  const container = useRef<HTMLElement>(null);
  const isWarm = useSectionImageWarmup(container, { anchorId: '#fasilitas', idleDelayMs: 2900 });

  useGSAP(
    () => {
      if (!container.current) return;

      const items = container.current.querySelectorAll('.fasilitas-item');
      gsap.fromTo(
        items,
        { y: 100, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1.2,
          stagger: 0.1,
          ease: 'power4.out',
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

  if (fasilitas.length === 0) return null;

  const judul = copy?.judul || 'Ruang Tumbuh.';
  const deskripsi =
    copy?.deskripsi || 'Fasilitas modern yang disiapkan untuk menunjang kegiatan belajar siswa.';

  return (
    <section
      id="fasilitas"
      data-theme="light"
      ref={container}
      className="py-24 md:py-32 bg-canvas relative z-10"
    >
      <div className="max-w-[1400px] mx-auto px-6 md:px-16">
        <div className="mb-20 flex flex-col md:flex-row md:items-end justify-between gap-8 border-b border-border pb-12">
          <h2 className="text-5xl md:text-7xl font-heading font-bold text-ink tracking-tight">
            {judul}
          </h2>
          <p className="text-lg md:text-xl lg:text-[22px] text-muted-fg max-w-md leading-[1.6]">
            {deskripsi}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 auto-rows-[280px] md:auto-rows-[340px]">
          {fasilitas.map((f, i) => {
            const patternIndex = i % 4;
            let spanClass = 'md:col-span-4 md:row-span-1';
            let imageSizes = '(max-width: 768px) 100vw, 34vw';
            if (patternIndex === 0) {
              spanClass = 'md:col-span-8 md:row-span-2';
              imageSizes = '(max-width: 768px) 100vw, 66vw';
            } else if (patternIndex === 3) {
              spanClass = 'md:col-span-12 md:row-span-1';
              imageSizes = '100vw';
            }

            return (
              <div
                key={f.id}
                className={`fasilitas-item group relative rounded-[2rem] overflow-hidden bg-dark-ink-2 border border-white/10 hover:border-gold/40 hover:shadow-2xl hover:-translate-y-2 transition-[border-color,box-shadow,transform] duration-500 ease-out ${spanClass}`}
              >
                <div className="absolute inset-x-0 top-0 h-px rounded-t-[2rem] bg-gradient-to-r from-transparent via-white/20 to-transparent z-10 pointer-events-none" />

                {f.image ? (
                  <Image
                    src={f.image}
                    alt={f.nama}
                    fill
                    loading={isWarm ? 'eager' : 'lazy'}
                    decoding="async"
                    className="object-cover opacity-80 group-hover:opacity-100 group-hover:scale-105 transition-[opacity,transform] duration-[1.2s] ease-[cubic-bezier(0.19,1,0.22,1)]"
                    sizes={imageSizes}
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center bg-navy/80 text-gold-soft/40">
                    <Building2 className="w-16 h-16" aria-hidden="true" />
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-dark-ink-2/90 via-dark-ink-2/25 to-transparent pointer-events-none" />

                <div className="absolute inset-0 p-8 md:p-12 flex flex-col justify-end">
                  <div className="transform translate-y-4 group-hover:translate-y-0 transition-transform duration-700 ease-[cubic-bezier(0.19,1,0.22,1)]">
                    <h3 className="text-2xl md:text-3xl font-heading text-white mb-2.5 tracking-tight">
                      {f.nama}
                    </h3>
                    <p className="text-white/90 text-[15px] md:text-[16px] font-body leading-relaxed max-w-md opacity-0 group-hover:opacity-100 transition-opacity duration-700 delay-100">
                      {f.deskripsi}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
