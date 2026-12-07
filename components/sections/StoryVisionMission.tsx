'use client';

import React, { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Image from 'next/image';
import { IslamicPattern } from '@/components/ui/IslamicPattern';
import { useSectionImageWarmup } from '@/lib/hooks/useSectionImageWarmup';
import type { VisiMisiCms } from '@/lib/validators/konten';

gsap.registerPlugin(ScrollTrigger);

interface StoryVisionMissionProps {
  visiMisi: VisiMisiCms;
}

export const StoryVisionMission: React.FC<StoryVisionMissionProps> = ({ visiMisi }) => {
  const vm = visiMisi;
  const container = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const isWarm = useSectionImageWarmup(container, { anchorId: '#visi', idleDelayMs: 600 });

  useGSAP(
    () => {
      if (!container.current || !textRef.current) return;

      const lines = textRef.current.querySelectorAll('.story-line');

      gsap.fromTo(
        lines,
        { yPercent: 100 },
        {
          yPercent: 0,
          duration: 1.5,
          stagger: 0.15,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: container.current,
            start: 'top 70%',
            once: true,
          },
        }
      );

      if (vm.image) {
        gsap.to('.visi-image', {
          yPercent: 15,
          ease: 'none',
          scrollTrigger: {
            trigger: container.current,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        });
      }
    },
    { scope: container }
  );

  return (
    <section
      id="visi"
      data-theme="light"
      ref={container}
      className="relative py-32 md:py-48 bg-card-bg overflow-hidden"
    >
      <div className="max-w-[1400px] mx-auto px-6 md:px-16 flex flex-col lg:flex-row items-center gap-20 lg:gap-32">
        <div className="w-full lg:w-5/12 aspect-[3/4] relative overflow-hidden rounded-[2rem] bg-canvas border border-ink/10">
          {vm.image ? (
            <div className="visi-image absolute inset-[-10%] w-[120%] h-[120%]">
              <Image
                src={vm.image}
                alt={vm.imageAlt || vm.eyebrow}
                fill
                loading={isWarm ? 'eager' : 'lazy'}
                decoding="async"
                className="object-cover scale-110"
                sizes="(max-width: 768px) 100vw, 85vw"
              />
            </div>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-canvas">
              <IslamicPattern color="#0B1E4D" opacity={0.07} />
              <div className="relative z-10 max-w-[22ch]">
                <span className="inline-block text-xs font-semibold uppercase tracking-[0.2em] text-gold-deep mb-3">
                  {vm.eyebrow}
                </span>
                <p className="font-accent italic text-2xl text-ink/75">
                  {vm.imageAlt || vm.headlineLines[vm.highlightIndex] || vm.eyebrow}
                </p>
              </div>
            </div>
          )}
        </div>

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
