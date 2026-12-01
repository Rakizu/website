'use client';

import React, { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { IslamicPattern } from '@/components/ui/IslamicPattern';

gsap.registerPlugin(ScrollTrigger);

interface KurikulumProps {
  kurikulum: {
    badge?: string;
    judul?: string;
    subjudul?: string;
    konsep: string;
    fokusKonsep?: string;
    sesi: Array<{ nama: string; waktu: string; fokus: string }>;
    programUnggulan?: string[];
  };
}

export const CurriculumTree: React.FC<KurikulumProps> = ({ kurikulum }) => {
  const container = useRef<HTMLElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const glowPathRef = useRef<SVGPathElement>(null);

  useGSAP(() => {
    if (!container.current || !pathRef.current) return;

    // Calculate exact path length for drawing animation
    const length = pathRef.current.getTotalLength();
    const animatedPaths = glowPathRef.current ? [glowPathRef.current, pathRef.current] : [pathRef.current];
    gsap.set(animatedPaths, { 
      strokeDasharray: length, 
      strokeDashoffset: length 
    });

    // Cinematic drawing of the center wavy line (pure vector glow, zero CSS drop-shadow filter)
    gsap.to(animatedPaths, {
      strokeDashoffset: 0,
      ease: "power1.inOut",
      scrollTrigger: {
        trigger: container.current,
        start: "top 40%",
        end: "bottom 80%",
        scrub: true,
      }
    });

    // Animate content nodes revealing with ultra-premium physics
    const nodes = container.current.querySelectorAll('.kurikulum-node');
    nodes.forEach((node, i) => {
      const isLeft = i % 2 === 0;
      const dot = node.querySelector('.timeline-dot');
      
      gsap.fromTo(node,
        { 
          opacity: 0, 
          x: isLeft ? -40 : 40,
          y: 30,
          scale: 0.96
        },
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          duration: 1.4,
          ease: "power3.out",
          scrollTrigger: {
            trigger: node,
            start: "top 75%",
            once: true,
            onEnter: () => {
              if (dot) {
                gsap.to(dot, { 
                  scale: 1.6, 
                  backgroundColor: '#D4AF37', // accent-gold
                  borderColor: '#D4AF37',
                  duration: 1,
                  ease: "back.out(2)"
                });
              }
            }
          }
        }
      );
    });

  }, { scope: container });

  // Map the CMS data into a unified array for the timeline
  const journey = [
    {
      nama: "Utama",
      waktu: kurikulum.konsep,
      fokus: kurikulum.fokusKonsep || "Sistem terpadu yang memastikan setiap jam yang dihabiskan siswa bernilai ibadah dan ilmu."
    },
    ...kurikulum.sesi
  ];

  return (
    <section 
      id="kurikulum"
      data-theme="light"
      ref={container}
      className="py-32 md:py-48 bg-canvas relative overflow-hidden"
    >
      <IslamicPattern color="#0B1E4D" opacity={0.055} vignette="radial-soft" />
      <div className="max-w-[1200px] mx-auto px-6 md:px-16 relative z-10">
        
        {/* Header */}
        <div className="text-center mb-32 md:mb-48 relative">
          <div className="inline-flex border border-ink/12 px-5 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-gold-deep mb-8 rounded-full bg-card-bg shadow-sm">
            {kurikulum.badge || 'Struktur Pembelajaran'}
          </div>
          <h2 className="text-4xl md:text-6xl lg:text-7xl font-heading font-bold tracking-tighter leading-[1.1] text-ink mb-6">
            {kurikulum.judul || 'Proses Terpadu.'}
          </h2>
          <p className="text-lg md:text-xl lg:text-[21px] leading-[1.6] text-muted-fg max-w-[50ch] mx-auto font-body">
            {kurikulum.subjudul || 'Kurikulum kami dirancang untuk menyeimbangkan keunggulan akademik nasional dengan pembentukan karakter Islami yang kuat.'}
          </p>
        </div>

        {/* Wavy SVG Line Center */}
        <div className="absolute left-[36px] md:left-1/2 top-56 bottom-0 w-[60px] md:w-[160px] md:-translate-x-1/2 z-0">
          <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 200 1000">
            {/* Faint Background Wave */}
            <path 
              d="M 100 0 C 200 100, 200 200, 100 300 C 0 400, 0 500, 100 600 C 200 700, 200 800, 100 900 C 0 1000, 0 1100, 100 1200"
              stroke="rgba(11,30,77,0.06)"
              strokeWidth="4"
              fill="none"
              strokeLinecap="round"
            />
            {/* Soft Vector Glow Layer (avoids per-frame CSS filter drop-shadow) */}
            <path
              ref={glowPathRef}
              d="M 100 0 C 200 100, 200 200, 100 300 C 0 400, 0 500, 100 600 C 200 700, 200 800, 100 900 C 0 1000, 0 1100, 100 1200"
              stroke="rgba(212,175,55,0.22)"
              strokeWidth="12"
              fill="none"
              strokeLinecap="round"
            />
            {/* Glowing Golden Wave Trail */}
            <path 
              ref={pathRef}
              d="M 100 0 C 200 100, 200 200, 100 300 C 0 400, 0 500, 100 600 C 200 700, 200 800, 100 900 C 0 1000, 0 1100, 100 1200" 
              stroke="url(#goldGradient)"
              strokeWidth="4"
              fill="none"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient id="goldGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D4AF37" stopOpacity="1" />
                <stop offset="80%" stopColor="#D4AF37" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        {/* Nodes / Content */}
        <div className="relative z-10 flex flex-col gap-32 md:gap-40 pl-16 md:pl-0">
          
          {journey.map((s, i) => {
            const isLeft = i % 2 === 0;
            return (
              <div 
                key={i}
                className={`kurikulum-node w-full md:w-1/2 relative ${isLeft ? 'md:pr-32 self-start text-left md:text-right' : 'md:pl-32 self-end text-left'}`}
              >
                {/* Mobile Dot */}
                <div className="timeline-dot md:hidden absolute left-[-64px] top-3 w-4 h-4 rounded-full bg-canvas border-[3px] border-ink/20 shadow-sm" />
                {/* Desktop Dot */}
                <div className={`timeline-dot hidden md:block absolute ${isLeft ? 'right-[-8px]' : 'left-[-8px]'} top-4 w-4 h-4 rounded-full bg-canvas border-[3px] border-ink/20 shadow-sm`} />
                
                <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-gold-deep mb-4">
                  {i === 0 ? 'Konsep' : `Sesi ${s.nama}`}
                </h3>
                
                <h4 className="text-3xl md:text-4xl lg:text-5xl font-heading font-bold text-ink mb-6 tracking-tight leading-[1.2]">
                  {s.waktu}
                </h4>
                
                <p className={`text-[17px] md:text-[19px] lg:text-[21px] text-muted-fg font-body leading-[1.55] max-w-[42ch] ${isLeft ? 'md:ml-auto' : ''}`}>
                  {s.fokus}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
