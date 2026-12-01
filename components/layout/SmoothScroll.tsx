'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export const SmoothScroll = () => {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname?.startsWith('/admin') || pathname?.startsWith('/spmb')) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      ScrollTrigger.config({ ignoreMobileResize: true });
      return;
    }

    // Single-stage critically balanced smoothing (tau ~177ms @ 60Hz) to prevent double-damping with GSAP scrub:true
    const lenis = new Lenis({
      lerp: 0.09,
      wheelMultiplier: 1.0,
      smoothWheel: true,
      autoRaf: false,
    });

    (window as unknown as { __lenis?: Lenis }).__lenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);

    const updateRaf = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(updateRaf, false, true);
    gsap.ticker.lagSmoothing(0);
    ScrollTrigger.config({ ignoreMobileResize: true });

    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) ScrollTrigger.refresh();
    });

    return () => {
      alive = false;
      delete (window as unknown as { __lenis?: Lenis }).__lenis;
      lenis.destroy();
      gsap.ticker.remove(updateRaf);
    };
  }, [pathname]);

  return null;
};
