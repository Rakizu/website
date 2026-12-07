'use client';

import React, { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Image from 'next/image';
import { IslamicPattern } from '@/components/ui/IslamicPattern';
import { useSectionImageWarmup } from '@/lib/hooks/useSectionImageWarmup';
import type { SectionCopyCms } from '@/lib/validators/konten';

gsap.registerPlugin(ScrollTrigger);

interface Guru {
  id: string;
  nama: string;
  mapel: string;
  quote: string;
  image: string;
}

interface EditorialTeachersProps {
  guru: Guru[];
  copy?: SectionCopyCms['guru'];
}

export const EditorialTeachers: React.FC<EditorialTeachersProps> = ({ guru, copy }) => {
  const container = useRef<HTMLElement>(null);
  const isWarm = useSectionImageWarmup(container, { anchorId: '#guru', idleDelayMs: 1100 });

  useGSAP(
    () => {
      if (!container.current) return;

      const sections = container.current.querySelectorAll('.guru-row');

      sections.forEach((section) => {
        const parallaxBox = section.querySelector('.guru-parallax');
        const textBlock = section.querySelector('.guru-text');

        // Animate wrapper instead of the filtered <img> so iGPU avoids re-compositing grayscale per frame
        if (parallaxBox) {
          gsap.fromTo(
            parallaxBox,
            { yPercent: -8 },
            {
              yPercent: 8,
              ease: 'none',
              scrollTrigger: {
                trigger: section,
                start: 'top bottom',
                end: 'bottom top',
                scrub: true,
              },
            }
          );
        }

        if (textBlock) {
          gsap.fromTo(
            textBlock,
            { opacity: 0, x: 30 },
            {
              opacity: 1,
              x: 0,
              duration: 1,
              delay: 0.2,
              ease: 'power3.out',
              scrollTrigger: {
                trigger: section,
                start: 'top 80%',
                once: true,
              },
            }
          );
        }
      });
    },
    { scope: container }
  );

  if (guru.length === 0) return null;

  const eyebrow = copy?.eyebrow || 'Para Pendidik';
  const judul = copy?.judul || 'Di Balik Setiap Perjalanan Hebat.';

  return (
    <section
      id="guru"
      data-theme="dark"
      ref={container}
      className="py-24 md:py-32 bg-navy text-cream relative overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_70%_58%_at_50%_30%,rgba(28,66,158,0.38),transparent_68%)] pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_50%,rgba(4,10,26,0.48)_100%)] pointer-events-none"
      />
      <IslamicPattern color="#c79a45" opacity={0.095} />
      <div className="max-w-[1400px] mx-auto px-6 md:px-16 relative z-10">
        <div className="mb-32">
          <div className="inline-block border border-gold-soft/30 px-4 py-2 text-base font-semibold uppercase tracking-[0.25em] text-cream/90 mb-8">
            {eyebrow}
          </div>
          <h2 className="text-4xl md:text-6xl lg:text-7xl font-heading font-bold tracking-tighter leading-[1.1] max-w-2xl">
            {judul}
          </h2>
        </div>

        <div className="flex flex-col gap-32 md:gap-48">
          {guru.map((g, i) => {
            const isEven = i % 2 === 0;
            const initials = g.nama
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part[0]?.toUpperCase() || '')
              .join('') || 'G';

            return (
              <div
                key={g.id}
                className={`guru-row group flex flex-col ${isEven ? 'md:flex-row' : 'md:flex-row-reverse'} items-center gap-16 md:gap-24 cursor-default`}
              >
                <div className="w-full md:w-5/12 aspect-[3/4] overflow-hidden rounded-sm relative bg-royale/20 border border-white/10 group-hover:shadow-[0_30px_60px_-15px_rgba(199,154,69,0.18)] group-hover:-translate-y-2 transition-[transform,box-shadow] duration-700 ease-out">
                  {g.image ? (
                    <>
                      <div className="absolute inset-0 bg-navy z-10 opacity-30 pointer-events-none group-hover:opacity-0 transition-opacity duration-700" />
                      <div className="guru-parallax relative w-full h-full scale-[1.12] group-hover:scale-105 transition-transform duration-700 ease-out">
                        <Image
                          src={g.image}
                          alt={g.nama}
                          fill
                          loading={isWarm ? 'eager' : 'lazy'}
                          decoding="async"
                          className="object-cover grayscale group-hover:grayscale-0 transition-[filter] duration-700 ease-out"
                          sizes="(max-width: 768px) 100vw, 80vw"
                        />
                      </div>
                    </>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-dark-ink-2/70 text-gold-soft">
                      <span className="w-24 h-24 rounded-full border border-gold-soft/40 flex items-center justify-center font-heading text-3xl font-bold">
                        {initials}
                      </span>
                    </div>
                  )}
                </div>

                <div className="guru-text w-full md:w-7/12 flex flex-col">
                  <span className="text-accent-gold font-semibold uppercase tracking-[0.2em] text-lg mb-6">
                    {g.mapel}
                  </span>

                  <h3 className="text-3xl md:text-4xl lg:text-5xl font-heading text-pure-surface mb-8 tracking-tight">
                    {g.nama}
                  </h3>

                  {g.quote && (
                    <blockquote className="text-xl md:text-2xl font-accent italic text-cream/80 leading-relaxed max-w-[65ch] border-l-2 border-accent-gold pl-6 md:pl-8">
                      &quot;{g.quote}&quot;
                    </blockquote>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
