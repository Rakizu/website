'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Image from 'next/image';
import { IslamicPattern } from '@/components/ui/IslamicPattern';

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

type PillarEditorial = {
  id: 'sholeh' | 'mandiri' | 'kreatif' | 'berprestasi';
  judul: string;
  tag: string;
  defaultDesc: string;
  accentBar: string;
  textAccent: string;
};

const stripOrdinalPrefix = (value?: string): string =>
  value ? value.replace(/^\s*\d{1,2}\s*[·.\-/:]\s*/, '').trim() : '';

const PILLARS: PillarEditorial[] = [
  {
    id: 'sholeh',
    judul: 'Sholeh',
    tag: 'BERAKHLAK MULIA',
    defaultDesc:
      "Memiliki akidah yang lurus, tertib menjalankan ibadah wajib dan sunnah, serta mencapai target hafalan Al-Qur'an.",
    accentBar: '#14532D',
    textAccent: '#14532D',
  },
  {
    id: 'mandiri',
    judul: 'Mandiri',
    tag: 'DISIPLIN & TERAMPIL',
    defaultDesc:
      'Terlatih dalam kecakapan hidup, disiplin mengatur waktu, dan mampu mengurus kebutuhan diri sendiri dalam keseharian.',
    accentBar: '#0B1E4D',
    textAccent: '#0B1E4D',
  },
  {
    id: 'kreatif',
    judul: 'Kreatif',
    tag: 'AKTIF BERKARYA',
    defaultDesc:
      'Mampu mengembangkan potensi diri, berpikir kritis, dan menghasilkan karya bermanfaat di bidang akademik maupun non-akademik.',
    accentBar: '#F95700',
    textAccent: '#B83B00',
  },
  {
    id: 'berprestasi',
    judul: 'Berprestasi',
    tag: 'BERDAYA SAING',
    defaultDesc:
      'Memenuhi standar kompetensi nasional serta siap berkompetisi untuk meraih prestasi terbaik.',
    accentBar: '#6D0E1B',
    textAccent: '#6D0E1B',
  },
];

export const HeroCinematicV2: React.FC<HeroCinematicV2Props> = ({
  schoolName = 'SMP IT Thoriqul Jannah',
  academicYear = 'TA 2026/2027',
  tagline = 'Mencetak Generasi Sholeh, Mandiri, Kreatif, dan Berprestasi',
  npsn = '70054289',
  jamOperasional = 'Full Day School, 07.30 – 16.30',
  kuota = 60,
  regionTag = 'Sinjai Utara, Sulawesi Selatan',
  heroImage = '/uploads/hero-courtyard-v1.png',
  heroAlt = 'Siswa SMP IT Thoriqul Jannah melangkah di koridor gerbang pagi sekolah',
  targetLulusan,
}) => {
  const container = useRef<HTMLElement>(null);
  const bgWash = useRef<HTMLDivElement>(null);
  const heroVisual = useRef<HTMLDivElement>(null);
  const copyBlock = useRef<HTMLParagraphElement>(null);
  const isFirstRender = useRef(true);

  const [activeId, setActiveId] = useState<PillarEditorial['id']>('sholeh');

  const resolvedPillars = useMemo(
    () =>
      PILLARS.map((pillar) => {
        const match = targetLulusan?.find(
          (t) => t.id.toLowerCase() === pillar.id
        );
        const judul = match?.judul?.trim() || pillar.judul;
        return {
          ...pillar,
          judul,
          tag: stripOrdinalPrefix(match?.tag) || pillar.tag,
          deskripsi: match?.deskripsi?.trim() || pillar.defaultDesc,
        };
      }),
    [targetLulusan]
  );

  const activePillar =
    resolvedPillars.find((p) => p.id === activeId) ?? resolvedPillars[0];

  const displayBrand = schoolName.replace(/^SMP\s*IT\s+/i, '').trim();
  const brandParts = displayBrand.split(/\s+/);
  const firstWord = brandParts[0] || 'Thoriqul';
  const restWords = brandParts.slice(1).join(' ') || 'Jannah';
  const cleanTagline = tagline.endsWith('.') ? tagline : `${tagline}.`;

  const triggerCurtain = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      e.preventDefault();
      window.dispatchEvent(
        new CustomEvent('navigate-curtain', { detail: { href, isRoute: false } })
      );
    },
    []
  );

  const scrollToSection = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, selector: string) => {
      const el = document.querySelector(selector) as HTMLElement | null;
      if (!el) return;
      e.preventDefault();
      const win = window as WindowWithGate;
      if (win.__lenis) {
        win.__lenis.scrollTo(el, { duration: 1.05 });
      } else {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    []
  );

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (!copyBlock.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    gsap.fromTo(
      copyBlock.current,
      { opacity: 0.35, y: 6 },
      { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out', overwrite: true }
    );
  }, [activeId]);

  useGSAP(
    () => {
      if (!container.current) return;

      const prefersReduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      const win = window as WindowWithGate;
      let hasCachedGate = document.documentElement.classList.contains('tj-gate-skip');
      if (!hasCachedGate) {
        try {
          const ts = Number(localStorage.getItem('hasPreloaded_ts_v4') || '0');
          hasCachedGate =
            sessionStorage.getItem('hasPreloaded_v4') === 'true' ||
            (ts > 0 && Date.now() - ts < 43200000);
        } catch {
          hasCachedGate = false;
        }
      }
      const alreadyDone = Boolean(hasCachedGate || (!win.__gateActive && win.__gateCompleted));

      if (prefersReduced || alreadyDone) {
        gsap.set(
          [bgWash.current, heroVisual.current, '.hero-enter', '.hero-courtyard-dolly'],
          {
            opacity: 1,
            y: 0,
            scale: 1,
          }
        );
      } else {
        const tl = gsap.timeline({ paused: true });

        gsap.set(bgWash.current, { opacity: 0 });
        gsap.set('.hero-enter', { y: 18, opacity: 0 });
        gsap.set(heroVisual.current, { y: 20, opacity: 0 });
        gsap.set('.hero-courtyard-dolly', { scale: 1.05, transformOrigin: 'center center' });

        tl.to(bgWash.current, { opacity: 1, duration: 0.55, ease: 'power2.out' }, 0)
          .to(
            '.hero-enter',
            { y: 0, opacity: 1, duration: 0.52, stagger: 0.05, ease: 'power3.out' },
            0.03
          )
          .to(
            heroVisual.current,
            { y: 0, opacity: 1, duration: 0.58, ease: 'power3.out' },
            0.06
          )
          .to(
            '.hero-courtyard-dolly',
            { scale: 1, duration: 0.72, ease: 'power3.out' },
            0.06
          );

        let started = false;
        const playEntrance = () => {
          if (started) return;
          started = true;
          tl.play(0);
        };

        let fallbackTimer: number | undefined;
        let hasGateCompleted = false;

        const clearFallback = () => {
          if (fallbackTimer !== undefined) {
            window.clearTimeout(fallbackTimer);
            fallbackTimer = undefined;
          }
        };

        const handleGateStarted = () => {
          if (hasGateCompleted) return;
          clearFallback();
          fallbackTimer = window.setTimeout(playEntrance, 5800);
        };

        const handleGateComplete = () => {
          hasGateCompleted = true;
          window.removeEventListener('gate:started', handleGateStarted);
          clearFallback();
          playEntrance();
        };

        window.addEventListener('gate:complete', handleGateComplete, { once: true });
        window.addEventListener('gate:started', handleGateStarted, { once: true });
        fallbackTimer = window.setTimeout(playEntrance, 7000);

        const scrollTl = gsap.timeline({
          scrollTrigger: {
            trigger: container.current,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });

        scrollTl
          .to(bgWash.current, { yPercent: 8, ease: 'none' }, 0)
          .to(heroVisual.current, { yPercent: -10, ease: 'none' }, 0);

        return () => {
          window.removeEventListener('gate:complete', handleGateComplete);
          window.removeEventListener('gate:started', handleGateStarted);
          clearFallback();
        };
      }

      if (prefersReduced) {
        return;
      }

      // Parallax halus menuju #visi saat discroll (unjammed immediate render path)
      const scrollTl = gsap.timeline({
        scrollTrigger: {
          trigger: container.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });

      scrollTl
        .to(bgWash.current, { yPercent: 8, ease: 'none' }, 0)
        .to(heroVisual.current, { yPercent: -10, ease: 'none' }, 0);
    },
    { scope: container }
  );

  return (
    <section
      ref={container}
      data-theme="light"
      className="relative w-full bg-canvas text-ink overflow-hidden pt-24 sm:pt-28 lg:pt-32 pb-14 lg:pb-16 lg:min-h-[100dvh] lg:flex lg:flex-col lg:justify-center"
    >
      {/* Pancaran gading lembut tunggal & gradasi transisi ke #visi */}
      <div
        ref={bgWash}
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none transform-gpu"
      >
        <div className="absolute inset-0 bg-[radial-gradient(65%_50%_at_72%_24%,rgba(199,154,69,0.10),transparent_72%)]" />
        <IslamicPattern color="#0B1E4D" opacity={0.058} vignette="radial-soft" />
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-pure-surface to-transparent" />
      </div>

      <div className="relative z-10 max-w-[1360px] w-full mx-auto px-5 sm:px-8 md:px-12 lg:px-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 md:gap-12 lg:gap-14 items-center">
          {/* ── KOLOM KIRI: Tajuk Editorial, Prosa, Aksi & Indeks 4 Pilar ── */}
          <div className="lg:col-span-7 flex flex-col items-start">
            <div className="hero-enter w-full border-b border-ink/12 pb-3 mb-7 flex flex-wrap items-center justify-between gap-2 font-body text-sm tracking-[0.08em] text-muted-fg">
              <span>SMP Islam Terpadu</span>
              <span className="tabular-nums">
                {academicYear} · {regionTag}
              </span>
            </div>

            <h1 className="hero-enter font-heading font-bold text-[clamp(2.65rem,5.4vw,4.9rem)] leading-[1.0] tracking-[-0.03em] text-ink">
              {firstWord}{' '}
              <span className="font-accent italic font-semibold text-royale">
                {restWords}
              </span>
            </h1>

            <p className="hero-enter mt-5 font-accent italic text-ink/85 text-lg sm:text-xl md:text-[22px] leading-[1.6] max-w-[44ch]">
              {cleanTagline}
            </p>

            {/* Aksi primer arsitektural dan tautan profil editorial */}
            <div className="hero-enter mt-8 flex flex-wrap items-center gap-6">
              <a
                href="#daftar"
                onClick={(e) => triggerCurtain(e, '#daftar')}
                className="group relative overflow-hidden inline-flex items-center justify-center min-h-[48px] px-7 py-3.5 rounded-sm bg-ink text-cream font-heading font-semibold text-sm sm:text-[15px] uppercase tracking-[0.14em] cursor-pointer transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
              >
                <span className="relative z-10">
                  Daftar SPMB {academicYear.replace(/^TA\s+/i, '')}
                </span>
                <span
                  aria-hidden="true"
                  className="absolute inset-0 bg-navy translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)]"
                />
              </a>

              <a
                href="#visi"
                onClick={(e) => scrollToSection(e, '#visi')}
                className="group inline-flex items-center gap-3 min-h-[44px] py-2 font-heading font-semibold text-sm sm:text-[15px] uppercase tracking-[0.12em] text-ink/85 hover:text-ink cursor-pointer transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
              >
                <span>Pelajari Profil</span>
                <span
                  aria-hidden="true"
                  className="w-8 h-px bg-gold origin-left transition-transform duration-300 group-hover:scale-x-150"
                />
              </a>
            </div>

            {/* Tab Pilar Lulusan Editorial Tanpa Penomoran */}
            <div className="hero-enter mt-10 md:mt-12 pt-6 border-t border-ink/12 w-full">
              <div
                role="group"
                aria-label="Target lulusan SMP IT Thoriqul Jannah"
                className="grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-2 border-b border-ink/12"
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
                        isActive ? { borderBottomColor: pillar.accentBar } : undefined
                      }
                      className={`min-h-[44px] pb-3 text-left flex items-center border-b-2 cursor-pointer transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2 ${
                        isActive
                          ? 'text-ink'
                          : 'border-transparent text-muted-fg hover:text-ink hover:border-ink/20'
                      }`}
                    >
                      <span
                        className={`text-[15px] sm:text-base ${
                          isActive
                            ? 'font-heading font-bold text-ink'
                            : 'font-heading font-medium'
                        }`}
                      >
                        {pillar.judul}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 min-h-[82px]">
                <div
                  style={{ color: activePillar.textAccent }}
                  className="font-body text-[13px] sm:text-sm font-semibold uppercase tracking-[0.14em]"
                >
                  {activePillar.tag}
                </div>
                <p
                  ref={copyBlock}
                  className="mt-1.5 font-body text-[15px] sm:text-base leading-[1.65] text-ink/85 max-w-[56ch]"
                >
                  {activePillar.deskripsi}
                </p>
              </div>
            </div>
          </div>

          {/* ── KOLOM KANAN: Fotografi Arsitektur Sekolah Utuh & Keterangan Tipografis ── */}
          <div className="lg:col-span-5 flex flex-col">
            <div ref={heroVisual} className="relative w-full">
              <div className="relative aspect-[4/3] sm:aspect-[16/10] lg:aspect-[4/5] w-full overflow-hidden rounded-sm border border-ink/10 bg-card-bg shadow-[0_28px_72px_-24px_rgba(9,18,41,0.16)]">
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent z-10 pointer-events-none"
                />
                <div className="hero-courtyard-dolly relative w-full h-full will-change-transform">
                  <Image
                    src={heroImage || '/uploads/hero-courtyard-v1.png'}
                    alt={heroAlt}
                    fill
                    priority
                    fetchPriority="high"
                    sizes="(max-width: 1024px) 100vw, 42vw"
                    className="object-cover object-[72%_center]"
                  />
                </div>
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-ink/15 to-transparent pointer-events-none"
                />
              </div>

              <div className="mt-3.5 pt-3 border-t border-ink/10 flex flex-wrap items-center justify-between gap-2 font-body text-sm text-muted-fg tabular-nums">
                <span>{jamOperasional}</span>
                <span>
                  Kuota {kuota} Siswa · NPSN {npsn}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
