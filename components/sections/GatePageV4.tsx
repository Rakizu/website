'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Image from 'next/image';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const STORAGE_KEY = 'hasPreloaded_v4';

function subscribePreload(callback: () => void) {
  window.addEventListener('storage', callback);
  return () => window.removeEventListener('storage', callback);
}

function getPreloadSnapshot() {
  return sessionStorage.getItem(STORAGE_KEY) === 'true';
}

function getPreloadServerSnapshot() {
  return false;
}

type WindowWithGate = Window & {
  __lenis?: { stop: () => void; start: () => void; resize: () => void };
  __gateActive?: boolean;
  __gateCompleted?: boolean;
};

export interface GatePillarInput {
  id: string;
  judul: string;
  tag?: string;
  image?: string;
  alt?: string;
}

export interface GatePageV4Props {
  schoolName?: string;
  eyebrowText?: string;
  showProgressBar?: boolean;
  npsn?: string;
  address?: string;
  regionTag?: string;
  academicYear?: string;
  pillars?: GatePillarInput[];
  logoSrc?: string;
  /** Digunakan oleh halaman uji (/test-gate) untuk memutar ulang gerbang tanpa cache sesi */
  ignoreSessionCache?: boolean;
  onComplete?: () => void;
}

type BeatItem = {
  id: string;
  letter: string;
  word: string;
  tag: string;
  studentSrc: string;
  studentAlt: string;
  bg: string;
  stripe: string;
  letterColor: string;
  letterShadow: string;
  badgeBg: string;
  badgeText: string;
  wordColor: string;
  isItalic?: boolean;
  tiltDeg: number;
};

const BEATS: BeatItem[] = [
  {
    id: 'sholeh',
    letter: 'S',
    word: 'Sholeh',
    tag: '01 · AKHLAK MULIA',
    studentSrc: '/uploads/pillar-sholeh.webp',
    studentAlt: 'Siswa perwakilan motto Sholeh',
    bg: '#14532D', // Hijau Archer
    stripe: '#1A6839',
    letterColor: '#fbf6ec',
    letterShadow: '#221a14',
    badgeBg: '#e2ad42',
    badgeText: '#221a14',
    wordColor: '#14532D',
    tiltDeg: -2,
  },
  {
    id: 'mandiri',
    letter: 'M',
    word: 'Mandiri',
    tag: '02 · TANGGUH & DISIPLIN',
    studentSrc: '/uploads/pillar-mandiri.webp',
    studentAlt: 'Siswi perwakilan motto Mandiri',
    bg: '#1B45B4', // Blue Royale
    stripe: '#2555D4',
    letterColor: '#fbf6ec',
    letterShadow: '#221a14',
    badgeBg: '#e2ad42',
    badgeText: '#221a14',
    wordColor: '#1B45B4',
    isItalic: true,
    tiltDeg: 2,
  },
  {
    id: 'kreatif',
    letter: 'K',
    word: 'Kreatif',
    tag: '03 · INOVATIF BERKARYA',
    studentSrc: '/uploads/pillar-kreatif.webp',
    studentAlt: 'Siswa perwakilan motto Kreatif',
    bg: '#F95700', // Orange Electric
    stripe: '#FF7224',
    letterColor: '#fbf6ec',
    letterShadow: '#221a14',
    badgeBg: '#221a14',
    badgeText: '#fbf6ec',
    wordColor: '#C2410C',
    tiltDeg: -2.2,
  },
  {
    id: 'berprestasi',
    letter: 'B',
    word: 'Berprestasi',
    tag: '04 · JUARA BERDAMPAK',
    studentSrc: '/uploads/pillar-berprestasi.webp',
    studentAlt: 'Siswi perwakilan motto Berprestasi',
    bg: '#6D0E1B', // Maroon Kerajaan
    stripe: '#841524',
    letterColor: '#e2ad42',
    letterShadow: '#221a14',
    badgeBg: '#e2ad42',
    badgeText: '#221a14',
    wordColor: '#6D0E1B',
    tiltDeg: 1.8,
  },
];

const POP_BURSTS = [
  { x: -120, y: -96, size: 14, color: '#e2ad42', circle: true },
  { x: 128, y: -90, size: 12, color: '#fbf6ec', circle: false },
  { x: -128, y: 92, size: 12, color: '#221a14', circle: false },
  { x: 122, y: 96, size: 14, color: '#e2ad42', circle: true },
];

const STRIPE_COUNT = Array.from({ length: 18 }, (_, idx) => idx);

/**
 * GatePageV4 - Koreografi pembuka Blend S OP ergonomis (5,70 detik)
 *
 * - Step 1 (0.00s-2.80s): S (Hijau Archer), M (Blue Royale), K (Orange Electric), B (Maroon Kerajaan)
 * - Step 2 (2.80s-4.15s): 4 kolom sejajar bersatu dengan cutout siswa perwakilan per motto
 * - Step 3 (4.15s-5.30s): Finale identitas SMPIT Thoriqul Jannah + crest + eyebrow + NPSN resmi
 * - Step 4 (5.30s-5.70s): Tirai pintu terbuka mulus & memicu 'gate:complete' pada 5,33s
 */
export const GatePageV4: React.FC<GatePageV4Props> = ({
  schoolName = 'SMPIT Thoriqul Jannah',
  eyebrowText = 'MEMBANGUN GENERASI',
  showProgressBar = true,
  npsn = '70054289',
  address = 'Jl. Lamatti, Sinjai Utara',
  regionTag = 'Sulawesi Selatan',
  academicYear = 'TA 2026/2027',
  pillars,
  logoSrc = '/uploads/school-logo.png',
  ignoreSessionCache = false,
  onComplete,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const hasExitedRef = useRef(false);

  const resolvedBeats = useMemo(
    () =>
      BEATS.map((beat) => {
        const match = pillars?.find((item) => item.id.toLowerCase() === beat.id);
        const word = match?.judul?.trim() || beat.word;
        return {
          ...beat,
          word,
          letter: word.charAt(0).toUpperCase() || beat.letter,
          tag: match?.tag?.trim() || beat.tag,
          studentSrc: match?.image?.trim() || beat.studentSrc,
          studentAlt: match?.alt?.trim() || beat.studentAlt,
        };
      }),
    [pillars]
  );

  const alreadyPreloaded = useSyncExternalStore(
    subscribePreload,
    getPreloadSnapshot,
    getPreloadServerSnapshot
  );
  const [completedNow, setCompletedNow] = useState(false);

  const isCompleted = (!ignoreSessionCache && alreadyPreloaded) || completedNow;

  const finishGate = useCallback(() => {
    const win = window as WindowWithGate;
    if (!ignoreSessionCache) {
      sessionStorage.setItem(STORAGE_KEY, 'true');
    }
    win.__gateActive = false;
    win.__gateCompleted = true;
    document.body.style.overflow = '';
    setCompletedNow(true);
    onComplete?.();

    requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      win.__lenis?.resize();
      win.__lenis?.start();
    });
  }, [ignoreSessionCache, onComplete]);

  const dispatchGateOpening = useCallback(() => {
    const win = window as WindowWithGate;
    win.__gateCompleted = true;
    window.dispatchEvent(new CustomEvent('gate:complete'));
  }, []);

  useEffect(() => {
    const win = window as WindowWithGate;
    if (isCompleted) {
      win.__gateActive = false;
      win.__gateCompleted = true;
      return;
    }

    win.__gateActive = true;
    win.__gateCompleted = false;
    document.body.style.overflow = 'hidden';
    win.__lenis?.stop();

    return () => {
      document.body.style.overflow = '';
      win.__lenis?.start();
    };
  }, [isCompleted]);

  const skipGate = useCallback(() => {
    if (hasExitedRef.current || isCompleted || !containerRef.current) return;
    hasExitedRef.current = true;

    timelineRef.current?.kill();
    dispatchGateOpening();

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (prefersReduced) {
      gsap.to(containerRef.current, {
        opacity: 0,
        duration: 0.22,
        ease: 'power2.out',
        onComplete: finishGate,
      });
      return;
    }

    const skipTl = gsap.timeline({ onComplete: finishGate });
    skipTl
      .to(
        '.gate-stage, .gate-skip-btn, .gate-progress-track, .gate-hud-top',
        { opacity: 0, y: -16, duration: 0.22, ease: 'power2.in' },
        0
      )
      .set('.gate-seam', { opacity: 1 }, 0.04)
      .to(
        '.gate-door-left',
        { xPercent: -104, duration: 0.5, ease: 'power3.inOut' },
        0.1
      )
      .to(
        '.gate-door-right',
        { xPercent: 104, duration: 0.5, ease: 'power3.inOut' },
        0.1
      );
  }, [dispatchGateOpening, finishGate, isCompleted]);

  useEffect(() => {
    if (isCompleted) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        skipGate();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCompleted, skipGate]);

  useGSAP(
    () => {
      if (isCompleted || !containerRef.current) return;

      const win = window as WindowWithGate;
      win.__gateActive = true;
      win.__gateCompleted = false;

      const prefersReduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      if (prefersReduced) {
        dispatchGateOpening();
        const reducedTl = gsap.timeline({ onComplete: finishGate });
        reducedTl
          .set('.gate-stage', { opacity: 1 })
          .set('.gate-beats-layer, .gate-quartet-layer', { opacity: 0 })
          .set('.gate-beat-6', { opacity: 1, scale: 1 })
          .to(containerRef.current, {
            opacity: 0,
            duration: 0.24,
            delay: 0.16,
            ease: 'power2.out',
          });
        timelineRef.current = reducedTl;
        return;
      }

      const mm = gsap.matchMedia();

      mm.add(
        {
          isDesktop: '(min-width: 768px)',
          isMobile: '(max-width: 767px)',
        },
        (context) => {
          const isMobile = Boolean(context.conditions?.isMobile);
          const sparkScale = isMobile ? 0.92 : 1.35;

          // ── Initial States (GPU transform + opacity + SVG strokeDashoffset only) ──
          gsap.set('.gate-stage, .gate-beats-layer', { opacity: 1, y: 0 });
          gsap.set('.gate-hud-top', { opacity: 0, y: -10 });
          gsap.set('.gate-skip-btn', { opacity: 0, y: 12 });
          gsap.set('.gate-seam', { opacity: 0 });
          gsap.set('.gate-door-left, .gate-door-right', { xPercent: 0 });
          gsap.set('.gate-progress-track', { opacity: 1, y: 0 });
          gsap.set('.gate-progress-bar', { scaleX: 0, transformOrigin: 'left center' });

          // Step 1: Individual Beats
          gsap.set('.gate-beat-1', { xPercent: 0, yPercent: 0, opacity: 1 });
          gsap.set('.gate-beat-2', { xPercent: 104, opacity: 1 });
          gsap.set('.gate-beat-3', { yPercent: 104, opacity: 1 });
          gsap.set('.gate-beat-4', { xPercent: -104, opacity: 1 });

          gsap.set('.gate-beat-ring', { rotation: -20, scale: 0.72, transformOrigin: 'center center' });
          gsap.set('.gate-b1-letter, .gate-b2-letter, .gate-b3-letter, .gate-b4-letter', {
            scale: 0.34,
            rotation: -12,
            opacity: 0,
          });
          gsap.set('.gate-b1-card, .gate-b2-card, .gate-b3-card, .gate-b4-card', {
            y: 44,
            scale: 0.78,
            opacity: 0,
          });
          gsap.set('.gate-pop-burst', { x: 0, y: 0, scale: 0, opacity: 0 });
          gsap.set('.gate-stripes-track', { x: 0 });

          // Step 2: Quartet Sejajar + Student Cutouts
          gsap.set('.gate-quartet-layer', { opacity: 0 });
          gsap.set('.gate-q-0', isMobile ? { xPercent: -104 } : { yPercent: -104 });
          gsap.set('.gate-q-1', isMobile ? { xPercent: 104 } : { yPercent: 104 });
          gsap.set('.gate-q-2', isMobile ? { xPercent: -104 } : { yPercent: -104 });
          gsap.set('.gate-q-3', isMobile ? { xPercent: 104 } : { yPercent: 104 });
          gsap.set('.gate-q-student', { y: 48, scale: 0.94, opacity: 0 });
          gsap.set('.gate-q-badge', { scale: 0.78, opacity: 0 });

          // Step 3: Finale School Identity Lockup
          gsap.set('.gate-beat-6', { scale: 0.86, opacity: 0 });
          gsap.set('.gate-crest-medallion', { scale: 0.4, opacity: 0 });
          gsap.set('.gate-climax-ring', { rotation: 0, scale: 0.6, opacity: 0 });
          gsap.set('.gate-eyebrow-motto', { y: 20, opacity: 0 });
          gsap.set('.gate-eyebrow', { y: 18, opacity: 0 });
          gsap.set('.gate-title-1, .gate-title-2', { y: 58, scale: 0.9, opacity: 0 });
          gsap.set('.gate-pen-arc', { strokeDashoffset: 1 });
          gsap.set('.gate-meta-pill', { y: 20, scale: 0.94, opacity: 0 });

          const tl = gsap.timeline({
            onComplete: () => {
              if (!hasExitedRef.current) {
                hasExitedRef.current = true;
                finishGate();
              }
            },
          });
          timelineRef.current = tl;

          if (showProgressBar) {
            tl.to(
              '.gate-progress-bar',
              { scaleX: 1, duration: 5.3, ease: 'none' },
              0
            );
          }

          tl.to(
            '.gate-hud-top, .gate-skip-btn',
            { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out' },
            0.06
          )
            .to(
              '.gate-stripes-track',
              { x: 140, duration: 4.3, ease: 'none' },
              0
            )
            // ── BEAT 1: S · Sholeh - Hijau Archer (0.00s -> 0.70s) ──
            .to(
              '.gate-b1-letter',
              { scale: 1, rotation: -3, opacity: 1, duration: 0.3, ease: 'back.out(2.1)' },
              0
            )
            .to(
              '.gate-b1-card',
              { y: 0, scale: 1, rotation: -2, opacity: 1, duration: 0.3, ease: 'back.out(1.8)' },
              0.06
            )
            .to(
              '.gate-beat-1 .gate-beat-ring',
              { rotation: 40, scale: 1, duration: 0.52, ease: 'power2.out' },
              0
            )
            // ── BEAT 2: M · Mandiri - Blue Royale (0.70s -> 1.40s) ──
            .to(
              '.gate-beat-2',
              { xPercent: 0, duration: 0.18, ease: 'power3.out' },
              0.7
            )
            .to(
              '.gate-b2-letter',
              { scale: 1, rotation: 3, opacity: 1, duration: 0.3, ease: 'back.out(2.1)' },
              0.75
            )
            .to(
              '.gate-b2-card',
              { y: 0, scale: 1, rotation: 2, opacity: 1, duration: 0.3, ease: 'back.out(1.8)' },
              0.8
            )
            .to(
              '.gate-beat-2 .gate-beat-ring',
              { rotation: 50, scale: 1, duration: 0.52, ease: 'power2.out' },
              0.72
            )
            // ── BEAT 3: K · Kreatif - Orange Electric (1.40s -> 2.10s) ──
            .to(
              '.gate-beat-3',
              { yPercent: 0, duration: 0.18, ease: 'power3.out' },
              1.4
            )
            .to(
              '.gate-b3-letter',
              { scale: 1, rotation: -3, opacity: 1, duration: 0.3, ease: 'back.out(2.1)' },
              1.45
            )
            .to(
              '.gate-b3-card',
              { y: 0, scale: 1, rotation: -2.2, opacity: 1, duration: 0.3, ease: 'back.out(1.8)' },
              1.5
            )
            .to(
              '.gate-beat-3 .gate-beat-ring',
              { rotation: 60, scale: 1, duration: 0.52, ease: 'power2.out' },
              1.42
            );

          POP_BURSTS.forEach((sp, i) => {
            tl.to(
              `.gate-pop-${i}`,
              {
                x: sp.x * sparkScale,
                y: sp.y * sparkScale,
                scale: 1,
                rotation: 110,
                opacity: 1,
                duration: 0.28,
                ease: 'power3.out',
              },
              1.48
            );
          });

          // ── BEAT 4: B · Berprestasi - Maroon Kerajaan (2.10s -> 2.80s) ──
          tl.to(
            '.gate-beat-4',
            { xPercent: 0, duration: 0.18, ease: 'power3.out' },
            2.1
          )
            .to(
              '.gate-b4-letter',
              { scale: 1, rotation: 2, opacity: 1, duration: 0.3, ease: 'back.out(2.1)' },
              2.15
            )
            .to(
              '.gate-b4-card',
              { y: 0, scale: 1, rotation: 1.8, opacity: 1, duration: 0.3, ease: 'back.out(1.8)' },
              2.2
            )
            .to(
              '.gate-beat-4 .gate-beat-ring',
              { rotation: 70, scale: 1, duration: 0.52, ease: 'power2.out' },
              2.12
            )
            // ── STEP 2: Konvergensi 4 Motto Sejajar + Siswa Seamless (2.80s -> 4.15s) ──
            .set('.gate-quartet-layer', { opacity: 1 }, 2.78)
            .to('.gate-q-0', { xPercent: 0, yPercent: 0, duration: 0.18, ease: 'power3.out' }, 2.8)
            .to('.gate-q-1', { xPercent: 0, yPercent: 0, duration: 0.18, ease: 'power3.out' }, 2.85)
            .to('.gate-q-2', { xPercent: 0, yPercent: 0, duration: 0.18, ease: 'power3.out' }, 2.9)
            .to('.gate-q-3', { xPercent: 0, yPercent: 0, duration: 0.18, ease: 'power3.out' }, 2.95)
            .set('.gate-beats-layer', { opacity: 0 }, 3.16)
            .to(
              '.gate-q-student',
              { y: 0, scale: 1, opacity: 1, duration: 0.36, stagger: 0.05, ease: 'back.out(1.35)' },
              2.88
            )
            .to(
              '.gate-q-badge',
              { scale: 1, opacity: 1, duration: 0.28, stagger: 0.05, ease: 'back.out(1.9)' },
              2.96
            )
            // ── STEP 3: Finale Lockup SMPIT Thoriqul Jannah (4.15s -> 5.30s) ──
            .to(
              '.gate-beat-6',
              { scale: 1, opacity: 1, duration: 0.2, ease: 'power3.out' },
              4.15
            )
            .set('.gate-quartet-layer', { opacity: 0 }, 4.38)
            .to(
              '.gate-crest-medallion',
              { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(1.9)' },
              4.19
            )
            .to(
              '.gate-climax-ring',
              { rotation: 45, scale: 1, opacity: 1, duration: 0.45, ease: 'power2.out' },
              4.19
            )
            .to(
              '.gate-eyebrow-motto',
              { y: 0, opacity: 1, duration: 0.26, ease: 'back.out(1.6)' },
              4.25
            )
            .to(
              '.gate-eyebrow',
              { y: 0, opacity: 1, duration: 0.22, ease: 'power3.out' },
              4.3
            )
            .to(
              '.gate-title-1',
              { y: 0, scale: 1, opacity: 1, duration: 0.32, ease: 'back.out(1.5)' },
              4.35
            )
            .to(
              '.gate-title-2',
              { y: 0, scale: 1, opacity: 1, duration: 0.32, ease: 'back.out(1.5)' },
              4.42
            )
            .to(
              '.gate-pen-arc',
              { strokeDashoffset: 0, duration: 0.34, ease: 'power3.out' },
              4.49
            )
            .to(
              '.gate-meta-pill',
              { y: 0, scale: 1, opacity: 1, duration: 0.28, ease: 'back.out(1.4)' },
              4.57
            )
            // ── STEP 4: Tirai Pintu Membelah ke Hero (5.30s -> 5.70s) ──
            .addLabel('exit', 5.3)
            .to(
              '.gate-stage, .gate-skip-btn, .gate-progress-track, .gate-hud-top',
              { y: -18, opacity: 0, duration: 0.18, ease: 'power2.in' },
              'exit'
            )
            .to(
              '.gate-seam',
              { opacity: 1, duration: 0.08, ease: 'power1.out' },
              'exit+=0.04'
            )
            .add(() => {
              dispatchGateOpening();
            }, 'exit+=0.07')
            .to(
              '.gate-door-left',
              { xPercent: -104, duration: 0.38, ease: 'power4.inOut' },
              'exit+=0.07'
            )
            .to(
              '.gate-door-right',
              { xPercent: 104, duration: 0.38, ease: 'power4.inOut' },
              'exit+=0.07'
            );
        }
      );

      return () => {
        mm.revert();
      };
    },
    { scope: containerRef, dependencies: [isCompleted, showProgressBar] }
  );

  if (isCompleted) return null;

  const displayBrand = schoolName.replace(/^SMPIT\s+/i, '').trim();
  const brandParts = displayBrand.split(/\s+/);
  const firstWord = brandParts[0] || 'Thoriqul';
  const restWords = brandParts.slice(1).join(' ') || 'Jannah';

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Gerbang pembuka ${schoolName}`}
      data-theme="light"
      className="fixed inset-0 w-full min-h-[100dvh] h-[100dvh] z-[99999] overflow-hidden select-none bg-transparent text-ink"
    >
      {/* ── Pintu Gerbang Kiri & Kanan ── */}
      <div className="gate-door-left z-10 absolute top-0 left-0 w-[calc(50%+1px)] h-full bg-canvas will-change-transform pointer-events-none">
        <div className="gate-seam opacity-0 absolute top-0 right-0 w-[3px] h-full bg-gold" />
        <div className="gate-seam opacity-0 absolute top-0 -right-3 w-3 h-full bg-[#14532D] shadow-[12px_0_36px_rgba(34,26,20,0.16)]" />
      </div>

      <div className="gate-door-right z-10 absolute top-0 right-0 w-[calc(50%+1px)] h-full bg-canvas will-change-transform pointer-events-none">
        <div className="gate-seam opacity-0 absolute top-0 left-0 w-[3px] h-full bg-gold" />
        <div className="gate-seam opacity-0 absolute top-0 -left-3 w-3 h-full bg-[#14532D] shadow-[-12px_0_36px_rgba(34,26,20,0.16)]" />
      </div>

      {/* ── Panggung Koreografi Utama ── */}
      <div className="gate-stage relative z-20 w-full h-full pointer-events-none overflow-hidden">
        {/* Step 1: Individual Beats S -> M -> K -> B */}
        <div className="gate-beats-layer absolute inset-0 overflow-hidden">
          {resolvedBeats.map((beat, idx) => (
            <div
              key={beat.id}
              style={{ backgroundColor: beat.bg }}
              className={`gate-beat-${idx + 1} absolute inset-0 flex items-center justify-center overflow-hidden will-change-transform`}
            >
              <div
                aria-hidden="true"
                className="gate-stripes-track absolute -inset-40 flex gap-8 md:gap-12 -rotate-12 pointer-events-none"
              >
                {STRIPE_COUNT.map((s) => (
                  <div
                    key={s}
                    style={{ backgroundColor: beat.stripe }}
                    className="w-7 md:w-11 h-[150%] shrink-0 opacity-75"
                  />
                ))}
              </div>

              <div
                aria-hidden="true"
                style={{ borderColor: beat.letterColor }}
                className="gate-beat-ring absolute w-[260px] h-[260px] sm:w-[340px] sm:h-[340px] md:w-[440px] md:h-[440px] rounded-full border-[3px] border-dashed opacity-25 pointer-events-none"
              />

              {idx === 2 && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center pointer-events-none"
                >
                  {POP_BURSTS.map((sp, spIdx) => (
                    <span
                      key={sp.x}
                      style={{
                        width: sp.size,
                        height: sp.size,
                        backgroundColor: sp.color,
                        borderRadius: sp.circle ? '9999px' : '2px',
                      }}
                      className={`gate-pop-burst gate-pop-${spIdx} opacity-0 absolute border border-white/40 shadow-[0_4px_12px_rgba(34,26,20,0.16)]`}
                    />
                  ))}
                </div>
              )}

              <div className="relative z-10 flex flex-col md:flex-row items-center justify-center gap-5 md:gap-8 px-6 max-w-4xl w-full">
                <div
                  className={`gate-b${idx + 1}-letter opacity-0 relative leading-[0.88] shrink-0 will-change-transform`}
                >
                  <span
                    aria-hidden="true"
                    style={{ color: beat.letterShadow }}
                    className="absolute left-2 top-2 md:left-3 md:top-3 font-heading font-extrabold text-[150px] sm:text-[180px] md:text-[260px] opacity-20 blur-[2px]"
                  >
                    {beat.letter}
                  </span>
                  <span
                    style={{
                      color: beat.letterColor,
                      textShadow: '0 14px 36px rgba(34, 26, 20, 0.28)',
                    }}
                    className="relative font-heading font-extrabold text-[150px] sm:text-[180px] md:text-[260px] inline-block"
                  >
                    {beat.letter}
                  </span>
                </div>

                <div
                  className={`gate-b${idx + 1}-card opacity-0 w-full max-w-[310px] sm:max-w-[380px] md:max-w-[460px] bg-card-bg border border-ink/15 rounded-2xl shadow-[0_24px_56px_rgba(34,26,20,0.24)] overflow-hidden will-change-transform`}
                >
                  <div
                    style={{ backgroundColor: beat.badgeBg, color: beat.badgeText }}
                    className="border-b border-ink/12 px-4 py-2 flex items-center justify-between font-body text-[10px] sm:text-xs font-bold uppercase tracking-[0.18em]"
                  >
                    <span>{beat.tag}</span>
                    <span className="hidden sm:inline">SMPIT</span>
                  </div>
                  <div className="px-6 py-5 md:px-9 md:py-7 flex items-center justify-center">
                    <span
                      style={{ color: beat.wordColor }}
                      className={
                        beat.isItalic
                          ? 'font-accent italic font-semibold text-[42px] sm:text-[52px] md:text-[68px] leading-none tracking-[-0.015em]'
                          : 'font-heading font-extrabold text-[40px] sm:text-[50px] md:text-[66px] leading-none tracking-[-0.03em]'
                      }
                    >
                      {beat.word}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Step 2: 4 Kolom Motto Sejajar + Cutout Siswa Seamless */}
        <div className="gate-quartet-layer opacity-0 absolute inset-0 grid grid-cols-2 grid-rows-2 md:grid-cols-4 md:grid-rows-1 overflow-hidden">
          {resolvedBeats.map((beat, idx) => (
            <div
              key={`quartet-${beat.id}`}
              style={{ backgroundColor: beat.bg }}
              className={`gate-q-${idx} relative flex flex-col items-center justify-end overflow-hidden border-ink/15 will-change-transform px-3 md:px-4 ${
                idx < 2 ? 'pt-14 pb-4 md:pt-24 md:pb-20 border-b md:border-b-0' : 'pt-4 pb-20 md:pt-24 md:pb-20'
              } ${idx % 2 === 0 ? 'border-r' : 'md:border-r'} ${
                idx === 3 ? 'md:border-r-0' : ''
              }`}
            >
              <div
                aria-hidden="true"
                className="gate-stripes-track absolute -inset-40 flex gap-6 md:gap-10 -rotate-12 pointer-events-none"
              >
                {STRIPE_COUNT.map((s) => (
                  <div
                    key={s}
                    style={{ backgroundColor: beat.stripe }}
                    className="w-5 md:w-9 h-[150%] shrink-0 opacity-75"
                  />
                ))}
              </div>

              <span
                aria-hidden="true"
                style={{ color: beat.letterColor }}
                className={`absolute ${
                  idx < 2 ? 'top-12 md:top-20' : 'top-3 md:top-20'
                } font-heading font-extrabold text-[86px] sm:text-[104px] md:text-[150px] leading-none opacity-20 pointer-events-none`}
              >
                {beat.letter}
              </span>

              <div
                style={{
                  WebkitMaskImage:
                    'linear-gradient(to bottom, black 78%, transparent 100%)',
                  maskImage:
                    'linear-gradient(to bottom, black 78%, transparent 100%)',
                }}
                className="gate-q-student relative z-10 w-full flex-1 min-h-0 flex items-end justify-center overflow-hidden -mb-2.5 md:-mb-3.5 will-change-transform"
              >
                <div className="relative w-full max-w-[92%] h-[210px] sm:h-[260px] md:h-[520px] max-h-full">
                  <Image
                    src={beat.studentSrc}
                    alt={beat.studentAlt}
                    fill
                    priority
                    sizes="(max-width: 768px) 46vw, 24vw"
                    className="object-contain object-bottom"
                  />
                </div>
              </div>

              <div className="gate-q-badge relative z-20 inline-flex items-center gap-2 px-3.5 py-1.5 md:px-5 md:py-2 rounded-full bg-card-bg/95 border border-ink/15 shadow-[0_10px_24px_rgba(34,26,20,0.18)] will-change-transform">
                <span className="font-body font-bold text-[11px] md:text-xs tracking-[0.06em] text-[#855912]">
                  {beat.letter}
                </span>
                <span aria-hidden="true" className="w-1 h-1 rounded-full bg-ink/40" />
                <span
                  style={{ color: beat.wordColor }}
                  className={
                    beat.isItalic
                      ? 'font-accent italic font-semibold text-sm sm:text-base md:text-xl leading-none'
                      : 'font-heading font-extrabold text-xs sm:text-sm md:text-lg leading-none'
                  }
                >
                  {beat.word}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Step 3: Finale Lockup Identitas SMPIT Thoriqul Jannah */}
        <div className="gate-beat-6 opacity-0 absolute inset-0 bg-canvas flex items-center justify-center px-5 will-change-transform">
          <div
            aria-hidden="true"
            className="absolute inset-4 md:inset-8 rounded-3xl border border-gold/25 pointer-events-none"
          />

          <div className="relative z-10 flex flex-col items-center text-center max-w-4xl w-full">
            <div className="relative flex items-center justify-center w-[114px] h-[114px] md:w-[144px] md:h-[144px] mb-3 md:mb-4">
              <div
                aria-hidden="true"
                className="gate-climax-ring opacity-0 absolute inset-0 rounded-full border-2 border-dashed border-[#c79a45]"
              />
              <div className="gate-crest-medallion opacity-0 w-[92px] h-[92px] md:w-[116px] md:h-[116px] rounded-full bg-card-bg border border-gold/50 shadow-[0_14px_34px_rgba(34,26,20,0.12)] flex items-center justify-center p-2 will-change-transform">
                <div className="relative w-[62px] h-[62px] md:w-[82px] md:h-[82px]">
                  <Image
                    src={logoSrc || '/uploads/school-logo.png'}
                    alt={`Logo ${schoolName}`}
                    fill
                    priority
                    sizes="82px"
                    className="object-contain"
                  />
                </div>
              </div>
            </div>

            <div className="gate-eyebrow-motto opacity-0 inline-block bg-[#14532D] border border-gold/40 rounded-full shadow-[0_10px_24px_rgba(20,83,45,0.22)] px-4 py-1 md:px-5 md:py-1.5 mb-2.5 md:mb-3 will-change-transform">
              <span className="font-body font-bold text-[10px] sm:text-xs uppercase tracking-[0.24em] text-card-bg">
                {eyebrowText}
              </span>
            </div>

            <div className="overflow-hidden mb-1 md:mb-2">
              <span className="gate-eyebrow opacity-0 inline-block font-body font-bold text-[11px] sm:text-xs md:text-sm tracking-[0.22em] uppercase text-[#14532D]">
                SMP Islam Terpadu
              </span>
            </div>

            <h1 className="flex flex-col md:flex-row items-center justify-center gap-0 md:gap-5 font-heading font-extrabold text-[44px] sm:text-[60px] md:text-[78px] lg:text-[88px] leading-[0.96] tracking-[-0.035em]">
              <span className="overflow-hidden pb-1 inline-block">
                <span className="gate-title-1 opacity-0 inline-block text-ink will-change-transform">
                  {firstWord}
                </span>
              </span>
              <span className="overflow-hidden pb-1 inline-block">
                <span className="gate-title-2 opacity-0 inline-block text-[#14532D] will-change-transform">
                  {restWords}
                </span>
              </span>
            </h1>

            <svg
              aria-hidden="true"
              viewBox="0 0 680 26"
              fill="none"
              className="w-[240px] sm:w-[360px] md:w-[540px] h-4 md:h-5 mt-1.5 md:mt-2"
            >
              <path
                className="gate-pen-arc"
                d="M 18 14 C 210 24, 470 22, 662 9"
                stroke="#e2ad42"
                strokeWidth="5.5"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1 1"
                strokeDashoffset="1"
              />
            </svg>

            <div className="gate-meta-pill opacity-0 mt-4 md:mt-5 inline-flex items-center px-4 py-2 md:px-5 md:py-2.5 rounded-full bg-card-bg border border-ink/12 shadow-[0_10px_24px_rgba(34,26,20,0.08)] will-change-transform">
              <span className="font-body font-bold text-[11px] sm:text-xs md:text-[15px] tracking-[0.04em] text-ink">
                {address} · NPSN {npsn}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── HUD Sudut Atas Kontras Tinggi Di Atas Semua Scene ── */}
      <div className="gate-hud-top opacity-0 fixed top-4 left-4 right-4 md:top-7 md:left-9 md:right-9 z-30 flex items-center justify-between pointer-events-none">
        <div className="bg-card-bg/95 border border-ink/15 rounded-full shadow-[0_8px_20px_rgba(34,26,20,0.12)] px-3 py-1 md:px-4 md:py-1.5 font-body text-[10px] md:text-xs font-bold uppercase tracking-[0.18em] text-ink">
          {academicYear}
        </div>
        <div className="bg-card-bg/95 border border-ink/15 rounded-full shadow-[0_8px_20px_rgba(34,26,20,0.12)] px-3 py-1 md:px-4 md:py-1.5 font-body text-[10px] md:text-xs font-bold uppercase tracking-[0.16em] text-[#14532D]">
          {regionTag}
        </div>
      </div>

      {/* ── Tombol Interaktif Lewati Intro (WCAG AA + Min 44px Touch Target) ── */}
      <button
        type="button"
        onClick={skipGate}
        aria-label="Lewati animasi pembuka"
        className="gate-skip-btn opacity-0 fixed bottom-5 right-4 md:bottom-7 md:right-9 z-30 min-h-[44px] min-w-[44px] px-5 py-2 rounded-full bg-card-bg/95 border border-ink/15 text-ink font-body text-xs md:text-sm font-bold tracking-wide cursor-pointer shadow-[0_10px_24px_rgba(34,26,20,0.14)] transition-colors duration-200 hover:bg-[#14532D] hover:text-card-bg hover:border-[#14532D] active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
      >
        Lewati Intro
      </button>

      {/* ── Bilah Progres Bawah Kontras Tinggi (GPU scaleX only) ── */}
      {showProgressBar && (
        <div
          aria-hidden="true"
          className="gate-progress-track fixed bottom-0 left-0 right-0 z-30 h-1.5 bg-ink border-t border-card-bg/80 pointer-events-none"
        >
          <div className="gate-progress-bar w-full h-full bg-[#e2ad42] will-change-transform origin-left scale-x-0" />
        </div>
      )}
    </div>
  );
};
