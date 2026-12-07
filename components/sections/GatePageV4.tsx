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
import { resolveResponsivePreloadUrl, toSizedCloudinaryUrl } from '@/lib/cloudinary/image-loader';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const STORAGE_KEY = 'hasPreloaded_v4';
const LOCAL_TS_KEY = 'hasPreloaded_ts_v4';
const GATE_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

function subscribePreload(callback: () => void) {
  window.addEventListener('storage', callback);
  return () => window.removeEventListener('storage', callback);
}

function getPreloadSnapshot() {
  try {
    if (sessionStorage.getItem(STORAGE_KEY) === 'true') return true;
    const ts = Number(localStorage.getItem(LOCAL_TS_KEY) || '0');
    return ts > 0 && Date.now() - ts < GATE_CACHE_TTL_MS;
  } catch {
    return false;
  }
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

const DEFAULT_PRELOAD_IMAGES = ['/uploads/hero-courtyard-v1.webp'];
const PRELOAD_MIN_MS = 320;
const PRELOAD_MAX_MS = 1800;

function preloadSingleImage(src: string): Promise<void> {
  if (typeof window === 'undefined' || !src) return Promise.resolve();
  const targetCssWidth =
    window.innerWidth >= 1024 ? Math.round(window.innerWidth * 0.88) : Math.min(window.innerWidth, 900);
  const sizedSrc = resolveResponsivePreloadUrl(src, targetCssWidth);

  return new Promise((resolve) => {
    const img = new window.Image();
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };

    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(done, done);
      } else {
        done();
      }
    };
    img.onerror = done;
    img.src = sizedSrc;

    if (img.complete) {
      if (typeof img.decode === 'function') {
        img.decode().then(done, done);
      } else {
        done();
      }
    }
  });
}

export interface GatePageV4Props {
  schoolName?: string;
  eyebrowText?: string;
  npsn?: string;
  address?: string;
  regionTag?: string;
  pillars?: GatePillarInput[];
  logoSrc?: string;
  preloadImages?: string[];
  /** Putar ulang gerbang animasi tanpa membaca cache sesi */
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
  quartetLetterColor: string;
  quartetLetterOpacity: number;
  quartetLetterShadow: string;
  reverseStripes: boolean;
  isItalic?: boolean;
};

const stripOrdinalPrefix = (value?: string): string =>
  value ? value.replace(/^\s*\d{1,2}\s*[·.\-/:]\s*/, '').trim() : '';

const BEATS: BeatItem[] = [
  {
    id: 'sholeh',
    letter: 'S',
    word: 'Sholeh',
    tag: 'BERAKHLAK MULIA',
    studentSrc: '/uploads/pillar-sholeh.webp',
    studentAlt: 'Siswa perwakilan motto Sholeh',
    bg: '#14532D', // Hijau Archer
    stripe: '#1A6839',
    letterColor: '#FDFCFA',
    wordColor: '#14532D',
    quartetLetterColor: '#FDFCFA',
    quartetLetterOpacity: 0.92,
    quartetLetterShadow: '0 12px 32px rgba(6, 36, 18, 0.38)',
    reverseStripes: false,
  },
  {
    id: 'mandiri',
    letter: 'M',
    word: 'Mandiri',
    tag: 'DISIPLIN & TERAMPIL',
    studentSrc: '/uploads/pillar-mandiri.webp',
    studentAlt: 'Siswi perwakilan motto Mandiri',
    bg: '#0B1E4D', // Biru Navy Royale
    stripe: '#132B69',
    letterColor: '#FDFCFA',
    wordColor: '#0B1E4D',
    quartetLetterColor: '#FDFCFA',
    quartetLetterOpacity: 0.92,
    quartetLetterShadow: '0 12px 32px rgba(4, 10, 28, 0.44)',
    reverseStripes: true,
    isItalic: true,
  },
  {
    id: 'kreatif',
    letter: 'K',
    word: 'Kreatif',
    tag: 'AKTIF BERKARYA',
    studentSrc: '/uploads/pillar-kreatif.webp',
    studentAlt: 'Siswa perwakilan motto Kreatif',
    bg: '#F95700', // Orange Electric
    stripe: '#FF7224',
    letterColor: '#FDFCFA',
    wordColor: '#B83B00',
    quartetLetterColor: '#FDFCFA',
    quartetLetterOpacity: 0.92,
    quartetLetterShadow: '0 12px 32px rgba(96, 24, 0, 0.44)',
    reverseStripes: false,
  },
  {
    id: 'berprestasi',
    letter: 'B',
    word: 'Berprestasi',
    tag: 'BERDAYA SAING',
    studentSrc: '/uploads/pillar-berprestasi.webp',
    studentAlt: 'Siswi perwakilan motto Berprestasi',
    bg: '#6D0E1B', // Maroon Kerajaan
    stripe: '#841524',
    letterColor: '#FDFCFA',
    wordColor: '#6D0E1B',
    quartetLetterColor: '#FDFCFA',
    quartetLetterOpacity: 0.92,
    quartetLetterShadow: '0 12px 32px rgba(42, 4, 10, 0.44)',
    reverseStripes: true,
  },
];

const STRIPE_COUNT = Array.from({ length: 16 }, (_, idx) => idx);

/**
 * GatePageV4 - Koreografi pembuka Blend S OP ergonomis (5,70 detik)
 *
 * - Step 1 (0.00s-2.80s): S (Hijau Archer), M (Biru Navy Royale), K (Orange Electric), B (Maroon Kerajaan)
 * - Step 2 (2.80s-4.15s): 4 kolom sejajar bersatu dengan cutout siswa perwakilan per motto
 * - Step 3 (4.15s-5.30s): Finale identitas SMP IT Thoriqul Jannah + crest + eyebrow + NPSN resmi
 * - Step 4 (5.30s-5.70s): Tirai pintu terbuka mulus & memicu 'gate:complete' pada 5,33s
 */
export const GatePageV4: React.FC<GatePageV4Props> = ({
  schoolName = 'SMP IT Thoriqul Jannah',
  eyebrowText = 'MEMBANGUN GENERASI',
  npsn = '70054289',
  address = 'Jl. Lamatti, Sinjai Utara',
  regionTag = '',
  pillars,
  logoSrc = '/uploads/school-logo.png',
  preloadImages,
  ignoreSessionCache = false,
  onComplete,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const preloaderBarRef = useRef<HTMLDivElement>(null);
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

  const preloadAssetList = useMemo(() => {
    const extras =
      preloadImages && preloadImages.length > 0
        ? preloadImages
        : DEFAULT_PRELOAD_IMAGES;
    return Array.from(
      new Set(
        [
          logoSrc,
          ...resolvedBeats.map((beat) => beat.studentSrc),
          ...extras,
        ].filter(Boolean)
      )
    );
  }, [logoSrc, resolvedBeats, preloadImages]);

  const [isAssetsReady, setIsAssetsReady] = useState(false);
  const [preloadPercent, setPreloadPercent] = useState(0);

  useEffect(() => {
    if (isCompleted) return;

    let cancelled = false;
    let allSettled = false;
    let rafId = 0;
    let lastPct = -1;
    let displayProgress = 0;

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const minDurationMs = prefersReduced ? 0 : PRELOAD_MIN_MS;
    const maxDurationMs = prefersReduced ? 800 : PRELOAD_MAX_MS;

    const totalTasks = preloadAssetList.length + 1;
    let loadedCount = 0;

    const finishPreload = () => {
      if (cancelled) return;
      if (preloaderBarRef.current) {
        preloaderBarRef.current.style.transform = 'scaleX(1)';
      }
      setPreloadPercent(100);
      setIsAssetsReady(true);
    };

    const markTaskDone = () => {
      if (cancelled) return;
      loadedCount += 1;
      if (loadedCount >= totalTasks) {
        allSettled = true;
        if (prefersReduced) {
          finishPreload();
        }
      }
    };

    preloadAssetList.forEach((src) => {
      void preloadSingleImage(src).then(markTaskDone);
    });

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(markTaskDone, markTaskDone);
    } else {
      Promise.resolve().then(markTaskDone);
    }

    const safetyTimer = window.setTimeout(() => {
      allSettled = true;
      if (prefersReduced) {
        finishPreload();
      }
    }, maxDurationMs);

    if (!prefersReduced) {
      const startTime = performance.now();

      const tick = (now: number) => {
        if (cancelled) return;

        const elapsed = now - startTime;
        const timeRatio = Math.min(1, elapsed / minDurationMs);
        const assetRatio = totalTasks > 0 ? loadedCount / totalTasks : 1;

        let target: number;
        if (allSettled) {
          target = 1 - Math.pow(1 - timeRatio, 2);
        } else {
          const base = Math.max(
            0.1 * timeRatio,
            Math.min(0.93, assetRatio * 0.93)
          );
          target = Math.min(
            base,
            elapsed < minDurationMs ? Math.max(0.2, timeRatio) : 0.93
          );
        }

        displayProgress += (target - displayProgress) * 0.24;

        if (allSettled && timeRatio >= 1 && displayProgress >= 0.992) {
          finishPreload();
          return;
        }

        if (preloaderBarRef.current) {
          preloaderBarRef.current.style.transform = `scaleX(${displayProgress.toFixed(4)})`;
        }

        const nextPct = Math.min(99, Math.round(displayProgress * 100));
        if (nextPct !== lastPct) {
          lastPct = nextPct;
          setPreloadPercent(nextPct);
        }

        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(safetyTimer);
    };
  }, [isCompleted, preloadAssetList]);

  const finishGate = useCallback(() => {
    const win = window as WindowWithGate;
    if (!ignoreSessionCache) {
      try {
        sessionStorage.setItem(STORAGE_KEY, 'true');
        localStorage.setItem(LOCAL_TS_KEY, String(Date.now()));
      } catch {}
      document.documentElement.classList.add('tj-gate-skip');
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
    const cachedSkip = !ignoreSessionCache && getPreloadSnapshot();
    if (isCompleted || cachedSkip) {
      win.__gateActive = false;
      if (!win.__gateCompleted) {
        win.__gateCompleted = true;
        window.dispatchEvent(new CustomEvent('gate:complete'));
      }
      if (!ignoreSessionCache) {
        document.documentElement.classList.add('tj-gate-skip');
      }
      document.body.style.overflow = '';
      win.__lenis?.start();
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
  }, [ignoreSessionCache, isCompleted]);

  const skipGate = useCallback(() => {
    if (hasExitedRef.current || isCompleted || !containerRef.current) return;
    hasExitedRef.current = true;
    if (!ignoreSessionCache) {
      try {
        sessionStorage.setItem(STORAGE_KEY, 'true');
        localStorage.setItem(LOCAL_TS_KEY, String(Date.now()));
      } catch {}
    }

    timelineRef.current?.kill();
    gsap.killTweensOf(
      '.gate-preloader, .gate-preloader-inner, .gate-stage, .gate-skip-btn'
    );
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
        '.gate-preloader, .gate-stage, .gate-skip-btn',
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
  }, [dispatchGateOpening, finishGate, ignoreSessionCache, isCompleted]);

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
      const win = window as WindowWithGate;
      const cachedSkip = !ignoreSessionCache && getPreloadSnapshot();
      if (isCompleted || cachedSkip || !containerRef.current) {
        win.__gateActive = false;
        win.__gateCompleted = true;
        return;
      }

      win.__gateActive = true;
      win.__gateCompleted = false;

      const prefersReduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      if (prefersReduced) {
        const reducedTl = gsap.timeline({
          paused: true,
          onStart: dispatchGateOpening,
          onComplete: finishGate,
        });
        timelineRef.current = reducedTl;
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

          // Initial states (GPU transform + opacity only)
          gsap.set('.gate-stage', { opacity: 0, y: 0 });
          gsap.set('.gate-beats-layer', { opacity: 1, y: 0 });
          gsap.set('.gate-skip-btn', { opacity: 0, y: 12 });
          gsap.set('.gate-seam', { opacity: 0 });
          gsap.set('.gate-door-left, .gate-door-right', { xPercent: 0 });

          // Step 1: Individual Beats
          // Step 1: Blend-S Choreo + Multi-Plane Dolly Camera Setup
          // Clear pixel x/y from inline SSR transforms before setting percentage offsets
          gsap.set('.gate-beat-1', { x: 0, y: 0, xPercent: 0, yPercent: 0, opacity: 1 });
          gsap.set('.gate-beat-2', { x: 0, y: 0, xPercent: 104, yPercent: 0, opacity: 1 });
          gsap.set('.gate-beat-3', { x: 0, y: 0, xPercent: 0, yPercent: 104, opacity: 1 });
          gsap.set('.gate-beat-4', { x: 0, y: 0, xPercent: -104, yPercent: 0, opacity: 1 });

          gsap.set('.gate-beat-dolly-bg', { scale: 1, transformOrigin: 'center center' });
          gsap.set('.gate-beat-ring', { rotation: -14, scale: 0.84, transformOrigin: 'center center' });
          gsap.set(
            '.gate-b1-letter-dolly, .gate-b2-letter-dolly, .gate-b3-letter-dolly, .gate-b4-letter-dolly, .gate-b1-card-dolly, .gate-b2-card-dolly, .gate-b3-card-dolly, .gate-b4-card-dolly',
            { scale: 1, transformOrigin: 'center center' }
          );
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
          gsap.set('.gate-stripes-fwd, .gate-stripes-rev', { x: 0 });

          // Step 2: Quartet Sejajar + Multi-Plane Student Parallax Push
          gsap.set('.gate-quartet-layer', { opacity: 0, scale: 1, transformOrigin: 'center center' });
          gsap.set('.gate-q-0', isMobile ? { xPercent: -104 } : { yPercent: -104 });
          gsap.set('.gate-q-1', isMobile ? { xPercent: 104 } : { yPercent: 104 });
          gsap.set('.gate-q-2', isMobile ? { xPercent: -104 } : { yPercent: -104 });
          gsap.set('.gate-q-3', isMobile ? { xPercent: 104 } : { yPercent: 104 });
          gsap.set('.gate-q-bg-letter', { scale: 1.04 });
          gsap.set('.gate-q-student', { y: 54, opacity: 0 });
          gsap.set('.gate-q-student-dolly', { scale: 0.96, transformOrigin: 'bottom center' });
          gsap.set('.gate-q-caption', { y: 18, opacity: 0 });

          // Step 3: Finale School Identity Lockup (Cinematic Dolly Settle)
          gsap.set('.gate-beat-6', { scale: 1.07, opacity: 0, transformOrigin: 'center center' });
          gsap.set('.gate-crest-medallion', { scale: 0.72, opacity: 0 });
          gsap.set('.gate-climax-ring', { scale: 0.82, opacity: 0 });
          gsap.set('.gate-eyebrow', { y: 14, opacity: 0 });
          gsap.set('.gate-title-1, .gate-title-2', { y: 36, opacity: 0 });
          gsap.set('.gate-gold-rule', { scaleX: 0, opacity: 0, transformOrigin: 'center center' });
          gsap.set('.gate-meta-line', { y: 14, opacity: 0 });

          gsap.to('.gate-skip-btn', {
            opacity: 1,
            y: 0,
            duration: 0.3,
            delay: 0.24,
            ease: 'power2.out',
          });

          const tl = gsap.timeline({
            paused: true,
            onComplete: () => {
              if (!hasExitedRef.current) {
                hasExitedRef.current = true;
                finishGate();
              }
            },
          });
          timelineRef.current = tl;

          tl.to(
            '.gate-skip-btn',
            { opacity: 1, y: 0, duration: 0.2, ease: 'power2.out' },
            0.04
          )
            .to(
              '.gate-stripes-fwd',
              { x: 160, duration: 4.3, ease: 'none' },
              0
            )
            .to(
              '.gate-stripes-rev',
              { x: -160, duration: 4.3, ease: 'none' },
              0
            )
            // ── BEAT 1: S · Sholeh - Hijau Archer (0.00s -> 0.70s) + Dolly Z-Push ──
            .to(
              '.gate-b1-letter',
              { scale: 1, y: 0, opacity: 1, duration: 0.3, ease: 'back.out(1.6)' },
              0
            )
            .to(
              '.gate-b1-letter-dolly',
              { scale: 1.08, duration: 0.7, ease: 'none' },
              0
            )
            .to(
              '.gate-b1-card',
              { y: 0, scale: 1, opacity: 1, duration: 0.32, ease: 'back.out(1.35)' },
              0.05
            )
            .to(
              '.gate-b1-card-dolly',
              { scale: 1.04, duration: 0.65, ease: 'none' },
              0.05
            )
            .to(
              '.gate-beat-1 .gate-beat-dolly-bg',
              { scale: 1.05, duration: 0.7, ease: 'power1.out' },
              0
            )
            .to(
              '.gate-beat-1 .gate-beat-ring',
              { rotation: 22, scale: 1.04, duration: 0.65, ease: 'power2.out' },
              0
            )
            // ── BEAT 2: M · Mandiri - Biru Navy Royale (0.70s -> 1.40s) + Dolly Z-Push ──
            .to(
              '.gate-beat-2',
              { xPercent: 0, duration: 0.22, ease: 'power4.inOut' },
              0.7
            )
            .to(
              '.gate-b2-letter',
              { scale: 1, y: 0, opacity: 1, duration: 0.3, ease: 'back.out(1.6)' },
              0.75
            )
            .to(
              '.gate-b2-letter-dolly',
              { scale: 1.08, duration: 0.7, ease: 'none' },
              0.7
            )
            .to(
              '.gate-b2-card',
              { y: 0, scale: 1, opacity: 1, duration: 0.32, ease: 'back.out(1.35)' },
              0.8
            )
            .to(
              '.gate-b2-card-dolly',
              { scale: 1.04, duration: 0.65, ease: 'none' },
              0.75
            )
            .to(
              '.gate-beat-2 .gate-beat-dolly-bg',
              { scale: 1.05, duration: 0.7, ease: 'power1.out' },
              0.7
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
              { scale: 1, y: 0, opacity: 1, duration: 0.3, ease: 'back.out(1.6)' },
              1.45
            )
            .to(
              '.gate-b3-letter-dolly',
              { scale: 1.08, duration: 0.7, ease: 'none' },
              1.4
            )
            .to(
              '.gate-b3-card',
              { y: 0, scale: 1, opacity: 1, duration: 0.32, ease: 'back.out(1.35)' },
              1.5
            )
            .to(
              '.gate-b3-card-dolly',
              { scale: 1.04, duration: 0.65, ease: 'none' },
              1.45
            )
            .to(
              '.gate-beat-3 .gate-beat-dolly-bg',
              { scale: 1.05, duration: 0.7, ease: 'power1.out' },
              1.4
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
              { scale: 1, y: 0, opacity: 1, duration: 0.3, ease: 'back.out(1.6)' },
              2.15
            )
            .to(
              '.gate-b4-letter-dolly',
              { scale: 1.08, duration: 0.7, ease: 'none' },
              2.1
            )
            .to(
              '.gate-b4-card',
              { y: 0, scale: 1, opacity: 1, duration: 0.32, ease: 'back.out(1.35)' },
              2.2
            )
            .to(
              '.gate-b4-card-dolly',
              { scale: 1.04, duration: 0.65, ease: 'none' },
              2.15
            )
            .to(
              '.gate-beat-4 .gate-beat-dolly-bg',
              { scale: 1.05, duration: 0.7, ease: 'power1.out' },
              2.1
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
              { y: 0, opacity: 1, duration: 0.38, stagger: 0.05, ease: 'back.out(1.15)' },
              2.86
            )
            .to(
              '.gate-q-student-dolly',
              { scale: 1.04, duration: 1.25, ease: 'none' },
              2.86
            )
            .to(
              '.gate-q-bg-letter',
              { scale: 0.94, duration: 1.35, ease: 'none' },
              2.85
            )
            .to(
              '.gate-q-caption',
              { y: 0, opacity: 1, duration: 0.32, stagger: 0.05, ease: 'power3.out' },
              2.95
            )
            .to(
              '.gate-quartet-layer',
              { scale: 1.05, duration: 1.35, ease: 'power1.out' },
              2.85
            )
            // ── STEP 3: Finale Lockup SMP IT Thoriqul Jannah + Dolly Settle (4.15s -> 5.30s) ──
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
              '.gate-stage, .gate-skip-btn',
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
    { scope: containerRef, dependencies: [isCompleted] }
  );

  useGSAP(
    () => {
      if (isCompleted || !isAssetsReady || hasExitedRef.current || !containerRef.current) {
        return;
      }

      window.dispatchEvent(new CustomEvent('gate:started'));

      const prefersReduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      if (prefersReduced) {
        gsap.set('.gate-preloader', { autoAlpha: 0 });
        gsap.set('.gate-stage', { opacity: 1 });
        timelineRef.current?.play(0);
        return;
      }

      const handoffTl = gsap.timeline();
      handoffTl
        .to(
          '.gate-preloader-inner',
          { opacity: 0, y: -14, duration: 0.16, ease: 'power2.in' },
          0
        )
        .set('.gate-stage', { opacity: 1 }, 0.08)
        .to(
          '.gate-preloader',
          {
            yPercent: -104,
            duration: 0.38,
            ease: 'power4.inOut',
            onComplete: () => {
              gsap.set('.gate-preloader', { display: 'none' });
            },
          },
          0.08
        )
        .add(() => {
          if (!hasExitedRef.current) {
            timelineRef.current?.play(0);
          }
        }, 0.14);
    },
    { scope: containerRef, dependencies: [isAssetsReady, isCompleted] }
  );

  if (isCompleted) return null;

  const displayBrand = schoolName.replace(/^SMP\s*IT\s+/i, '').trim();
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
      data-gate-overlay="true"
      data-gate-respect-cache={ignoreSessionCache ? 'false' : 'true'}
      className="fixed inset-0 w-full min-h-[100dvh] h-[100dvh] z-[99999] overflow-hidden select-none bg-transparent text-ink"
    >
      {/* Pintu gerbang Navy Royale membelah menuju Hero */}
      <div
        style={{ backgroundColor: '#0B1E4D' }}
        className="gate-door-left z-10 absolute top-0 left-0 w-[calc(50%+1px)] h-full bg-navy shadow-[16px_0_48px_rgba(4,10,28,0.45)] will-change-transform pointer-events-none"
      >
        <div className="gate-seam opacity-0 absolute top-0 right-0 w-px h-full bg-gold-soft/75" />
      </div>

      <div
        style={{ backgroundColor: '#0B1E4D' }}
        className="gate-door-right z-10 absolute top-0 right-0 w-[calc(50%+1px)] h-full bg-navy shadow-[-16px_0_48px_rgba(4,10,28,0.45)] will-change-transform pointer-events-none"
      >
        <div className="gate-seam opacity-0 absolute top-0 left-0 w-px h-full bg-gold-soft/75" />
      </div>

      {/* Pre-Intro Seamless Asset Loader */}
      <div
        role="status"
        aria-live="polite"
        aria-label={`Memuat halaman pembuka ${schoolName}, ${preloadPercent} persen`}
        style={{ backgroundColor: '#0B1E4D' }}
        className="gate-preloader fixed inset-0 z-40 flex items-center justify-center px-6 bg-navy text-card-bg will-change-transform"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(227,193,121,0.14)_0%,rgba(11,30,77,0)_62%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 sm:inset-7 rounded-sm border border-gold-soft/15"
        />

        <div className="gate-preloader-inner relative z-10 flex w-full max-w-[290px] sm:max-w-[340px] flex-col items-center text-center">
          <div className="mb-5 flex h-16 w-16 md:h-20 md:w-20 items-center justify-center rounded-full bg-white p-2 border border-gold-soft/45 shadow-[0_10px_28px_rgba(4,10,28,0.3)]">
            <img
              src={toSizedCloudinaryUrl(logoSrc, 256)}
              alt=""
              width={56}
              height={56}
              decoding="async"
              className="h-12 w-12 md:h-14 md:w-14 object-contain"
            />
          </div>

          <p className="font-body text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] text-gold-soft">
            {schoolName}
          </p>

          <div className="mt-5 w-full">
            <div
              aria-hidden="true"
              className="h-[2px] w-full overflow-hidden rounded-full bg-white/15"
            >
              <div
                ref={preloaderBarRef}
                style={{ transform: 'scaleX(0)' }}
                className="gate-preloader-bar h-full w-full origin-left bg-gold-soft will-change-transform"
              />
            </div>

            <div className="mt-2.5 flex items-center justify-between font-body text-xs sm:text-sm tracking-[0.08em] text-card-bg/85">
              <span>Menyiapkan tampilan</span>
              <span className="font-semibold text-gold-soft tabular-nums">
                {preloadPercent}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Panggung Koreografi Utama */}
      <div className="gate-stage opacity-0 relative z-20 w-full h-full pointer-events-none overflow-hidden">
        {/* Step 1: Individual Beats S -> M -> K -> B */}
        <div className="gate-beats-layer z-10 isolate absolute inset-0 overflow-hidden">
          {resolvedBeats.map((beat, idx) => (
            <div
              key={beat.id}
              style={{
                backgroundColor: beat.bg,
                zIndex: idx + 1,
                transform: [
                  undefined,
                  'translate3d(104%, 0, 0)',
                  'translate3d(0, 104%, 0)',
                  'translate3d(-104%, 0, 0)',
                ][idx],
              }}
              className={`gate-beat-${idx + 1} isolate absolute inset-0 flex items-center justify-center overflow-hidden shadow-[-24px_0_64px_rgba(5,11,28,0.42)] will-change-transform`}
            >
              {/* Dolly Background Layer (stripes + light + vignette scaling slower for depth) */}
              <div
                aria-hidden="true"
                className="gate-beat-dolly-bg absolute inset-0 pointer-events-none will-change-transform"
              >
                <div
                  className={`${
                    beat.reverseStripes ? 'gate-stripes-rev' : 'gate-stripes-fwd'
                  } absolute -inset-40 flex gap-10 md:gap-14 -rotate-12 pointer-events-none`}
                >
                  {STRIPE_COUNT.map((s) => (
                    <div
                      key={s}
                      style={{ backgroundColor: beat.stripe }}
                      className="w-6 md:w-10 h-[150%] shrink-0 opacity-28"
                    />
                  ))}
                </div>
                <div
                  className={`absolute inset-0 pointer-events-none ${
                    idx === 2
                      ? 'bg-[radial-gradient(ellipse_68%_60%_at_54%_46%,rgba(255,255,255,0.06),transparent_65%)]'
                      : 'bg-[radial-gradient(ellipse_68%_60%_at_54%_46%,rgba(255,255,255,0.16),transparent_65%)]'
                  }`}
                />
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_46%,rgba(5,11,28,0.34)_100%)] pointer-events-none" />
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
                  className="gate-kreatif-ring opacity-0 absolute w-[340px] h-[340px] sm:w-[460px] sm:h-[460px] md:w-[600px] md:h-[600px] rounded-full border border-white/28 pointer-events-none will-change-transform"
                />
              )}

              {/* Restored Side-by-Side Blend-S Kinetic Choreography + Current Numberless Typography */}
              <div className="relative z-10 flex flex-col md:flex-row items-center justify-center gap-6 md:gap-12 px-6 max-w-5xl w-full">
                <div className={`gate-b${idx + 1}-letter-dolly shrink-0 will-change-transform`}>
                  <div
                    className={`gate-b${idx + 1}-letter opacity-0 relative leading-[0.88] will-change-transform`}
                  >
                    <span
                      style={{
                        color: beat.letterColor,
                        textShadow:
                          idx === 2
                            ? '0 22px 48px rgba(96, 24, 0, 0.38)'
                            : '0 22px 48px rgba(5, 11, 28, 0.30)',
                      }}
                      className="relative font-heading font-bold text-[152px] sm:text-[184px] md:text-[260px] lg:text-[310px] inline-block tracking-tight"
                    >
                      {beat.letter}
                    </span>
                  </div>
                </div>

                <div
                  className={`gate-b${idx + 1}-card-dolly w-full max-w-[310px] sm:max-w-[400px] md:max-w-[500px] lg:max-w-[560px] will-change-transform`}
                >
                  <div
                    className={`gate-b${idx + 1}-card opacity-0 w-full bg-card-bg border border-ink/10 rounded-xl shadow-[0_32px_72px_-16px_rgba(5,11,28,0.32)] overflow-hidden will-change-transform`}
                  >
                    <div className="border-b border-ink/10 px-6 py-3 flex items-center justify-center font-body text-xs sm:text-sm font-semibold uppercase tracking-[0.18em] text-muted-fg">
                      <span>{beat.tag}</span>
                    </div>
                    <div className="px-6 py-6 md:px-10 md:py-8 flex items-center justify-center">
                      <span
                        style={{ color: beat.wordColor }}
                        className={
                          beat.isItalic
                            ? 'font-accent italic font-semibold text-[46px] sm:text-[58px] md:text-[70px] lg:text-[80px] leading-none tracking-[-0.015em]'
                            : 'font-heading font-bold text-[44px] sm:text-[56px] md:text-[68px] lg:text-[78px] leading-none tracking-[-0.03em]'
                        }
                      >
                        {beat.word}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Step 2: 4 Kolom Ensemble Sejajar + Cutout Siswa + Cinema Vignette */}
        <div className="gate-quartet-layer z-20 isolate opacity-0 absolute inset-0 grid grid-cols-2 grid-rows-2 md:grid-cols-4 md:grid-rows-1 overflow-hidden will-change-transform">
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
                className={`${
                  idx % 2 === 1 ? 'gate-stripes-rev' : 'gate-stripes-fwd'
                } absolute -inset-40 flex gap-8 md:gap-12 -rotate-12 pointer-events-none`}
              >
                {STRIPE_COUNT.map((s) => (
                  <div
                    key={s}
                    style={{ backgroundColor: beat.stripe }}
                    className="w-5 md:w-9 h-[150%] shrink-0 opacity-22"
                  />
                ))}
              </div>

              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-[34%] z-[4] bg-gradient-to-b from-dark-ink-2/26 to-transparent pointer-events-none"
              />

              <span
                aria-hidden="true"
                style={{
                  color: beat.quartetLetterColor,
                  opacity: beat.quartetLetterOpacity,
                  textShadow: beat.quartetLetterShadow,
                }}
                className={`gate-q-bg-letter absolute ${
                  idx < 2 ? 'top-12 md:top-[76px]' : 'top-3 md:top-[76px]'
                } font-heading font-bold text-[72px] sm:text-[88px] md:text-[132px] lg:text-[154px] leading-none z-[5] pointer-events-none will-change-transform`}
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
                className="gate-q-student relative z-10 w-full flex-1 min-h-0 mt-14 sm:mt-16 md:mt-24 flex items-end justify-center overflow-hidden -mb-2 md:-mb-3 will-change-transform"
              >
                <div className="gate-q-student-dolly relative w-full max-w-[92%] h-[190px] sm:h-[240px] md:h-[52vh] lg:h-[56vh] max-h-full will-change-transform">
                  <Image
                    src={beat.studentSrc}
                    alt={beat.studentAlt}
                    fill
                    loading="eager"
                    sizes="(max-width: 768px) 46vw, 24vw"
                    className="object-contain object-bottom"
                  />
                </div>
              </div>

              {/* Rich cinema floor vignette */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[44%] z-10 bg-gradient-to-t from-dark-ink-2/88 via-dark-ink-2/42 to-transparent pointer-events-none"
              />

              {/* Unboxed Editorial Typography Caption */}
              <div className="gate-q-caption relative z-20 flex flex-col items-center text-center will-change-transform">
                <span className="font-body text-xs sm:text-[13px] font-semibold uppercase tracking-[0.16em] text-gold-soft mb-1">
                  {beat.tag}
                </span>
                <span
                  className={
                    beat.isItalic
                      ? 'font-accent italic font-semibold text-base sm:text-xl md:text-2xl leading-none text-card-bg'
                      : 'font-heading font-bold text-sm sm:text-lg md:text-2xl leading-none text-card-bg tracking-tight'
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
        <div
          style={{ backgroundColor: '#0B1E4D' }}
          className="gate-beat-6 z-30 isolate opacity-0 absolute inset-0 bg-navy flex items-center justify-center px-5 will-change-transform"
        >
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
            className="absolute inset-4 md:inset-8 rounded-sm border border-gold-soft/30 pointer-events-none"
          />

          <div className="relative z-10 flex flex-col items-center text-center max-w-4xl w-full">
            <div className="relative flex items-center justify-center w-[128px] h-[128px] md:w-[164px] md:h-[164px] mb-5 md:mb-6">
              <div
                aria-hidden="true"
                className="gate-climax-ring opacity-0 absolute inset-0 rounded-full border border-gold-soft/55"
              />
              <div className="gate-crest-medallion opacity-0 w-[106px] h-[106px] md:w-[136px] md:h-[136px] rounded-full bg-white border border-gold-soft/80 shadow-[0_24px_56px_-12px_rgba(4,10,28,0.55)] flex items-center justify-center p-3 md:p-4 will-change-transform">
                <div className="relative w-[78px] h-[78px] md:w-[98px] md:h-[98px]">
                  <Image
                    src={logoSrc || '/uploads/school-logo.png'}
                    alt={`Logo ${schoolName}`}
                    fill
                    loading="eager"
                    sizes="112px"
                    className="object-contain"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-hidden mb-2 md:mb-3">
              <span className="gate-eyebrow opacity-0 inline-block font-body font-semibold text-xs sm:text-sm md:text-[15px] tracking-[0.18em] uppercase text-gold-soft">
                {eyebrowText} · SMP Islam Terpadu
              </span>
            </div>

            <h1 className="flex flex-col md:flex-row items-center justify-center gap-0 md:gap-5 font-heading font-bold text-[44px] sm:text-[60px] md:text-[76px] lg:text-[86px] leading-[0.98] tracking-[-0.03em]">
              <span className="overflow-hidden pb-1 inline-block">
                <span className="gate-title-1 opacity-0 inline-block text-card-bg will-change-transform">
                  {firstWord}
                </span>
              </span>
              <span className="overflow-hidden pb-1 inline-block">
                <span className="gate-title-2 opacity-0 inline-block font-accent italic font-semibold text-gold-soft will-change-transform">
                  {restWords}
                </span>
              </span>
            </h1>

            <div
              aria-hidden="true"
              className="gate-gold-rule opacity-0 w-44 sm:w-64 md:w-80 h-px mt-4 bg-[linear-gradient(90deg,transparent,var(--gold-soft),transparent)] will-change-transform"
            />

            <p className="gate-meta-line opacity-0 mt-4 md:mt-5 font-body font-medium text-xs sm:text-sm md:text-base tracking-[0.06em] text-cream/90 tabular-nums will-change-transform">
              {address}
              {regionTag ? ` · ${regionTag}` : ''} · NPSN {npsn}
            </p>
          </div>
        </div>
      </div>

      {/* Tombol Interaktif Lewati Intro */}
      <button
        type="button"
        onClick={skipGate}
        aria-label="Lewati animasi pembuka"
        className="gate-skip-btn opacity-0 fixed bottom-5 right-4 md:bottom-7 md:right-9 z-50 min-h-[44px] min-w-[44px] px-5 py-2 rounded-sm bg-dark-ink-2/95 border border-white/15 text-card-bg font-body text-sm font-medium tracking-wide cursor-pointer shadow-[0_12px_28px_rgba(5,11,28,0.32)] transition-colors duration-200 hover:bg-navy hover:border-gold-soft/55 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-2"
      >
        Lewati Intro
      </button>
    </div>
  );
};
