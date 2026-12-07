'use client';

import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Image from 'next/image';
import { BookOpen } from 'lucide-react';
import type { SectionCopyCms } from '@/lib/validators/konten';

gsap.registerPlugin(ScrollTrigger);

interface EkskulAkademikProps {
  programs: {
    id: string;
    nama: string;
    deskripsi: string;
    mainImage?: string;
  }[];
  copy?: SectionCopyCms['ekskulAkademik'];
}

export const EkskulAkademik: React.FC<EkskulAkademikProps> = ({ programs, copy }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const bgTextRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [warmDeck, setWarmDeck] = useState(false);

  const trackHeightVh = 100 + Math.max(1, programs.length) * 200;

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || warmDeck) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setWarmDeck(true);
          observer.disconnect();
        }
      },
      { rootMargin: '1800px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [warmDeck]);

  useGSAP(
    () => {
      if (programs.length === 0 || !trackRef.current) return;

      const isMobile = window.innerWidth < 768;
      const cards = cardRefs.current.filter(Boolean) as HTMLElement[];
      if (cards.length === 0) return;

      cards.forEach((card, i) => {
        if (i !== 0) gsap.set(card, { yPercent: 100, autoAlpha: 0 });
        gsap.set(card, { zIndex: i + 1 });
      });

      // Native CSS sticky stage + non-pinning ScrollTrigger eliminates CLS 0.95 & 200ms ForcedReflow while preserving exact scroll distance
      const masterTl = gsap.timeline({
        scrollTrigger: {
          trigger: trackRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
          onToggle: (self) => {
            cards.forEach((card) => {
              card.style.willChange = self.isActive ? 'transform' : '';
            });
          },
        },
      });

      cards.forEach((card, i) => {
        if (i === 0) {
          masterTl.to({}, { duration: 0.8 });
          return;
        }

        const prevCard = cards[i - 1];
        const cardTl = gsap.timeline();

        if (!isMobile) {
          cardTl.to(
            prevCard,
            { scale: 0.9, autoAlpha: 0, yPercent: -10, ease: 'power2.inOut', duration: 1.2 },
            0
          );
        }

        cardTl.fromTo(
          card,
          { yPercent: 100, autoAlpha: 1 },
          { yPercent: 0, autoAlpha: 1, ease: 'power2.inOut', duration: 1.2 },
          0
        );

        const parallax = card.querySelector('.parallax-wrapper');
        if (parallax) {
          cardTl.fromTo(
            parallax,
            { yPercent: 15 },
            { yPercent: 0, ease: 'power2.inOut', duration: 1.2 },
            0
          );
        }

        masterTl.add(cardTl);
        masterTl.to({}, { duration: 0.8 });
      });

      if (bgTextRef.current) {
        gsap.to(bgTextRef.current, {
          opacity: 0,
          y: -50,
          scale: 0.95,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: trackRef.current,
            start: 'top 80%',
            end: 'top 30%',
            scrub: true,
          },
        });
      }
    },
    { scope: sectionRef, dependencies: [programs.length] }
  );

  if (programs.length === 0) return null;

  const eyebrow = copy?.eyebrow || 'Minat & Bakat';
  const judul = copy?.judul || 'Ekskul Akademik';

  return (
    <section
      id="ekskul-akademik"
      ref={sectionRef}
      data-theme="light"
      className="relative bg-canvas pb-24 overflow-x-clip [isolation:isolate]"
    >
      {/* Background Sticky Title */}
      <div
        ref={bgTextRef}
        className="sticky top-0 w-full h-[100dvh] flex flex-col items-center justify-center z-0 pointer-events-none px-6 text-center"
      >
        <h2 className="text-sm md:text-base font-heading font-bold uppercase tracking-[0.3em] text-royale mb-6">
          {eyebrow}
        </h2>
        <h3 className="text-4xl md:text-6xl lg:text-7xl font-heading font-bold tracking-tighter leading-[1.1] text-ink">
          {judul}
        </h3>
      </div>

      {/* Zero-CLS Static Height Track with Sticky Viewport Stage */}
      <div
        ref={trackRef}
        className="relative z-10 w-full mt-[70vh]"
        style={{ height: `${trackHeightVh}dvh` }}
      >
        <div className="sticky top-0 w-full h-[100dvh] overflow-hidden">
          {programs.map((p, i) => (
            <div
              key={p.id || i}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              className="absolute top-0 left-0 w-full h-full flex flex-col items-center justify-center pt-24 pb-6 px-4 md:pt-32 md:pb-12 md:px-8 origin-top"
            >
              <div className="group/card w-full max-w-[1400px] h-full rounded-[2rem] md:rounded-[2.5rem] p-[1px] bg-gradient-to-b from-white/10 via-transparent to-transparent hover:from-gold/40 hover:via-white/5 hover:to-transparent transition-colors duration-700 shadow-xl relative flex-1">
                <div className="relative w-full h-full rounded-[calc(2rem-1px)] md:rounded-[calc(2.5rem-1px)] overflow-hidden group bg-dark-ink-2">
                  <div className="parallax-wrapper absolute inset-[-10%] w-[120%] h-[120%] scale-[1.01]">
                    {p.mainImage ? (
                      <Image
                        src={p.mainImage}
                        alt={p.nama}
                        fill
                        decoding="async"
                        loading={warmDeck ? 'eager' : 'lazy'}
                        className="object-cover group-hover:scale-110 transition-transform duration-[2s] ease-fluid"
                        sizes="(max-width: 1400px) 100vw, 1400px"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-navy via-dark-ink-2 to-navy/80">
                        <BookOpen className="w-20 h-20 text-gold-soft/30" aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  {/* Gradient Scrims */}
                  <div className="absolute inset-0 bg-gradient-to-t from-dark-ink-2/95 via-dark-ink-2/40 to-transparent" />
                  <div className="absolute inset-0 bg-gradient-to-r from-dark-ink-2/80 via-transparent to-transparent opacity-80" />

                  <div className="absolute inset-0 flex flex-col justify-end p-6 md:p-12 lg:p-16 text-white">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 md:gap-12">
                      <div className="flex flex-col items-start">
                        <span className="inline-flex items-center justify-center font-accent italic text-3xl md:text-4xl text-dark-ink font-bold bg-gold px-5 py-2 rounded-xl mb-4 shadow-md">
                          0{i + 1}
                        </span>
                        <h4 className="text-3xl md:text-4xl lg:text-5xl font-heading font-bold uppercase tracking-tighter text-white leading-[1.1]">
                          {p.nama}
                        </h4>
                      </div>

                      <div className="md:w-[52%] lg:w-[56%] shrink-0">
                        <p className="text-white text-[20px] md:text-[24px] lg:text-[32px] leading-[1.35] md:leading-[1.4] font-body font-normal border-l-4 border-gold pl-5 md:pl-8 py-1 max-w-[55ch]">
                          {p.deskripsi}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
