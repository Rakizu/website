'use client';

import React, { useRef, useState, useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Image from 'next/image';
import { X, Eye } from 'lucide-react';
import { toSizedCloudinaryUrl } from '@/lib/cloudinary/image-loader';
import { useSectionImageWarmup, warmImageQueue } from '@/lib/hooks/useSectionImageWarmup';
import type { SectionCopyCms } from '@/lib/validators/konten';

gsap.registerPlugin(ScrollTrigger);

interface Ekskul {
  id: string;
  nama: string;
  kategori: string;
  deskripsi: string;
  mainImage: string;
  galleryImages: string[];
}

const getDriftImages = (ekskul: Ekskul) => {
  const gallery = (ekskul.galleryImages || []).filter(Boolean);
  const source = gallery.length > 0 ? gallery : ekskul.mainImage ? [ekskul.mainImage] : [];
  if (source.length === 0) return [];
  const result = [];
  for (let i = 0; i < 9; i++) {
    result.push(source[i % source.length]);
  }
  return result;
};

const ColumnDriftOverlay = ({
  ekskul,
  mainImage,
  buttonLabel,
  gallerySubtitle,
  onClose,
}: {
  ekskul: Ekskul;
  mainImage: string;
  buttonLabel: string;
  gallerySubtitle: string;
  onClose: () => void;
}) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  
  const track1Ref = useRef<HTMLDivElement>(null);
  const track2Ref = useRef<HTMLDivElement>(null);
  const track3Ref = useRef<HTMLDivElement>(null);
  
  const track2ContainerRef = useRef<HTMLDivElement>(null);
  const flipTargetRef = useRef<HTMLDivElement>(null);
  const flipDummyRef = useRef<HTMLDivElement>(null);
  
  const marqueeTlRef = useRef<gsap.core.Timeline | null>(null);
  const clipStateRef = useRef({ top: 0, right: 0, bottom: 0, left: 0, radius: 0 });
  const isClosingRef = useRef<boolean>(false);

  const applyDummyClip = (el: HTMLElement, s: { top: number; right: number; bottom: number; left: number; radius: number }) => {
    el.style.clipPath = `inset(${s.top}px ${s.right}px ${s.bottom}px ${s.left}px round ${s.radius}px)`;
  };

  useGSAP(() => {
    if (!overlayRef.current || !flipDummyRef.current || !flipTargetRef.current || !track2ContainerRef.current) return;
    const dummy = flipDummyRef.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tracks = [track1Ref.current, track2Ref.current, track3Ref.current];
    const gridItems = gsap.utils.toArray('.grid-item-animate');
    const allTargets = gsap.utils.toArray('.flip-target');

    gsap.set(tracks, { opacity: 1 });
    gsap.set(track2Ref.current, { yPercent: -50 });

    const targetRect = flipTargetRef.current.getBoundingClientRect();
    const viewportCenterY = window.innerHeight / 2;
    const targetCenterY = targetRect.top + targetRect.height / 2;
    const offset = viewportCenterY - targetCenterY;
    gsap.set(track2ContainerRef.current, { y: offset });

    if (reducedMotion) {
      gsap.set(overlayRef.current, { backgroundColor: '#050B1C' });
      gsap.set(dummy, { opacity: 0 });
      gsap.set([gridItems, allTargets], { opacity: 1, scale: 1, x: 0, y: 0, rotation: 0 });
      gsap.set(contentRef.current, { opacity: 1, y: 0 });
      return;
    }

    const finalRect = flipTargetRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const clipState = clipStateRef.current;
    clipState.top = 0;
    clipState.right = 0;
    clipState.bottom = 0;
    clipState.left = 0;
    clipState.radius = 0;

    const tl = gsap.timeline();

    // 1. Initial State (GPU-composited clip-path, zero layout reflow)
    gsap.set(overlayRef.current, { backgroundColor: 'transparent' });
    tl.to(overlayRef.current, { backgroundColor: '#050B1C', duration: 0.9, ease: 'power2.inOut' }, 0);

    dummy.style.willChange = 'clip-path, opacity';
    gsap.set(dummy, { opacity: 1 });
    applyDummyClip(dummy, clipState);

    gsap.set('.dummy-dark-overlay', { opacity: 0.3 });
    gsap.set('.dummy-content', { opacity: 1, scale: 1 });
    gsap.set([gridItems, allTargets], { opacity: 0 });

    // Cosmic Grid Assembly Setup
    gsap.set(gridItems, {
      scale: 1.4,
      opacity: 0,
      x: () => gsap.utils.random(-60, 60),
      y: () => gsap.utils.random(-80, 80),
      rotation: () => gsap.utils.random(-8, 8),
    });

    // 3. GPU Clip-Path FLIP from fullscreen into target grid card
    tl.to(
      clipState,
      {
        top: Math.max(0, finalRect.top),
        right: Math.max(0, vw - finalRect.right),
        bottom: Math.max(0, vh - finalRect.bottom),
        left: Math.max(0, finalRect.left),
        radius: 24,
        duration: 1.2,
        ease: 'power3.inOut',
        onUpdate: () => applyDummyClip(dummy, clipState),
      },
      0
    );

    tl.to('.dummy-dark-overlay', { opacity: 0, duration: 0.7, ease: 'power2.inOut' }, 0);
    tl.to('.dummy-content', { opacity: 0, scale: 0.95, duration: 0.45, ease: 'power2.inOut' }, 0);

    tl.to(
      gridItems,
      {
        scale: 1,
        opacity: 1,
        x: 0,
        y: 0,
        rotation: 0,
        duration: 1.05,
        stagger: { amount: 0.35, from: 'center' },
        ease: 'power3.out',
      },
      0.15
    );

    tl.fromTo(
      contentRef.current,
      { opacity: 0, y: -20 },
      { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' },
      0.45
    );

    // 5. Swap dummy to real card & start vertical marquee
    tl.add(() => {
      gsap.set(allTargets, { opacity: 1 });
      gsap.set(dummy, { opacity: 0 });
      dummy.style.willChange = '';

      const driftTl = gsap.timeline({ repeat: -1 });
      driftTl.fromTo(track1Ref.current, { yPercent: 0 }, { yPercent: -50, ease: 'none', duration: 40 }, 0);
      driftTl.fromTo(track2Ref.current, { yPercent: -50 }, { yPercent: 0, ease: 'none', duration: 45 }, 0);
      driftTl.fromTo(track3Ref.current, { yPercent: 0 }, { yPercent: -50, ease: 'none', duration: 35 }, 0);
      marqueeTlRef.current = driftTl;
    }, 1.2);
  }, []);

  const handleClose = () => {
    if (isClosingRef.current) return;
    if (!overlayRef.current || !flipDummyRef.current) return;
    isClosingRef.current = true;
    const dummy = flipDummyRef.current;

    if (marqueeTlRef.current) {
      marqueeTlRef.current.pause();
      marqueeTlRef.current.kill();
    }
    gsap.killTweensOf([
      clipStateRef.current,
      track1Ref.current,
      track2Ref.current,
      track3Ref.current,
      dummy,
      overlayRef.current,
      contentRef.current,
    ]);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      onClose();
      return;
    }

    const gridItems = gsap.utils.toArray('.grid-item-animate');
    const allTargets = gsap.utils.toArray('.flip-target');
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let startRect: { top: number; left: number; width: number; height: number } | null = null;
    if (flipTargetRef.current) {
      const rect = flipTargetRef.current.getBoundingClientRect();
      if (rect.bottom > 80 && rect.top < vh - 80) {
        startRect = { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
      }
    }

    if (!startRect && track2ContainerRef.current) {
      const col2Rect = track2ContainerRef.current.getBoundingClientRect();
      const h = Math.min(vh * 0.7, 520);
      startRect = {
        top: (vh - h) / 2,
        left: col2Rect.left,
        width: col2Rect.width,
        height: h,
      };
    }

    if (!startRect) {
      startRect = {
        top: vh * 0.15,
        left: vw * 0.35,
        width: vw * 0.3,
        height: vh * 0.7,
      };
    }

    const clipState = clipStateRef.current;
    clipState.top = Math.max(0, startRect.top);
    clipState.left = Math.max(0, startRect.left);
    clipState.right = Math.max(0, vw - (startRect.left + startRect.width));
    clipState.bottom = Math.max(0, vh - (startRect.top + startRect.height));
    clipState.radius = 24;

    dummy.style.willChange = 'clip-path, opacity';
    applyDummyClip(dummy, clipState);
    gsap.set(dummy, { opacity: 1 });
    gsap.set(allTargets, { opacity: 0 });

    const tl = gsap.timeline({
      onComplete: () => {
        dummy.style.willChange = '';
        onClose();
      },
    });

    tl.to(
      gridItems,
      {
        scale: 1.2,
        opacity: 0,
        duration: 0.45,
        stagger: { amount: 0.2, from: 'center' },
        ease: 'power2.in',
      },
      0
    );

    tl.to(contentRef.current, { opacity: 0, y: -20, duration: 0.3, ease: 'power2.in' }, 0);

    tl.to(
      clipState,
      {
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        radius: 0,
        duration: 1.0,
        ease: 'power3.inOut',
        onUpdate: () => applyDummyClip(dummy, clipState),
      },
      0.1
    );

    tl.to('.dummy-dark-overlay', { opacity: 0.3, duration: 0.75, ease: 'power2.inOut' }, 0.25);
    tl.fromTo(
      '.dummy-content',
      { opacity: 0, scale: 0.95 },
      { opacity: 1, scale: 1, duration: 0.65, ease: 'power2.out' },
      0.35
    );

    tl.to(overlayRef.current, { backgroundColor: 'transparent', duration: 1.0, ease: 'power3.inOut' }, 0.1);
  };

  const handleCloseRef = useRef(handleClose);
  useEffect(() => {
    handleCloseRef.current = handleClose;
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseRef.current();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // --- Grid Items Setup ---
  const dImages = getDriftImages(ekskul);
  const col1Items = [dImages[0], dImages[1], dImages[2], dImages[3]].map((src, i) => (
    <div key={i} className="grid-item-animate relative w-full h-[40vh] md:h-[60vh] rounded-3xl overflow-hidden shrink-0">
      <Image src={src} alt="Kegiatan" fill decoding="async" sizes="(max-width: 768px) 38vw, 480px" className="object-cover" />
    </div>
  ));
  
  const renderCol2Set = (isTarget = false) => (
    <>
      <div className="grid-item-animate relative w-full h-[40vh] md:h-[60vh] rounded-3xl overflow-hidden shrink-0">
        <Image src={dImages[4]} alt="Kegiatan" fill decoding="async" sizes="(max-width: 768px) 38vw, 480px" className="object-cover" />
      </div>
      <div ref={isTarget ? flipTargetRef : null} className="flip-target relative w-full h-[50vh] md:h-[70vh] shrink-0 rounded-3xl overflow-hidden shadow-2xl">
        <Image src={mainImage} alt={ekskul.nama} fill decoding="async" sizes="(max-width: 768px) 38vw, 480px" className="object-cover" priority />
      </div>
      <div className="grid-item-animate relative w-full h-[40vh] md:h-[60vh] rounded-3xl overflow-hidden shrink-0">
        <Image src={dImages[5]} alt="Kegiatan" fill decoding="async" sizes="(max-width: 768px) 38vw, 480px" className="object-cover" />
      </div>
    </>
  );

  const col3Items = [dImages[6], dImages[7], dImages[8], dImages[0]].map((src, i) => (
    <div key={i} className="grid-item-animate relative w-full h-[40vh] md:h-[60vh] rounded-3xl overflow-hidden shrink-0">
      <Image src={src} alt="Kegiatan" fill decoding="async" sizes="(max-width: 768px) 38vw, 480px" className="object-cover" />
    </div>
  ));

  return (
    <div ref={overlayRef} className="fixed inset-0 z-50 overflow-hidden flex flex-col justify-center items-center pointer-events-auto">
      
      {/* Elemen Dummy Fullscreen (GPU clip-path FLIP, zero layout thrash) */}
      <div ref={flipDummyRef} className="fixed inset-0 z-50 overflow-hidden shadow-2xl pointer-events-none opacity-0 flex items-center justify-center">
        <Image src={mainImage} alt={ekskul.nama} fill sizes="100vw" className="object-cover" priority />
        <div className="dummy-dark-overlay absolute inset-0 bg-black" />
        
        <div className="dummy-content relative z-10 flex flex-col items-center justify-center text-center max-w-3xl px-6 pointer-events-none">
          <h3 className="text-5xl md:text-7xl font-heading font-bold tracking-tight mb-6 text-white drop-shadow-lg">{ekskul.nama}</h3>
          <p className="text-lg md:text-2xl text-cream/90 leading-relaxed mb-10 drop-shadow-md">{ekskul.deskripsi}</p>
          <button type="button" className="group flex items-center gap-3 bg-white/10 border border-white/20 text-white px-8 py-4 rounded-full">
            <Eye className="w-5 h-5" />
            <span className="font-heading font-medium tracking-wide uppercase text-sm">{buttonLabel}</span>
          </button>
        </div>
      </div>

      <div ref={contentRef} className="absolute top-0 left-0 right-0 z-20 p-6 md:p-10 flex justify-between items-center bg-gradient-to-b from-black/80 via-black/40 to-transparent">
        <div>
          <h3 className="text-3xl md:text-5xl font-heading font-bold text-white mb-2">{ekskul.nama}</h3>
          <p className="text-cream text-sm md:text-base max-w-md">{gallerySubtitle}</p>
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Tutup galeri kegiatan"
          className="bg-dark-ink-2/90 hover:bg-navy p-4 rounded-full text-white transition-[background-color,transform] active:scale-95 border border-white/25 cursor-pointer focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-2"
        >
          <X className="w-6 h-6" aria-hidden="true" />
        </button>
      </div>

      <div className="w-full max-w-7xl mx-auto h-[100dvh] px-4 md:px-8 flex gap-4 md:gap-8 items-start justify-center overflow-hidden pointer-events-none">
        
        {/* Kolom 1 - Ke Atas */}
        <div className="flex-1 relative h-full">
          <div ref={track1Ref} className="absolute top-0 left-0 w-full flex flex-col gap-4 md:gap-8 will-change-transform opacity-0">
            <div className="flex flex-col gap-4 md:gap-8">{col1Items}</div>
            <div className="flex flex-col gap-4 md:gap-8">{col1Items}</div>
          </div>
        </div>
        
        {/* Kolom 2 - Ke Bawah (Mulai dari -50%) */}
        <div className="flex-1 relative h-full">
          {/* Container offset agar gambar tepat di tengah */}
          <div ref={track2ContainerRef} className="absolute top-0 left-0 w-full h-full">
            <div ref={track2Ref} className="absolute top-0 left-0 w-full flex flex-col gap-4 md:gap-8 will-change-transform opacity-0">
              <div className="flex flex-col gap-4 md:gap-8">{renderCol2Set(false)}</div>
              <div className="flex flex-col gap-4 md:gap-8">{renderCol2Set(true)}</div>
            </div>
          </div>
        </div>
        
        {/* Kolom 3 - Ke Atas */}
        <div className="flex-1 relative h-full">
          <div ref={track3Ref} className="absolute top-0 left-0 w-full flex flex-col gap-4 md:gap-8 will-change-transform opacity-0">
            <div className="flex flex-col gap-4 md:gap-8">{col3Items}</div>
            <div className="flex flex-col gap-4 md:gap-8">{col3Items}</div>
          </div>
        </div>

      </div>
    </div>
  );
};

// --- Main Component ---
interface EkskulNonAkademikProps {
  ekskul: Ekskul[];
  copy?: SectionCopyCms['ekskulNonAkademik'];
}

export const EkskulNonAkademik: React.FC<EkskulNonAkademikProps> = ({ ekskul, copy }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const bgTitleRef = useRef<HTMLDivElement>(null);
  const [activeEkskulId, setActiveEkskulId] = useState<string | null>(null);
  const isWarm = useSectionImageWarmup(sectionRef, {
    anchorId: '#ekskul-non-akademik',
    idleDelayMs: 2300,
  });
  const activeModalOpenRef = useRef(false);

  const wrapperRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const contentRefs = useRef<(HTMLDivElement | null)[]>([]);
  const darkOverlayRefs = useRef<(HTMLDivElement | null)[]>([]);

  const trackHeightCss = `calc(100dvh + ${Math.max(1, ekskul.length) * 1500}px)`;

  useGSAP(() => {
    if (ekskul.length === 0) return;
    if (!sectionRef.current || !trackRef.current) return;

    const mm = gsap.matchMedia();
    mm.add('(min-width: 768px)', () => {
      const wrappers = wrapperRefs.current.filter(Boolean) as HTMLElement[];
      if (wrappers.length === 0 || !trackRef.current || !sectionRef.current) return;

      const count = wrappers.length;
      const scrollDistance = (count - 1) * window.innerWidth;
      const span = Math.max(1, count - 1);
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      let snapTimer: ReturnType<typeof setTimeout> | null = null;
      let snapUnlockTimer: ReturnType<typeof setTimeout> | null = null;
      let isSnapping = false;
      const clearPendingSnap = () => {
        if (snapTimer) {
          clearTimeout(snapTimer);
          snapTimer = null;
        }
        if (snapUnlockTimer) {
          clearTimeout(snapUnlockTimer);
          snapUnlockTimer = null;
        }
        isSnapping = false;
      };

      // Single timeline + CSS sticky track collapses nested ScrollTriggers to 1, eliminating pin reflow and CLS
      const masterTl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
          onToggle: (self) => {
            const wc = self.isActive ? 'transform' : '';
            if (trackRef.current) trackRef.current.style.willChange = wc;
            if (bgTitleRef.current) bgTitleRef.current.style.willChange = wc;
          },
          onUpdate: (self) => {
            if (reducedMotion || count <= 1 || activeModalOpenRef.current || isSnapping) return;
            if (!self.isActive || self.progress <= 0.015 || self.progress >= 0.985) {
              if (snapTimer) {
                clearTimeout(snapTimer);
                snapTimer = null;
              }
              return;
            }
            if (snapTimer) clearTimeout(snapTimer);
            snapTimer = setTimeout(() => {
              if (!self.isActive || activeModalOpenRef.current) return;
              const step = 1 / (count - 1);
              const nearestProgress = Math.round(self.progress / step) * step;
              if (Math.abs(self.progress - nearestProgress) < 0.008) return;
              const targetY = self.start + nearestProgress * (self.end - self.start);
              isSnapping = true;
              const finishSnap = () => {
                if (snapUnlockTimer) {
                  clearTimeout(snapUnlockTimer);
                  snapUnlockTimer = null;
                }
                isSnapping = false;
              };
              snapUnlockTimer = setTimeout(finishSnap, 550);
              const lenis = (
                window as unknown as {
                  __lenis?: {
                    scrollTo: (target: number, opts?: { duration?: number; onComplete?: () => void }) => void;
                  };
                }
              ).__lenis;
              if (lenis) {
                lenis.scrollTo(targetY, {
                  duration: 0.45,
                  onComplete: finishSnap,
                });
              } else {
                window.scrollTo({ top: targetY, behavior: 'smooth' });
              }
            }, 220);
          },
        },
      });

      window.addEventListener('wheel', clearPendingSnap, { passive: true });
      window.addEventListener('touchstart', clearPendingSnap, { passive: true });
      window.addEventListener('pointerdown', clearPendingSnap, { passive: true });
      window.addEventListener('keydown', clearPendingSnap);

      masterTl.to(trackRef.current, { x: -scrollDistance, ease: 'none', duration: span }, 0);
      if (bgTitleRef.current) {
        masterTl.to(bgTitleRef.current, { x: -scrollDistance * 0.25, ease: 'none', duration: span }, 0);
      }

      wrappers.forEach((_, i) => {
        const card = cardRefs.current[i];
        const content = contentRefs.current[i];
        const overlay = darkOverlayRefs.current[i];
        if (!card || !content || !overlay) return;

        if (i === 0) {
          gsap.set(card, { scale: 1, opacity: 1 });
          gsap.set(overlay, { opacity: 0.3 });
          gsap.set(content, { opacity: 1, y: 0 });
        } else {
          gsap.set(card, { scale: 0.6, opacity: 0.35 });
          gsap.set(overlay, { opacity: 0.8 });
          gsap.set(content, { opacity: 0, y: 50 });

          masterTl.to(card, { scale: 1, opacity: 1, ease: 'power2.inOut', duration: 0.65 }, i - 0.75);
          masterTl.to(overlay, { opacity: 0.3, ease: 'power2.inOut', duration: 0.65 }, i - 0.75);
          masterTl.to(content, { opacity: 1, y: 0, ease: 'power2.out', duration: 0.35 }, i - 0.35);
        }

        if (i < count - 1) {
          masterTl.to(card, { scale: 0.6, opacity: 0.35, ease: 'power2.inOut', duration: 0.65 }, i + 0.1);
          masterTl.to(overlay, { opacity: 0.8, ease: 'power2.inOut', duration: 0.65 }, i + 0.1);
          masterTl.to(content, { opacity: 0, y: -50, ease: 'power2.in', duration: 0.35 }, i);
        }
      });

      return () => {
        clearPendingSnap();
        window.removeEventListener('wheel', clearPendingSnap);
        window.removeEventListener('touchstart', clearPendingSnap);
        window.removeEventListener('pointerdown', clearPendingSnap);
        window.removeEventListener('keydown', clearPendingSnap);
      };
    });

    return () => mm.revert();
  }, { scope: sectionRef, dependencies: [ekskul.length] });

  useEffect(() => {
    activeModalOpenRef.current = Boolean(activeEkskulId);
    const lenis = (window as unknown as { __lenis?: { stop: () => void; start: () => void } }).__lenis;
    if (activeEkskulId) {
      document.body.classList.add('overflow-hidden');
      lenis?.stop();
    } else {
      document.body.classList.remove('overflow-hidden');
      lenis?.start();
    }
    return () => {
      document.body.classList.remove('overflow-hidden');
      lenis?.start();
    };
  }, [activeEkskulId]);

  if (ekskul.length === 0) return null;

  const eyebrow = copy?.eyebrow || 'PENGEMBANGAN KARAKTER & BAKAT';
  const watermark = copy?.watermark || 'EKSTRAKURIKULER';
  const buttonLabel = copy?.buttonLabel || 'Lihat Kegiatan';
  const gallerySubtitle = copy?.gallerySubtitle || 'Galeri kegiatan dan dokumentasi siswa';

  return (
    <section
      id="ekskul-non-akademik"
      data-theme="dark"
      ref={sectionRef}
      style={{ '--ekskul-track-h': trackHeightCss } as React.CSSProperties}
      className="relative bg-dark-ink-2 text-card-bg md:h-[var(--ekskul-track-h)] overflow-x-clip [isolation:isolate]"
    >
      <div className="md:sticky md:top-0 w-full min-h-[100dvh] md:h-[100dvh] md:overflow-hidden flex items-center relative">
      {/* Radial Atmospheric Lighting (Zero-Blur GPU Gradient) */}
      <div className="absolute inset-0 pointer-events-none z-0 flex items-center justify-center overflow-hidden">
        <div
          className="w-[75vw] h-[75vh] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(199,154,69,0.08) 0%, transparent 65%)' }}
        />
        <div
          className="absolute -top-1/4 -right-1/4 w-[55vw] h-[55vh] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(245,158,11,0.05) 0%, transparent 65%)' }}
        />
      </div>

      {/* Deep Parallax Editorial Watermark */}
      <div ref={bgTitleRef} className="absolute top-10 md:top-14 left-8 md:left-16 z-0 pointer-events-none select-none">
        <span className="text-sm md:text-base font-heading font-bold uppercase tracking-[0.3em] text-gold-soft/85 block mb-3">
          {eyebrow}
        </span>
        <h2 className="text-[11vw] font-heading font-bold tracking-tighter leading-none text-white/[0.05] whitespace-nowrap">
          {watermark}
        </h2>
      </div>

      <div ref={trackRef} className="flex w-max min-h-[100dvh] items-center z-10 relative">
        {ekskul.map((e, i) => {
          const hasVisualMedia = Boolean(e.mainImage || e.galleryImages?.some(Boolean));
          return (
            <div key={e.id} ref={el => { wrapperRefs.current[i] = el; }} className="w-screen min-h-[100dvh] flex items-center justify-center shrink-0 relative">
              <div ref={el => { cardRefs.current[i] = el; }} className="absolute inset-0 w-full h-full overflow-hidden origin-center rounded-3xl md:rounded-[2.5rem] border border-white/10 bg-navy">
                {e.mainImage ? (
                  <Image src={e.mainImage} alt={e.nama} fill decoding="async" loading={isWarm ? 'eager' : 'lazy'} className="object-cover" sizes="100vw" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-navy via-dark-ink-2 to-navy/85" />
                )}
                <div ref={el => { darkOverlayRefs.current[i] = el; }} className="absolute inset-0 bg-black" />
              </div>

              <div ref={el => { contentRefs.current[i] = el; }} className="relative z-10 flex flex-col items-center justify-center text-center max-w-3xl px-6 pointer-events-auto">
                <h3 className="text-5xl md:text-7xl font-heading font-bold tracking-tight mb-6 text-white">{e.nama}</h3>
                <p className="text-lg md:text-2xl text-cream/90 leading-relaxed mb-10">{e.deskripsi}</p>

                {hasVisualMedia && (
                  <button
                    type="button"
                    onMouseEnter={() => {
                      const urls = getDriftImages(e).map((src) => toSizedCloudinaryUrl(src, 1080));
                      warmImageQueue(urls, 3);
                    }}
                    onFocus={() => {
                      const urls = getDriftImages(e).map((src) => toSizedCloudinaryUrl(src, 1080));
                      warmImageQueue(urls, 3);
                    }}
                    onClick={() => setActiveEkskulId(e.id)}
                    className="group flex items-center gap-3 min-h-[48px] bg-dark-ink-2/80 hover:bg-navy border border-white/25 text-white px-8 py-4 rounded-full transition-[background-color,transform] duration-300 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-2"
                  >
                    <Eye className="w-5 h-5" aria-hidden="true" />
                    <span className="font-heading font-medium tracking-wide uppercase text-sm">{buttonLabel}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      </div>

      {activeEkskulId && (() => {
        const activeIdx = ekskul.findIndex(e => e.id === activeEkskulId);
        const item = activeIdx !== -1 ? ekskul[activeIdx] : ekskul[0];
        const image = item.mainImage || item.galleryImages?.find(Boolean) || '';
        if (!image) return null;
        return (
          <ColumnDriftOverlay
            ekskul={item}
            mainImage={image}
            buttonLabel={buttonLabel}
            gallerySubtitle={gallerySubtitle}
            onClose={() => setActiveEkskulId(null)}
          />
        );
      })()}
    </section>
  );
};
