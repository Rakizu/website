'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Image from 'next/image';

gsap.registerPlugin(ScrollTrigger, useGSAP);

type WindowWithGate = Window & {
  __gateActive?: boolean;
  __gateCompleted?: boolean;
  __lenis?: { scrollTo: (target: HTMLElement | string, opts?: { duration?: number }) => void };
};

export interface TargetLulusanItem {
  id: string;
  judul: string;
  tag?: string;
  deskripsi: string;
  image?: string;
  alt?: string;
}

export interface HeroCinematicV2Props {
  schoolName?: string;
  academicYear?: string;
  tagline?: string;
  npsn?: string;
  jamOperasional?: string;
  kuota?: number;
  regionTag?: string;
  heroImage?: string;
  heroAlt?: string;
  targetLulusan?: TargetLulusanItem[];
}

type PillarVisual = {
  id: 'sholeh' | 'mandiri' | 'kreatif' | 'berprestasi';
  code: string;
  judul: string;
  tag: string;
  defaultDesc: string;
  studentSrc: string;
  studentAlt: string;
  bg: string;
  stripe: string;
  activeTabBg: string;
  activeTabText: string;
  badgeBg: string;
  badgeText: string;
};

const PILLAR_VISUALS: PillarVisual[] = [
  {
    id: 'sholeh',
    code: 'S',
    judul: 'Sholeh',
    tag: '01 · AKHLAK MULIA',
    defaultDesc:
      'Memiliki aqidah yang lurus, tertib melaksanakan ibadah wajib dan sunnah, serta memiliki hafalan Al-Qur\'an sesuai target.',
    studentSrc: '/uploads/pillar-sholeh.webp',
    studentAlt: 'Siswa perwakilan motto Sholeh SMPIT Thoriqul Jannah',
    bg: '#14532D',
    stripe: '#1A6839',
    activeTabBg: '#14532D',
    activeTabText: '#fbf6ec',
    badgeBg: '#e2ad42',
    badgeText: '#221a14',
  },
  {
    id: 'mandiri',
    code: 'M',
    judul: 'Mandiri',
    tag: '02 · TANGGUH & DISIPLIN',
    defaultDesc:
      'Memiliki kecakapan hidup (life skill), disiplin waktu, dan kemampuan melayani diri sendiri dalam aktivitas harian.',
    studentSrc: '/uploads/pillar-mandiri.webp',
    studentAlt: 'Siswi perwakilan motto Mandiri SMPIT Thoriqul Jannah',
    bg: '#1B45B4',
    stripe: '#2555D4',
    activeTabBg: '#1B45B4',
    activeTabText: '#fbf6ec',
    badgeBg: '#e2ad42',
    badgeText: '#221a14',
  },
  {
    id: 'kreatif',
    code: 'K',
    judul: 'Kreatif',
    tag: '03 · INOVATIF BERKARYA',
    defaultDesc:
      'Mampu mengembangkan potensi, berpikir kritis, dan menghasilkan karya inovatif baik akademik maupun non-akademik.',
    studentSrc: '/uploads/pillar-kreatif.webp',
    studentAlt: 'Siswa perwakilan motto Kreatif SMPIT Thoriqul Jannah',
    bg: '#F95700',
    stripe: '#FF7224',
    activeTabBg: '#F95700',
    activeTabText: '#221a14',
    badgeBg: '#221a14',
    badgeText: '#fbf6ec',
  },
  {
    id: 'berprestasi',
    code: 'B',
    judul: 'Berprestasi',
    tag: '04 · JUARA BERDAMPAK',
    defaultDesc:
      'Mampu mencapai standar kompetensi nasional dan siap berkompetisi untuk meraih prestasi terbaik.',
    studentSrc: '/uploads/pillar-berprestasi.webp',
    studentAlt: 'Siswi perwakilan motto Berprestasi SMPIT Thoriqul Jannah',
    bg: '#6D0E1B',
    stripe: '#841524',
    activeTabBg: '#6D0E1B',
    activeTabText: '#fbf6ec',
    badgeBg: '#e2ad42',
    badgeText: '#221a14',
  },
];

const MINI_STRIPES = Array.from({ length: 12 }, (_, idx) => idx);

export const HeroCinematicV2: React.FC<HeroCinematicV2Props> = ({
  schoolName = 'SMPIT Thoriqul Jannah',
  academicYear = 'TA 2026/2027',
  tagline = 'Menumbuhkan keunggulan akademik dengan akar spiritual yang kuat.',
  npsn = '70054289',
  jamOperasional = 'Full Day School, 07.30 - 16.30',
  kuota = 60,
  regionTag = 'Sinjai, Sulawesi Selatan',
  heroImage = '/uploads/hero-courtyard-v1.png',
  heroAlt = 'Siswa SMPIT Thoriqul Jannah melangkah di koridor gerbang pagi sekolah',
  targetLulusan,
}) => {
  const container = useRef<HTMLElement>(null);
  const bgWash = useRef<HTMLDivElement>(null);
  const heroVisual = useRef<HTMLDivElement>(null);
  const spotlightCard = useRef<HTMLDivElement>(null);
  const penArcRef = useRef<SVGPathElement>(null);
  const isFirstRender = useRef(true);

  const [activeId, setActiveId] = useState<PillarVisual['id']>('sholeh');

  const resolvedPillars = useMemo(
    () =>
      PILLAR_VISUALS.map((pillar) => {
        const match = targetLulusan?.find(
          (t) => t.id.toLowerCase() === pillar.id
        );
        const judul = match?.judul?.trim() || pillar.judul;
        return {
          ...pillar,
          judul,
          code: judul.charAt(0).toUpperCase() || pillar.code,
          tag: match?.tag?.trim() || pillar.tag,
          deskripsi: match?.deskripsi?.trim() || pillar.defaultDesc,
          studentSrc: match?.image?.trim() || pillar.studentSrc,
          studentAlt: match?.alt?.trim() || pillar.studentAlt,
        };
      }),
    [targetLulusan]
  );

  const activePillar =
    resolvedPillars.find((p) => p.id === activeId) ?? resolvedPillars[0];
  const dynamicDesc = activePillar.deskripsi;

  const displayBrand = schoolName.replace(/^SMPIT\s+/i, '').trim();
  const brandParts = displayBrand.split(/\s+/);
  const firstWord = brandParts[0] || 'Thoriqul';
  const restWords = brandParts.slice(1).join(' ') || 'Jannah';

  const scrollToSection = useCallback((e: React.MouseEvent<HTMLAnchorElement>, selector: string) => {
    const el = document.querySelector(selector) as HTMLElement | null;
    if (!el) return;
    e.preventDefault();
    const win = window as WindowWithGate;
    if (win.__lenis) {
      win.__lenis.scrollTo(el, { duration: 1.05 });
    } else {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  // Animate spotlight portrait switch cleanly on user tab click
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (!spotlightCard.current) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const studentEl = spotlightCard.current.querySelector('.spotlight-student-img');
    if (studentEl) {
      gsap.fromTo(
        studentEl,
        { y: 18, opacity: 0.25, scale: 0.95 },
        { y: 0, opacity: 1, scale: 1, duration: 0.34, ease: 'power3.out', overwrite: true }
      );
    }
  }, [activeId]);

  useGSAP(
    () => {
      if (!container.current) return;

      const prefersReduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      if (prefersReduced) {
        gsap.set(
          [
            bgWash.current,
            heroVisual.current,
            '.hero-enter',
          ],
          { opacity: 1, y: 0, scale: 1 }
        );
        if (penArcRef.current) {
          gsap.set(penArcRef.current, { strokeDashoffset: 0 });
        }
        return;
      }

      // 1. Entrance synced to GatePageV4's 5.37s door split + 6.4s fallback
      const tl = gsap.timeline({ paused: true });

      gsap.set(bgWash.current, { opacity: 0, scale: 1.03 });
      gsap.set('.hero-enter', { y: 28, opacity: 0 });
      gsap.set(heroVisual.current, { y: 36, opacity: 0, scale: 0.97 });
      if (penArcRef.current) {
        gsap.set(penArcRef.current, { strokeDashoffset: 1 });
      }

      tl.to(
        bgWash.current,
        { opacity: 1, scale: 1, duration: 0.9, ease: 'power2.out' },
        0
      )
        .to(
          '.hero-enter',
          { y: 0, opacity: 1, duration: 0.72, stagger: 0.08, ease: 'power3.out' },
          0.06
        )
        .to(
          heroVisual.current,
          { y: 0, opacity: 1, scale: 1, duration: 0.85, ease: 'power3.out' },
          0.14
        );

      if (penArcRef.current) {
        tl.to(
          penArcRef.current,
          { strokeDashoffset: 0, duration: 0.7, ease: 'power3.out' },
          0.26
        );
      }

      let started = false;
      const playEntrance = () => {
        if (started) return;
        started = true;
        tl.play(0);
      };

      const win = window as WindowWithGate;
      const alreadyDone =
        !win.__gateActive &&
        (win.__gateCompleted ||
          sessionStorage.getItem('hasPreloaded_v4') === 'true');

      let fallbackTimer: number | undefined;
      if (alreadyDone) {
        gsap.delayedCall(0.06, playEntrance);
      } else {
        window.addEventListener('gate:complete', playEntrance, { once: true });
        fallbackTimer = window.setTimeout(playEntrance, 6400);
      }

      // 2. Subtle scrubbed scroll parallax into StoryVisionMission
      const scrollTl = gsap.timeline({
        scrollTrigger: {
          trigger: container.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });

      scrollTl
        .to(bgWash.current, { yPercent: 10, ease: 'none' }, 0)
        .to(heroVisual.current, { yPercent: -12, ease: 'none' }, 0);

      return () => {
        window.removeEventListener('gate:complete', playEntrance);
        if (fallbackTimer !== undefined) {
          window.clearTimeout(fallbackTimer);
        }
      };
    },
    { scope: container }
  );

  return (
    <section
      ref={container}
      data-theme="light"
      className="relative w-full min-h-[100dvh] bg-canvas text-ink overflow-hidden pt-24 md:pt-28 pb-14 md:pb-16 flex flex-col justify-between"
    >
      {/* ── Warm Sunlight Ambient Wash + Bottom Bridge to #visi ── */}
      <div
        ref={bgWash}
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none transform-gpu"
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_65%_26%,rgba(226,173,66,0.22),transparent_72%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_82%,rgba(20,83,45,0.07),transparent_52%)]" />
        <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-pure-surface to-transparent" />
      </div>

      {/* ── Main Asymmetric Split Editorial Grid ── */}
      <div className="relative z-10 max-w-[1380px] w-full mx-auto px-5 sm:px-8 md:px-12 my-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* ── LEFT COLUMN: Identity, Headline, Quote, CTAs, Interactive 4-Motto Bridge ── */}
          <div className="lg:col-span-7 flex flex-col items-start">
            <div className="hero-enter font-body text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] text-[#14532D] mb-3 md:mb-4">
              SMP Islam Terpadu · {academicYear} · {jamOperasional}
            </div>

            <h1 className="hero-enter font-heading font-extrabold text-[clamp(2.85rem,6.4vw,5.75rem)] leading-[0.95] tracking-[-0.035em] text-ink">
              <span className="inline-block mr-3 sm:mr-4">{firstWord}</span>
              <span className="inline-block text-[#14532D]">{restWords}</span>
            </h1>

            <svg
              aria-hidden="true"
              viewBox="0 0 680 26"
              fill="none"
              className="hero-enter w-[210px] sm:w-[320px] md:w-[440px] h-4 mt-2.5 mb-5"
            >
              <path
                ref={penArcRef}
                d="M 10 14 C 210 24, 470 22, 668 9"
                stroke="#e2ad42"
                strokeWidth="5.5"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1 1"
                strokeDashoffset="1"
              />
            </svg>

            <p className="hero-enter font-accent italic text-ink/90 text-[17px] sm:text-xl md:text-[22px] leading-[1.55] max-w-[46ch] border-l-[3px] border-[#e2ad42] pl-4 sm:pl-5 mb-7">
              {tagline}
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="hero-enter flex flex-wrap items-center gap-3.5 sm:gap-4 mb-8">
              <a
                href="#daftar"
                onClick={(e) => scrollToSection(e, '#daftar')}
                className="inline-flex items-center justify-center min-h-[48px] px-6 sm:px-7 py-3 rounded-full bg-[#14532D] text-[#fbf6ec] border border-[#14532D]/20 shadow-[0_10px_24px_rgba(20,83,45,0.22)] hover:shadow-[0_14px_28px_rgba(20,83,45,0.28)] font-heading font-bold text-sm sm:text-base tracking-wide cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#1A6839] active:translate-y-0 focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
              >
                Daftar SPMB {academicYear.replace(/^TA\s+/i, '')}
              </a>

              <a
                href="#visi"
                onClick={(e) => scrollToSection(e, '#visi')}
                className="inline-flex items-center justify-center min-h-[48px] px-6 sm:px-7 py-3 rounded-full bg-card-bg/95 text-ink border border-ink/15 shadow-[0_8px_20px_rgba(34,26,20,0.06)] hover:border-gold/60 font-heading font-bold text-sm sm:text-base tracking-wide cursor-pointer transition-all duration-200 hover:bg-white hover:shadow-[0_10px_24px_rgba(34,26,20,0.1)] focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
              >
                Pelajari Profil
              </a>
            </div>

            {/* Interactive 4-Motto Switcher seamlessly continuing GatePageV4 */}
            <div className="hero-enter w-full max-w-2xl">
              <div
                role="group"
                aria-label="Pilih pilar motto sekolah"
                className="flex flex-wrap gap-2.5 mb-3.5"
              >
                {resolvedPillars.map((pillar) => {
                  const isActive = pillar.id === activeId;
                  return (
                    <button
                      key={pillar.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setActiveId(pillar.id)}
                      style={
                        isActive
                          ? {
                              backgroundColor: pillar.activeTabBg,
                              color: pillar.activeTabText,
                            }
                          : undefined
                      }
                      className={`min-h-[44px] px-4 py-2 rounded-full border font-heading font-bold text-xs sm:text-sm tracking-wide cursor-pointer inline-flex items-center gap-2 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2 ${
                        isActive
                          ? 'border-transparent shadow-[0_8px_20px_rgba(34,26,20,0.16)] -translate-y-0.5'
                          : 'bg-card-bg/95 text-ink border-ink/15 hover:border-gold/60 hover:bg-white shadow-[0_4px_12px_rgba(34,26,20,0.05)]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          backgroundColor: isActive
                            ? pillar.id === 'kreatif'
                              ? '#221a14'
                              : '#e2ad42'
                            : pillar.bg,
                        }}
                        className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                      />
                      <span>
                        {pillar.code} · {pillar.judul}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Authentic description card from data.json targetLulusan */}
              <div className="bg-card-bg/95 border border-ink/12 rounded-2xl p-4 sm:px-5 sm:py-4 shadow-[0_12px_32px_rgba(34,26,20,0.07)]">
                <div className="flex items-center gap-2.5 mb-1.5">
                  <span
                    style={{ backgroundColor: activePillar.bg }}
                    aria-hidden="true"
                    className="w-3 h-3 rounded-[3px] border border-ink/20 shrink-0"
                  />
                  <span className="font-body text-[11px] font-bold uppercase tracking-[0.16em] text-ink/75">
                    {activePillar.tag}
                  </span>
                </div>
                <p className="font-body text-sm sm:text-[15px] leading-relaxed text-ink/90">
                  {dynamicDesc}
                </p>
              </div>
            </div>
          </div>

          {/* ── RIGHT COLUMN: Courtyard Architecture Frame + Seamless Student Spotlight Card ── */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div
              ref={heroVisual}
              className="relative w-full max-w-[460px] lg:max-w-[500px] pb-12 sm:pb-8 lg:pb-4"
            >
              {/* Main School Courtyard Visual */}
              <div className="relative aspect-[16/11] sm:aspect-[4/4.2] w-full rounded-3xl overflow-hidden border border-ink/15 ring-1 ring-gold/25 bg-card-bg shadow-[0_24px_56px_rgba(34,26,20,0.14)]">
                <Image
                  src={heroImage || '/uploads/hero-courtyard-v1.png'}
                  alt={heroAlt}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  className="object-cover object-[72%_center]"
                />

                <div className="absolute top-3.5 right-3.5 bg-card-bg/95 border border-ink/15 rounded-full px-3.5 py-1.5 shadow-[0_8px_20px_rgba(34,26,20,0.14)]">
                  <span className="font-body font-bold text-[10px] sm:text-xs uppercase tracking-[0.14em] text-ink">
                    Kuota {kuota} Siswa · NPSN {npsn}
                  </span>
                </div>
              </div>

              {/* Seamless Student Spotlight Card synchronized with active motto */}
              <div
                ref={spotlightCard}
                style={{ backgroundColor: activePillar.bg }}
                className="absolute left-3 bottom-0 sm:left-4 lg:-left-6 lg:bottom-2 w-[154px] sm:w-[178px] lg:w-[196px] h-[196px] sm:h-[224px] lg:h-[248px] rounded-2xl border border-white/25 ring-1 ring-ink/10 shadow-[0_20px_44px_rgba(34,26,20,0.22)] overflow-hidden flex flex-col items-center justify-end transition-colors duration-300"
              >
                {/* Matching GatePageV4 diagonal stripe backdrop */}
                <div
                  aria-hidden="true"
                  className="absolute -inset-24 flex gap-5 -rotate-12 pointer-events-none"
                >
                  {MINI_STRIPES.map((s) => (
                    <div
                      key={s}
                      style={{ backgroundColor: activePillar.stripe }}
                      className="w-5 h-[180%] shrink-0 opacity-75"
                    />
                  ))}
                </div>

                <div
                  style={{
                    backgroundColor: activePillar.badgeBg,
                    color: activePillar.badgeText,
                  }}
                  className="absolute top-2.5 left-2.5 right-2.5 z-20 rounded-full border border-ink/15 shadow-[0_4px_12px_rgba(34,26,20,0.12)] px-2.5 py-1 text-center font-body font-bold text-[10px] tracking-[0.14em] uppercase"
                >
                  {activePillar.tag}
                </div>

                <div
                  style={{
                    WebkitMaskImage:
                      'linear-gradient(to bottom, black 78%, transparent 100%)',
                    maskImage:
                      'linear-gradient(to bottom, black 78%, transparent 100%)',
                  }}
                  className="spotlight-student-img relative z-10 w-full h-[80%] flex items-end justify-center overflow-hidden will-change-transform"
                >
                  <Image
                    key={activePillar.id}
                    src={activePillar.studentSrc}
                    alt={activePillar.studentAlt}
                    fill
                    priority
                    sizes="(max-width: 1024px) 180px, 200px"
                    className="object-contain object-bottom px-2"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Bottom Grounded Footer Strip inside Hero ── */}
      <div className="hero-enter relative z-10 max-w-[1380px] w-full mx-auto px-5 sm:px-8 md:px-12 mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-ink/10 pt-5">
        <div className="font-body text-xs uppercase tracking-[0.18em] text-muted-fg font-semibold">
          Yayasan Atthoriqul Aljannah · {regionTag}
        </div>
        <a
          href="#visi"
          onClick={(e) => scrollToSection(e, '#visi')}
          className="font-body text-xs uppercase tracking-[0.2em] font-bold text-[#14532D] hover:underline focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
        >
          Jelajahi Target Lulusan
        </a>
      </div>
    </section>
  );
};
