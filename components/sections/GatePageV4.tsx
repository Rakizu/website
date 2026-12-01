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
  wordColor: string;
  isItalic?: boolean;
};

const stripOrdinalPrefix = (value?: string): string =>
  value ? value.replace(/^\s*\d{1,2}\s*[·.\-/:]\s*/, '').trim() : '';

const BEATS: BeatItem[] = [
  {
    id: 'sholeh',
    letter: 'S',
    word: 'Sholeh',
    tag: 'AKHLAK MULIA',
    studentSrc: '/uploads/pillar-sholeh.webp',
    studentAlt: 'Siswa perwakilan motto Sholeh',
    bg: '#14532D', // Hijau Archer
    stripe: '#1A6839',
    letterColor: '#fbf6ec',
    wordColor: '#14532D',
  },
  {
    id: 'mandiri',
    letter: 'M',
    word: 'Mandiri',
    tag: 'TANGGUH & DISIPLIN',
    studentSrc: '/uploads/pillar-mandiri.webp',
    studentAlt: 'Siswi perwakilan motto Mandiri',
    bg: '#1B45B4', // Blue Royale
    stripe: '#2555D4',
    letterColor: '#fbf6ec',
    wordColor: '#1B45B4',
    isItalic: true,
  },
  {
    id: 'kreatif',
    letter: 'K',
    word: 'Kreatif',
    tag: 'INOVATIF BERKARYA',
    studentSrc: '/uploads/pillar-kreatif.webp',
    studentAlt: 'Siswa perwakilan motto Kreatif',
    bg: '#F95700', // Orange Electric
    stripe: '#FF7224',
    letterColor: '#221a14',
    wordColor: '#B83B00',
  },
  {
    id: 'berprestasi',
    letter: 'B',
    word: 'Berprestasi',
    tag: 'JUARA BERDAMPAK',
    studentSrc: '/uploads/pillar-berprestasi.webp',
    studentAlt: 'Siswi perwakilan motto Berprestasi',
    bg: '#6D0E1B', // Maroon Kerajaan
    stripe: '#841524',
    letterColor: '#e2ad42',
    wordColor: '#6D0E1B',
  },
];

const STRIPE_COUNT = Array.from({ length: 16 }, (_, idx) => idx);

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
          tag: stripOrdinalPrefix(match?.tag) || beat.tag,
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

          // ── Initial States (GPU transform + opacity only) ──
          gsap.set('.gate-stage, .gate-beats-layer', { opacity: 1, y: 0 });
          gsap.set('.gate-hud-top', { opacity: 0, y: -10 });
          gsap.set('.gate-skip-btn', { opacity: 0, y: 12 });
          gsap.set('.gate-seam', { opacity: 0 });
          gsap.set('.gate-door-left, .gate-door-right', { xPercent: 0 });
          gsap.set('.gate-progress-track', { opacity: 1, y: 0 });
          gsap.set('.gate-progress-bar', { scaleX: 0, transformOrigin: 'left center' });

          // Step 1: Individual Beats
          // Step 1: Blend-S Choreo + Multi-Plane Dolly Camera Setup
          gsap.set('.gate-beat-1', { xPercent: 0, yPercent: 0, opacity: 1 });
          gsap.set('.gate-beat-2', { xPercent: 104, opacity: 1 });
          gsap.set('.gate-beat-3', { yPercent: 104, opacity: 1 });
          gsap.set('.gate-beat-4', { xPercent: -104, opacity: 1 });

          gsap.set('.gate-beat-dolly-bg', { scale: 1, transformOrigin: 'center center' });
          gsap.set('.gate-beat-ring', { rotation: -14, scale: 0.84, transformOrigin: 'center center' });
          gsap.set('.gate-b1-letter, .gate-b2-letter, .gate-b3-letter, .gate-b4-letter', {
            scale: 0.54,
            y: 24,
            opacity: 0,
            transformOrigin: 'center center',
          });
          gsap.set('.gate-b1-card, .gate-b2-card, .gate-b3-card, .gate-b4-card', {
            y: 36,
            scale: 0.88,
            opacity: 0,
            transformOrigin: 'center center',
          });
          gsap.set('.gate-kreatif-ring', { scale: 0.68, opacity: 0 });
          gsap.set('.gate-stripes-track', { x: 0 });

          // Step 2: Quartet Sejajar + Multi-Plane Student Parallax Push
          gsap.set('.gate-quartet-layer', { opacity: 0, scale: 1, transformOrigin: 'center center' });
          gsap.set('.gate-q-0', isMobile ? { xPercent: -104 } : { yPercent: -104 });
          gsap.set('.gate-q-1', isMobile ? { xPercent: 104 } : { yPercent: 104 });
          gsap.set('.gate-q-2', isMobile ? { xPercent: -104 } : { yPercent: -104 });
          gsap.set('.gate-q-3', isMobile ? { xPercent: 104 } : { yPercent: 104 });
          gsap.set('.gate-q-bg-letter', { scale: 1.04 });
          gsap.set('.gate-q-student', { y: 42, scale: 0.94, opacity: 0, transformOrigin: 'bottom center' });
          gsap.set('.gate-q-caption', { y: 18, opacity: 0 });

          // Step 3: Finale School Identity Lockup (Cinematic Dolly Settle)
          gsap.set('.gate-beat-6', { scale: 1.07, opacity: 0, transformOrigin: 'center center' });
          gsap.set('.gate-crest-medallion', { scale: 0.72, opacity: 0 });
          gsap.set('.gate-climax-ring', { scale: 0.82, opacity: 0 });
          gsap.set('.gate-eyebrow', { y: 14, opacity: 0 });
          gsap.set('.gate-title-1, .gate-title-2', { y: 36, opacity: 0 });
          gsap.set('.gate-gold-rule', { scaleX: 0, opacity: 0, transformOrigin: 'center center' });
          gsap.set('.gate-meta-line', { y: 14, opacity: 0 });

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
            { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' },
            0.06
          )
            .to(
              '.gate-stripes-track',
              { x: 160, duration: 4.3, ease: 'none' },
              0
            )
            // ── BEAT 1: S · Sholeh - Hijau Archer (0.00s -> 0.70s) + Dolly Z-Push ──
            .to(
              '.gate-b1-letter',
              { scale: 1, y: 0, opacity: 1, duration: 0.28, ease: 'back.out(1.7)' },
              0
            )
            .to(
              '.gate-b1-card',
              { y: 0, scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(1.4)' },
              0.05
            )
            .to(
              '.gate-beat-1 .gate-beat-dolly-bg',
              { scale: 1.05, duration: 0.7, ease: 'power1.out' },
              0
            )
            .to(
              '.gate-b1-letter',
              { scale: 1.08, duration: 0.42, ease: 'none' },
              0.28
            )
            .to(
              '.gate-b1-card',
              { scale: 1.04, duration: 0.4, ease: 'none' },
              0.35
            )
            .to(
              '.gate-beat-1 .gate-beat-ring',
              { rotation: 22, scale: 1.04, duration: 0.65, ease: 'power2.out' },
              0
            )
            // ── BEAT 2: M · Mandiri - Blue Royale (0.70s -> 1.40s) + Dolly Z-Push ──
            .to(
              '.gate-beat-2',
              { xPercent: 0, duration: 0.22, ease: 'power4.inOut' },
              0.7
            )
            .to(
              '.gate-b2-letter',
              { scale: 1, y: 0, opacity: 1, duration: 0.28, ease: 'back.out(1.7)' },
              0.75
            )
            .to(
              '.gate-b2-card',
              { y: 0, scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(1.4)' },
              0.8
            )
            .to(
              '.gate-beat-2 .gate-beat-dolly-bg',
              { scale: 1.05, duration: 0.7, ease: 'power1.out' },
              0.7
            )
            .to(
              '.gate-b2-letter',
              { scale: 1.08, duration: 0.42, ease: 'none' },
              1.03
            )
            .to(
              '.gate-b2-card',
              { scale: 1.04, duration: 0.38, ease: 'none' },
              1.1
            )
            .to(
              '.gate-beat-2 .gate-beat-ring',
              { rotation: 28, scale: 1.04, duration: 0.62, ease: 'power2.out' },
              0.72
            )
            // ── BEAT 3: K · Kreatif - Orange Electric (1.40s -> 2.10s) + Dolly Z-Push ──
            .to(
              '.gate-beat-3',
              { yPercent: 0, duration: 0.22, ease: 'power4.inOut' },
              1.4
            )
            .to(
              '.gate-b3-letter',
              { scale: 1, y: 0, opacity: 1, duration: 0.28, ease: 'back.out(1.7)' },
              1.45
            )
            .to(
              '.gate-b3-card',
              { y: 0, scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(1.4)' },
              1.5
            )
            .to(
              '.gate-beat-3 .gate-beat-dolly-bg',
              { scale: 1.05, duration: 0.7, ease: 'power1.out' },
              1.4
            )
            .to(
              '.gate-b3-letter',
              { scale: 1.08, duration: 0.42, ease: 'none' },
              1.73
            )
            .to(
              '.gate-b3-card',
              { scale: 1.04, duration: 0.38, ease: 'none' },
              1.8
            )
            .to(
              '.gate-beat-3 .gate-beat-ring',
              { rotation: 34, scale: 1.04, duration: 0.62, ease: 'power2.out' },
              1.42
            )
            .to(
              '.gate-kreatif-ring',
              { scale: 1.1, opacity: 0.45, duration: 0.46, ease: 'power2.out' },
              1.46
            );

          // ── BEAT 4: B · Berprestasi - Maroon Kerajaan (2.10s -> 2.80s) + Dolly Z-Push ──
          tl.to(
            '.gate-beat-4',
            { xPercent: 0, duration: 0.22, ease: 'power4.inOut' },
            2.1
          )
            .to(
              '.gate-b4-letter',
              { scale: 1, y: 0, opacity: 1, duration: 0.28, ease: 'back.out(1.7)' },
              2.15
            )
            .to(
              '.gate-b4-card',
              { y: 0, scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(1.4)' },
              2.2
            )
            .to(
              '.gate-beat-4 .gate-beat-dolly-bg',
              { scale: 1.05, duration: 0.7, ease: 'power1.out' },
              2.1
            )
            .to(
              '.gate-b4-letter',
              { scale: 1.08, duration: 0.42, ease: 'none' },
              2.43
            )
            .to(
              '.gate-b4-card',
              { scale: 1.04, duration: 0.38, ease: 'none' },
              2.5
            )
            .to(
              '.gate-beat-4 .gate-beat-ring',
              { rotation: 38, scale: 1.04, duration: 0.62, ease: 'power2.out' },
              2.12
            )
            // ── STEP 2: Ensemble Quartet + Multi-Plane Dolly Camera Push (2.80s -> 4.15s) ──
            .set('.gate-quartet-layer', { opacity: 1 }, 2.78)
            .to('.gate-q-0', { xPercent: 0, yPercent: 0, duration: 0.2, ease: 'power4.out' }, 2.8)
            .to('.gate-q-1', { xPercent: 0, yPercent: 0, duration: 0.2, ease: 'power4.out' }, 2.85)
            .to('.gate-q-2', { xPercent: 0, yPercent: 0, duration: 0.2, ease: 'power4.out' }, 2.9)
            .to('.gate-q-3', { xPercent: 0, yPercent: 0, duration: 0.2, ease: 'power4.out' }, 2.95)
            .set('.gate-beats-layer', { opacity: 0 }, 3.18)
            .to(
              '.gate-q-student',
              { y: 0, scale: 1.04, opacity: 1, duration: 1.18, stagger: 0.04, ease: 'power2.out' },
              2.88
            )
            .to(
              '.gate-q-bg-letter',
              { scale: 0.94, duration: 1.15, ease: 'none' },
              2.9
            )
            .to(
              '.gate-q-caption',
              { y: 0, opacity: 1, duration: 0.32, stagger: 0.05, ease: 'power3.out' },
              2.98
            )
            .to(
              '.gate-quartet-layer',
              { scale: 1.05, duration: 1.15, ease: 'power1.out' },
              3.0
            )
            // ── STEP 3: Finale Lockup SMPIT Thoriqul Jannah + Dolly Settle (4.15s -> 5.30s) ──
            .to(
              '.gate-beat-6',
              { scale: 1, opacity: 1, duration: 0.55, ease: 'power3.out' },
              4.15
            )
            .set('.gate-quartet-layer', { opacity: 0 }, 4.42)
            .to(
              '.gate-crest-medallion',
              { scale: 1, opacity: 1, duration: 0.34, ease: 'power3.out' },
              4.2
            )
            .to(
              '.gate-climax-ring',
              { scale: 1, opacity: 0.75, duration: 0.45, ease: 'power2.out' },
              4.2
            )
            .to(
              '.gate-eyebrow',
              { y: 0, opacity: 1, duration: 0.26, ease: 'power3.out' },
              4.28
            )
            .to(
              '.gate-title-1',
              { y: 0, opacity: 1, duration: 0.34, ease: 'power3.out' },
              4.34
            )
            .to(
              '.gate-title-2',
              { y: 0, opacity: 1, duration: 0.34, ease: 'power3.out' },
              4.41
            )
            .to(
              '.gate-gold-rule',
              { scaleX: 1, opacity: 1, duration: 0.36, ease: 'power3.out' },
              4.48
            )
            .to(
              '.gate-meta-line',
              { y: 0, opacity: 1, duration: 0.28, ease: 'power3.out' },
              4.56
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
      {/* ── Pintu Gerbang Kiri & Kanan (Blue Navy Royale membelah menuju Hero) ── */}
      <div className="gate-door-left z-10 absolute top-0 left-0 w-[calc(50%+1px)] h-full bg-[#0B1E4D] shadow-[16px_0_48px_rgba(4,10,28,0.45)] will-change-transform pointer-events-none">
        <div className="gate-seam opacity-0 absolute top-0 right-0 w-px h-full bg-[#e3c179]/75" />
      </div>

      <div className="gate-door-right z-10 absolute top-0 right-0 w-[calc(50%+1px)] h-full bg-[#0B1E4D] shadow-[-16px_0_48px_rgba(4,10,28,0.45)] will-change-transform pointer-events-none">
        <div className="gate-seam opacity-0 absolute top-0 left-0 w-px h-full bg-[#e3c179]/75" />
      </div>

      {/* ── Panggung Koreografi Utama ── */}
      <div className="gate-stage relative z-20 w-full h-full pointer-events-none overflow-hidden">
        {/* Step 1: Individual Beats S -> M -> K -> B */}
        <div className="gate-beats-layer absolute inset-0 overflow-hidden">
          {resolvedBeats.map((beat, idx) => (
            <div
              key={beat.id}
              style={{ backgroundColor: beat.bg, zIndex: idx + 1 }}
              className={`gate-beat-${idx + 1} isolate absolute inset-0 flex items-center justify-center overflow-hidden shadow-[-24px_0_64px_rgba(20,14,10,0.42)] will-change-transform`}
            >
              {/* Dolly Background Layer (stripes + light + vignette scaling slower for depth) */}
              <div
                aria-hidden="true"
                className="gate-beat-dolly-bg absolute inset-0 pointer-events-none will-change-transform"
              >
                <div className="gate-stripes-track absolute -inset-40 flex gap-10 md:gap-14 -rotate-12 pointer-events-none">
                  {STRIPE_COUNT.map((s) => (
                    <div
                      key={s}
                      style={{ backgroundColor: beat.stripe }}
                      className="w-6 md:w-10 h-[150%] shrink-0 opacity-28"
                    />
                  ))}
                </div>
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_68%_60%_at_54%_46%,rgba(255,255,255,0.16),transparent_65%)] pointer-events-none" />
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_46%,rgba(20,14,10,0.34)_100%)] pointer-events-none" />
              </div>

              {/* Subtle architectural reticle circle */}
              <div
                aria-hidden="true"
                style={{ borderColor: beat.letterColor }}
                className="gate-beat-ring absolute w-[280px] h-[280px] sm:w-[380px] sm:h-[380px] md:w-[500px] md:h-[500px] rounded-full border opacity-20 pointer-events-none will-change-transform"
              />

              {idx === 2 && (
                <div
                  aria-hidden="true"
                  className="gate-kreatif-ring opacity-0 absolute w-[340px] h-[340px] sm:w-[460px] sm:h-[460px] md:w-[600px] md:h-[600px] rounded-full border border-[#221a14]/25 pointer-events-none will-change-transform"
                />
              )}

              {/* Restored Side-by-Side Blend-S Kinetic Choreography + Current Numberless Typography */}
              <div className="relative z-10 flex flex-col md:flex-row items-center justify-center gap-6 md:gap-11 px-6 max-w-4xl w-full">
                <div
                  className={`gate-b${idx + 1}-letter opacity-0 relative leading-[0.88] shrink-0 will-change-transform`}
                >
                  <span
                    style={{
                      color: beat.letterColor,
                      textShadow: '0 22px 48px rgba(20, 14, 10, 0.28)',
                    }}
                    className="relative font-heading font-bold text-[152px] sm:text-[184px] md:text-[252px] inline-block tracking-tight"
                  >
                    {beat.letter}
                  </span>
                </div>

                <div
                  className={`gate-b${idx + 1}-card opacity-0 w-full max-w-[310px] sm:max-w-[380px] md:max-w-[460px] bg-card-bg border border-ink/10 rounded-xl shadow-[0_32px_72px_-16px_rgba(20,14,10,0.32)] overflow-hidden will-change-transform`}
                >
                  <div className="border-b border-ink/10 px-6 py-3 flex items-center justify-center font-body text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-fg">
                    <span>{beat.tag}</span>
                  </div>
                  <div className="px-6 py-6 md:px-10 md:py-8 flex items-center justify-center">
                    <span
                      style={{ color: beat.wordColor }}
                      className={
                        beat.isItalic
                          ? 'font-accent italic font-semibold text-[44px] sm:text-[56px] md:text-[68px] leading-none tracking-[-0.015em]'
                          : 'font-heading font-bold text-[42px] sm:text-[54px] md:text-[66px] leading-none tracking-[-0.03em]'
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

        {/* Step 2: 4 Kolom Ensemble Sejajar + Cutout Siswa + Cinema Vignette */}
        <div className="gate-quartet-layer opacity-0 absolute inset-0 grid grid-cols-2 grid-rows-2 md:grid-cols-4 md:grid-rows-1 overflow-hidden will-change-transform">
          {resolvedBeats.map((beat, idx) => (
            <div
              key={`quartet-${beat.id}`}
              style={{ backgroundColor: beat.bg }}
              className={`gate-q-${idx} relative flex flex-col items-center justify-end overflow-hidden border-white/15 will-change-transform px-3 md:px-5 ${
                idx < 2 ? 'pt-14 pb-5 md:pt-24 md:pb-12 border-b md:border-b-0' : 'pt-4 pb-14 md:pt-24 md:pb-12'
              } ${idx % 2 === 0 ? 'border-r' : 'md:border-r'} ${
                idx === 3 ? 'md:border-r-0' : ''
              }`}
            >
              <div
                aria-hidden="true"
                className="gate-stripes-track absolute -inset-40 flex gap-8 md:gap-12 -rotate-12 pointer-events-none"
              >
                {STRIPE_COUNT.map((s) => (
                  <div
                    key={s}
                    style={{ backgroundColor: beat.stripe }}
                    className="w-5 md:w-9 h-[150%] shrink-0 opacity-22"
                  />
                ))}
              </div>

              <span
                aria-hidden="true"
                style={{ color: beat.letterColor }}
                className={`gate-q-bg-letter absolute ${
                  idx < 2 ? 'top-12 md:top-20' : 'top-3 md:top-20'
                } font-heading font-bold text-[84px] sm:text-[102px] md:text-[148px] leading-none opacity-14 pointer-events-none will-change-transform`}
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
                className="gate-q-student relative z-10 w-full flex-1 min-h-0 flex items-end justify-center overflow-hidden -mb-2 md:-mb-3 will-change-transform"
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

              {/* Rich cinema floor vignette */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[44%] z-10 bg-gradient-to-t from-[#191310]/80 via-[#191310]/30 to-transparent pointer-events-none"
              />

              {/* Unboxed Editorial Typography Caption (No Cards, No Numbers) */}
              <div className="gate-q-caption relative z-20 flex flex-col items-center text-center will-change-transform">
                <span className="font-body text-[9px] md:text-[11px] font-semibold uppercase tracking-[0.22em] text-[#e3c179] mb-1">
                  {beat.tag}
                </span>
                <span
                  className={
                    beat.isItalic
                      ? 'font-accent italic font-semibold text-base sm:text-xl md:text-2xl leading-none text-[#fbf6ec]'
                      : 'font-heading font-bold text-sm sm:text-lg md:text-2xl leading-none text-[#fbf6ec] tracking-tight'
                  }
                >
                  {beat.word}
                </span>
                <span aria-hidden="true" className="w-8 h-px bg-gold/75 mt-2.5" />
              </div>
            </div>
          ))}
        </div>

        {/* Step 3: Finale Lockup Blue Navy Royale + Logo Sekolah Asli */}
        <div className="gate-beat-6 opacity-0 absolute inset-0 bg-[#0B1E4D] flex items-center justify-center px-5 will-change-transform">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(ellipse_70%_58%_at_50%_44%,rgba(28,66,158,0.45),transparent_68%)] pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_50%,rgba(4,10,26,0.52)_100%)] pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-4 md:inset-8 rounded-sm border border-[#e3c179]/28 pointer-events-none"
          />

          <div className="relative z-10 flex flex-col items-center text-center max-w-4xl w-full">
            <div className="relative flex items-center justify-center w-[128px] h-[128px] md:w-[164px] md:h-[164px] mb-5 md:mb-6">
              <div
                aria-hidden="true"
                className="gate-climax-ring opacity-0 absolute inset-0 rounded-full border border-[#e3c179]/55"
              />
              <div className="gate-crest-medallion opacity-0 w-[106px] h-[106px] md:w-[136px] md:h-[136px] rounded-full bg-white border border-[#e3c179]/80 shadow-[0_24px_56px_-12px_rgba(4,10,28,0.55)] flex items-center justify-center p-3 md:p-4 will-change-transform">
                <div className="relative w-[78px] h-[78px] md:w-[98px] md:h-[98px]">
                  <Image
                    src={logoSrc || '/uploads/school-logo.png'}
                    alt={`Logo ${schoolName}`}
                    fill
                    priority
                    sizes="98px"
                    className="object-contain"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-hidden mb-2 md:mb-3">
              <span className="gate-eyebrow opacity-0 inline-block font-body font-semibold text-[11px] sm:text-xs md:text-sm tracking-[0.22em] uppercase text-[#e3c179]">
                {eyebrowText} · SMP Islam Terpadu
              </span>
            </div>

            <h1 className="flex flex-col md:flex-row items-center justify-center gap-0 md:gap-5 font-heading font-bold text-[44px] sm:text-[60px] md:text-[76px] lg:text-[86px] leading-[0.98] tracking-[-0.03em]">
              <span className="overflow-hidden pb-1 inline-block">
                <span className="gate-title-1 opacity-0 inline-block text-[#fbf6ec] will-change-transform">
                  {firstWord}
                </span>
              </span>
              <span className="overflow-hidden pb-1 inline-block">
                <span className="gate-title-2 opacity-0 inline-block font-accent italic font-semibold text-[#e3c179] will-change-transform">
                  {restWords}
                </span>
              </span>
            </h1>

            <div
              aria-hidden="true"
              className="gate-gold-rule opacity-0 w-44 sm:w-64 md:w-80 h-px mt-4 bg-[linear-gradient(90deg,transparent,#e3c179,transparent)] will-change-transform"
            />

            <p className="gate-meta-line opacity-0 mt-4 md:mt-5 font-body font-medium text-xs sm:text-sm md:text-base tracking-[0.06em] text-[#E8EEF8]/90 tabular-nums will-change-transform">
              {address} · NPSN {npsn}
            </p>
          </div>
        </div>
      </div>

      {/* ── HUD Sudut Atas Layaknya Slate Sinema Kontras Tinggi ── */}
      <div className="gate-hud-top opacity-0 fixed top-4 left-4 right-4 md:top-7 md:left-9 md:right-9 z-30 flex items-center justify-between pointer-events-none">
        <div className="bg-[#221a14]/75 backdrop-blur-sm border border-white/12 rounded-sm px-3 py-1.5 md:px-3.5 font-body text-[11px] md:text-xs font-medium uppercase tracking-[0.16em] text-[#fbf6ec]">
          {academicYear}
        </div>
        <div className="bg-[#221a14]/75 backdrop-blur-sm border border-white/12 rounded-sm px-3 py-1.5 md:px-3.5 font-body text-[11px] md:text-xs font-medium uppercase tracking-[0.14em] text-[#e3c179]">
          {regionTag}
        </div>
      </div>

      {/* ── Tombol Interaktif Lewati Intro (WCAG AA + Min 44px Touch Target) ── */}
      <button
        type="button"
        onClick={skipGate}
        aria-label="Lewati animasi pembuka"
        className="gate-skip-btn opacity-0 fixed bottom-5 right-4 md:bottom-7 md:right-9 z-30 min-h-[44px] min-w-[44px] px-5 py-2 rounded-sm bg-[#221a14]/82 backdrop-blur-sm border border-white/15 text-[#fbf6ec] font-body text-xs md:text-sm font-medium tracking-wide cursor-pointer shadow-[0_12px_28px_rgba(20,14,10,0.25)] transition-colors duration-200 hover:bg-[#14532D] hover:border-[#e3c179]/50 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-[#e3c179] focus-visible:outline-offset-2"
      >
        Lewati Intro
      </button>

      {/* ── Bilah Progres Bawah Halus (GPU scaleX only) ── */}
      {showProgressBar && (
        <div
          aria-hidden="true"
          className="gate-progress-track fixed bottom-0 left-0 right-0 z-30 h-[3px] bg-ink/15 pointer-events-none"
        >
          <div className="gate-progress-bar w-full h-full bg-gold will-change-transform origin-left scale-x-0" />
        </div>
      )}
    </div>
  );
};
