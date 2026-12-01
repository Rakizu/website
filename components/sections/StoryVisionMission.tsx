'use client';

import React, { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Image from 'next/image';
import type { VisiMisiCms } from '@/lib/validators/konten';

gsap.registerPlugin(ScrollTrigger);

const FALLBACK_VISI_MISI: VisiMisiCms = {
  eyebrow: 'Target Lulusan',
  headlineLines: [
    'Tidak sekadar menguasai',
    'ilmu dunia, mereka adalah',
    'penerus yang sholeh,',
    'mandiri, kreatif,',
    'dan berprestasi.',
  ],
  highlightIndex: 2,
  deskripsi:
    'Kami percaya setiap anak memiliki jalan cahayanya masing-masing. Tugas kami bukanlah menyeragamkan mereka, melainkan menuntun potensi unik mereka menjadi karya nyata di masa depan.',
  image:
    'https://images.unsplash.com/photo-1507842217343-583bb7270b66?q=80&w=800&auto=format&fit=crop',
  imageAlt: 'Perpustakaan Digital',
};

interface StoryVisionMissionProps {
  visiMisi?: VisiMisiCms;
}

export const StoryVisionMission: React.FC<StoryVisionMissionProps> = ({ visiMisi }) => {
  const vm = visiMisi || FALLBACK_VISI_MISI;
  const container = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    if (!container.current || !textRef.current) return;

    // Split text into lines for dramatic waterfall reveal
    const lines = textRef.current.querySelectorAll('.story-line');
    
    gsap.fromTo(lines,
      { yPercent: 100 },
      {
        yPercent: 0,
        duration: 1.5,
        stagger: 0.15,
        ease: "power3.out",
        scrollTrigger: {
          trigger: container.current,
          start: "top 70%",
          once: true,
        }
      }
    );

    // Image subtle parallax
    gsap.to('.visi-image', {
      yPercent: 15,
      ease: "none",
      scrollTrigger: {
        trigger: container.current,
        start: "top bottom",
        end: "bottom top",
        scrub: true,
      }
    });

  }, { scope: container });

  return (
    <section 
      id="visi"
      data-theme="light"
      ref={container}
      className="relative py-32 md:py-48 bg-card-bg overflow-hidden"
    >
      <div className="max-w-[1400px] mx-auto px-6 md:px-16 flex flex-col lg:flex-row items-center gap-20 lg:gap-32">
        
        {/* Left Side: Editorial Image */}
        <div className="w-full lg:w-5/12 aspect-[3/4] relative overflow-hidden rounded-[2rem] bg-canvas">
        <div className="visi-image absolute inset-[-10%] w-[120%] h-[120%]">
            <Image 
              src={vm.image || FALLBACK_VISI_MISI.image} 
              alt={vm.imageAlt || FALLBACK_VISI_MISI.imageAlt} 
              fill
              loading="eager"
              className="object-cover scale-110"
              sizes="(max-width: 768px) 100vw, 50vw"
            />
          </div>
        </div>

        {/* Right Side: Massive Serif Storytelling */}
        <div className="w-full lg:w-7/12 flex flex-col" ref={textRef}>
          <div className="story-line text-royale font-semibold uppercase tracking-[0.25em] text-lg mb-12">
            {vm.eyebrow}
          </div>
          
          <h2 className="text-4xl md:text-6xl lg:text-7xl font-accent italic font-bold tracking-tighter leading-[1.1] text-ink">
            {vm.headlineLines.map((line, idx) => (
              <div
                key={idx}
                className={`story-line overflow-hidden pb-2 ${idx === vm.highlightIndex ? 'text-royale' : ''}`}
              >
                {line}
              </div>
            ))}
          </h2>
          
          <div className="story-line mt-12 max-w-xl">
            <p className="text-ink/80 text-[18px] md:text-[20px] lg:text-[22px] leading-[1.65] font-body max-w-[50ch]">
              {vm.deskripsi}
            </p>
          </div>
        </div>

      </div>
    </section>
  );
};
