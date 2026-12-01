'use client';

import React, { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Image from 'next/image';
import { IslamicPattern } from '@/components/ui/IslamicPattern';

gsap.registerPlugin(ScrollTrigger);

export const HeroCinematic = () => {
  const container = useRef<HTMLElement>(null);
  const headlineWords = useRef<HTMLSpanElement[]>([]);

  useGSAP(() => {
    if (!container.current) return;

    gsap.from(headlineWords.current, {
      yPercent: 120,
      opacity: 0,
      duration: 1.8,
      stagger: 0.1,
      ease: "elastic.out(1, 0.75)",
      delay: 0.2,
    });

    gsap.from(".hero-subtext", {
      opacity: 0,
      y: 40,
      duration: 1.5,
      ease: "power3.out",
      delay: 1,
    });

    gsap.to(".inline-img", {
      y: -10,
      duration: 3,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      stagger: 0.5,
    });

    gsap.to(container.current, {
      yPercent: 20, // Efek tenggelam (parallax) dipertahankan
      ease: "none",
      scrollTrigger: {
        trigger: container.current,
        start: "top top",
        end: "bottom top",
        scrub: true,
      }
    });
  }, { scope: container });

  const setWordRef = (el: HTMLSpanElement | null, index: number) => {
    if (el) headlineWords.current[index] = el;
  };

  return (
    <section
      ref={container}
      data-theme="light"
      className="relative min-h-[100dvh] flex flex-col justify-center px-6 md:px-16 overflow-hidden pt-24 pb-12 bg-canvas"
    >
      {/* Radial warm glow (from referensi GateHero pattern) */}
      <div
        className="absolute inset-0 pointer-events-none bg-[radial-gradient(80%_60%_at_15%_100%,rgba(199,154,69,0.12),transparent_65%)]"
      />

      {/* Islamic Pattern subtle overlay */}
      <IslamicPattern color="#2a201a" opacity={0.05} />

      <div className="max-w-[1400px] w-full mx-auto relative z-10 flex flex-col h-full justify-between gap-16 md:gap-24">

        {/* Eyebrow text */}
        <div className="hero-subtext self-start max-w-sm">
          <p
            className="font-accent italic text-lg leading-relaxed border-l pl-6 text-muted-fg border-border"
          >
            Membangun generasi yang tidak hanya unggul dalam akademik, tetapi juga berakar kuat pada nilai-nilai spiritual.
          </p>
        </div>

        {/* Massive Headline */}
        <h1
          className="font-heading font-bold text-5xl md:text-8xl lg:text-[8rem] leading-[1.1] md:leading-[0.95] tracking-tighter uppercase flex flex-wrap items-center gap-x-4 gap-y-6 text-ink"
        >
          <span className="overflow-hidden inline-block relative h-[1.1em]">
            <span ref={(el) => setWordRef(el, 0)} className="inline-block">Generasi</span>
          </span>

          <span className="inline-img relative w-16 h-12 md:w-28 md:h-20 lg:w-36 lg:h-24 rounded-full overflow-hidden inline-block shrink-0 border border-border">
            <Image
              src="https://images.unsplash.com/photo-1544717302-de2939b7ef71?q=80&w=400&auto=format&fit=crop"
              alt="Portrait"
              fill
              priority
              className="object-cover"
              sizes="(max-width: 768px) 30vw, 15vw"
            />
          </span>

          <span className="overflow-hidden inline-block relative h-[1.1em]">
            <span ref={(el) => setWordRef(el, 1)} className="inline-block">Sholeh,</span>
          </span>

          <span className="overflow-hidden inline-block relative h-[1.1em] w-full md:w-auto">
            <span ref={(el) => setWordRef(el, 2)} className="inline-block text-sage">Mandiri,</span>
          </span>
          
          <span className="overflow-hidden inline-block relative h-[1.1em]">
            <span ref={(el) => setWordRef(el, 3)} className="inline-block">Kreatif</span>
          </span>

          <span className="inline-img relative w-16 h-16 md:w-24 md:h-20 lg:w-32 lg:h-24 rounded-[2rem] overflow-hidden inline-block shrink-0">
            <Image
              src="https://images.unsplash.com/photo-1577896851231-70ef18881754?q=80&w=400&auto=format&fit=crop"
              alt="Education"
              fill
              priority
              className="object-cover sepia-[.30]"
              sizes="(max-width: 768px) 30vw, 15vw"
            />
          </span>

          <span className="overflow-hidden inline-block relative h-[1.1em] w-full md:w-auto">
            <span ref={(el) => setWordRef(el, 4)} className="inline-block text-gold">&amp; Berprestasi</span>
          </span>
        </h1>

        {/* Bottom row */}
        <div className="hero-subtext flex flex-col md:flex-row items-start md:items-end justify-between w-full gap-12 self-end">
          <div className="text-sm font-body uppercase tracking-[0.25em] font-semibold text-ink">
            SMP IT Thoriqul Jannah
          </div>

          <button
            className="group relative px-8 py-4 font-medium text-sm tracking-widest uppercase overflow-hidden bg-ink text-cream hover:shadow-[0_20px_40px_-10px_rgba(26,26,46,0.4)] hover:-translate-y-1 active:scale-95 transition-all duration-300 rounded-sm"
          >
            <span className="relative z-10 group-hover:text-ink transition-colors duration-500">Mulai Perjalanan</span>
            <div
              className="absolute inset-0 transform translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)] bg-gold"
            />
          </button>
        </div>
      </div>
    </section>
  );
};
