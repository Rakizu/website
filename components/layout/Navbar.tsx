'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { IslamicPattern } from '@/components/ui/IslamicPattern';
import { resolveResponsivePreloadUrl, toSizedCloudinaryUrl } from '@/lib/cloudinary/image-loader';
import { dispatchWarmSection } from '@/lib/hooks/useSectionImageWarmup';
import { Menu, X } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

type LenisWindow = Window & {
  __lenis?: {
    stop: () => void;
    start: () => void;
    resize?: () => void;
    scrollTo: (
      target: HTMLElement | number | string,
      opts?: { immediate?: boolean; force?: boolean; duration?: number }
    ) => void;
  };
};

const navLinks = [
  { 
    label: 'Profil', 
    href: '#visi',
    children: [
      { label: 'Visi & Misi', href: '#visi' },
      { label: 'Tim Pendidik', href: '#guru' },
      { label: 'Prestasi Siswa', href: '#hall-of-fame' },
    ]
  },
  { 
    label: 'Program', 
    href: '#kurikulum',
    children: [
      { label: 'Kurikulum Terpadu', href: '#kurikulum' },
      { label: 'Ekskul Akademik', href: '#ekskul-akademik' },
      { label: 'Ekskul Non Akademik', href: '#ekskul-non-akademik' },
    ]
  },
  { label: 'Fasilitas', href: '#fasilitas' },
  { label: 'Berita', href: '#artikel' },
];

export interface NavbarProps {
  logoSrc?: string;
  schoolName?: string;
  hiddenAnchors?: string[];
}

export const Navbar = ({
  logoSrc = '',
  schoolName = 'SMP IT Thoriqul Jannah',
  hiddenAnchors = [],
}: NavbarProps) => {
  const hiddenSet = new Set(hiddenAnchors);
  const visibleNavLinks = navLinks
    .map((link) => {
      if (!link.children) return link;
      const filteredChildren = link.children.filter((child) => !hiddenSet.has(child.href));
      return {
        ...link,
        href: !hiddenSet.has(link.href) ? link.href : (filteredChildren[0]?.href ?? link.href),
        children: filteredChildren,
      };
    })
    .filter((link) => {
      if (link.children) {
        return link.children.length > 0 || !hiddenSet.has(link.href);
      }
      return !hiddenSet.has(link.href);
    });
  const brandMonogram = schoolName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'TJ';
  const navRef = useRef<HTMLElement>(null);
  const leadPanelRef = useRef<HTMLDivElement>(null);
  const leadBottomCapRef = useRef<HTMLDivElement>(null);
  const leadTopCapRef = useRef<HTMLDivElement>(null);
  const mainPanelRef = useRef<HTMLDivElement>(null);
  const mainBottomCapRef = useRef<HTMLDivElement>(null);
  const mainTopCapRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const desktopNavRef = useRef<HTMLElement>(null);
  const highlightOverlayRef = useRef<HTMLDivElement>(null);
  const highlightStateRef = useRef({ left: 0, right: 0, visible: false });
  const suppressFocusOpenRef = useRef(false);
  const isAnimating = useRef(false);
  const [isCurtainActive, setIsCurtainActive] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const isHiddenRoute = pathname?.startsWith('/admin') || pathname?.startsWith('/spmb');

  const applyHighlightClip = useCallback((left: number, right: number) => {
    const overlay = highlightOverlayRef.current;
    if (!overlay) return;
    overlay.style.clipPath = `inset(4px ${right}px 4px ${left}px round 9999px)`;
  }, []);

  const moveHighlightTo = useCallback((itemEl: HTMLElement | null) => {
    const navEl = desktopNavRef.current;
    const overlay = highlightOverlayRef.current;
    if (!navEl || !itemEl || !overlay) return;

    const targetLeft = itemEl.offsetLeft;
    const targetRight = Math.max(0, navEl.clientWidth - (targetLeft + itemEl.offsetWidth));
    const state = highlightStateRef.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    gsap.killTweensOf(state);
    gsap.killTweensOf(overlay);
    overlay.style.willChange = 'clip-path, opacity';

    if (!state.visible || reducedMotion) {
      // Snap directly to the target item before revealing so it never jumps across the bar on entry
      state.left = targetLeft;
      state.right = targetRight;
      state.visible = true;
      applyHighlightClip(targetLeft, targetRight);
      if (reducedMotion) {
        gsap.set(overlay, { opacity: 1 });
        overlay.style.willChange = '';
      } else {
        gsap.to(overlay, { opacity: 1, duration: 0.16, ease: 'power2.out', overwrite: 'auto' });
      }
      return;
    }

    gsap.set(overlay, { opacity: 1 });
    gsap.to(state, {
      left: targetLeft,
      right: targetRight,
      duration: 0.34,
      ease: 'power3.out',
      overwrite: 'auto',
      onUpdate: () => applyHighlightClip(state.left, state.right),
    });
  }, [applyHighlightClip]);

  const clearHighlight = useCallback(() => {
    const overlay = highlightOverlayRef.current;
    const state = highlightStateRef.current;
    if (!overlay || !state.visible) return;
    state.visible = false;
    gsap.killTweensOf(state);
    gsap.killTweensOf(overlay);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      gsap.set(overlay, { opacity: 0 });
      overlay.style.willChange = '';
    } else {
      gsap.to(overlay, {
        opacity: 0,
        duration: 0.18,
        ease: 'power2.out',
        overwrite: 'auto',
        onComplete: () => {
          if (!highlightStateRef.current.visible && highlightOverlayRef.current) {
            highlightOverlayRef.current.style.willChange = '';
          }
        },
      });
    }
  }, []);

  const setScrolledAttr = useCallback((scrolled: boolean) => {
    if (!navRef.current) return;
    navRef.current.dataset.scrolled = scrolled ? 'true' : 'false';
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const close = () => {
      setActiveDropdown(null);
      clearHighlight();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const activeEl = document.activeElement;
      const panelTrigger = activeEl instanceof HTMLElement
        ? activeEl.closest('[data-nav-item]')?.querySelector<HTMLAnchorElement>('[data-dropdown-trigger="true"]')
        : null;
      setActiveDropdown(null);
      clearHighlight();
      if (panelTrigger && activeEl !== panelTrigger) {
        suppressFocusOpenRef.current = true;
        panelTrigger.focus();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (desktopNavRef.current && !desktopNavRef.current.contains(e.target as Node)) {
        close();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', close);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', close);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [clearHighlight]);

  useEffect(() => {
    const state = highlightStateRef.current;
    const overlay = highlightOverlayRef.current;
    return () => {
      gsap.killTweensOf(state);
      if (overlay) gsap.killTweensOf(overlay);
    };
  }, []);

  useGSAP(() => {
    if (isHiddenRoute) return;

    // Global shrink/expand based on scroll position
    const shrinkOffset = 100;
    
    // Check initial scroll state so it doesn't flicker on refresh
    setScrolledAttr(window.scrollY > shrinkOffset);

    ScrollTrigger.create({
      start: `top -${shrinkOffset}`,
      end: "max",
      onEnter: () => setScrolledAttr(true),
      onLeaveBack: () => setScrolledAttr(false),
    });

    // Theme switching logic removed for a unified, highly optimized glassmorphism design.

    // Initialize curtain panels safely out of sight only if not currently animating a transition
    if (!isAnimating.current) {
      const panels = [leadPanelRef.current, mainPanelRef.current].filter(Boolean);
      const caps = [
        leadBottomCapRef.current,
        leadTopCapRef.current,
        mainBottomCapRef.current,
        mainTopCapRef.current,
      ].filter(Boolean);
      if (panels.length) {
        gsap.set(panels, { autoAlpha: 0, yPercent: -110 });
      }
      if (caps.length) {
        gsap.set(caps, { scaleY: 0 });
      }
    }
  }, { scope: navRef, dependencies: [pathname] });

  const warmHeroImage = useCallback((url?: string): Promise<void> => {
    if (!url || typeof window === 'undefined') return Promise.resolve();
    return new Promise<void>((resolve) => {
      const img = new window.Image();
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().then(done, done);
        } else {
          done();
        }
      };
      img.onerror = done;
      img.decoding = 'async';
      img.src = resolveResponsivePreloadUrl(url, 1400);
      if (img.complete && img.naturalWidth > 0) {
        if (typeof img.decode === 'function') {
          img.decode().then(done, done);
        } else {
          done();
        }
      }
    });
  }, []);

  const executeTransition = useCallback((href: string, isRoute: boolean = false, preloadImage?: string) => {
    if (isAnimating.current) return;
    
    const currentPath = window.location.pathname;
    const normalizedHash = href.startsWith('/#')
      ? href.slice(1)
      : href.startsWith('#')
        ? href
        : null;
    if (normalizedHash) {
      dispatchWarmSection(normalizedHash);
    }

    // Pengecualian khusus: Jika di halaman artikel dan klik Berita (#artikel), gulir di halaman artikel; jika /#artikel (Kembali), kembali ke Beranda
    const isArticleToArticle = currentPath.startsWith('/artikel') && href === '#artikel';
    const isCrossPageHash = currentPath !== '/' && Boolean(normalizedHash) && !isArticleToArticle;

    const target = !isCrossPageHash && normalizedHash
      ? document.querySelector(normalizedHash) as HTMLElement | null
      : null;

    let isAlreadyInSection = false;
    if (target) {
      const rect = target.getBoundingClientRect();
      if (Math.abs(rect.top) < window.innerHeight * 0.5) {
        isAlreadyInSection = true;
      }
    }

    const computedIsRoute = isRoute || (href.startsWith('/') && !href.startsWith('/#') && href !== currentPath);
    const isReturnToTop = href === '/' && currentPath === '/' && window.scrollY > 0;
    const shouldRunCurtain = (Boolean(target) && !isArticleToArticle && !isAlreadyInSection) || computedIsRoute || isCrossPageHash || isReturnToTop;

    const lenis = (window as LenisWindow).__lenis;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const jumpToHashAfterRoute = (hashSelector: string, onDone?: () => void) => {
      try {
        document.documentElement.classList.add('tj-gate-skip');
        sessionStorage.setItem('hasPreloaded_v4', 'true');
        localStorage.setItem('hasPreloaded_ts_v4', String(Date.now()));
      } catch {
        // Ignore storage errors
      }
      let attempts = 0;
      const snapToHash = (el: HTMLElement) => {
        const activeLenis = (window as LenisWindow).__lenis;
        activeLenis?.resize?.();
        ScrollTrigger.refresh();
        activeLenis?.resize?.();
        if (activeLenis) {
          activeLenis.scrollTo(el, { immediate: true, force: true });
        } else {
          el.scrollIntoView({ behavior: 'auto', block: 'start' });
        }
      };
      const tryLocate = () => {
        if (window.location.pathname === '/') {
          const el = document.querySelector(hashSelector) as HTMLElement | null;
          if (el) {
            requestAnimationFrame(() => {
              snapToHash(el);
              // Re-snap once after Home GSAP sticky tracks finalize height so Lenis limit is exact
              setTimeout(() => {
                const latestEl = document.querySelector(hashSelector) as HTMLElement | null;
                if (latestEl) {
                  snapToHash(latestEl);
                }
                onDone?.();
              }, 110);
            });
            return;
          }
        }
        attempts += 1;
        if (attempts < 120) {
          requestAnimationFrame(tryLocate);
        } else {
          onDone?.();
        }
      };
      requestAnimationFrame(tryLocate);
    };

    const waitForRouteAndHero = (targetPath: string, imageReady: Promise<void>): Promise<void> => {
      return new Promise((resolve) => {
        let finished = false;
        let preloaded = false;
        let minDelayElapsed = false;

        imageReady.then(() => {
          preloaded = true;
        });

        const finish = () => {
          if (finished) return;
          finished = true;
          clearTimeout(maxCapTimer);
          clearTimeout(minBreathTimer);
          resolve();
        };

        // Never trap the user behind the curtain if network or image CDN stalls
        const maxCapTimer = setTimeout(finish, 1800);
        const minBreathTimer = setTimeout(() => {
          minDelayElapsed = true;
        }, 160);

        const checkReady = () => {
          if (finished) return;
          const onTargetRoute = window.location.pathname === targetPath;
          if (!onTargetRoute || !minDelayElapsed) {
            requestAnimationFrame(checkReady);
            return;
          }

          if (targetPath.startsWith('/artikel/')) {
            const heroImg = document.querySelector<HTMLImageElement>(
              `img[data-curtain-hero="${targetPath}"]`
            );
            const domHeroReady = Boolean(heroImg && heroImg.complete && heroImg.naturalWidth > 0);
            if (!domHeroReady) {
              requestAnimationFrame(checkReady);
              return;
            }
            if (typeof heroImg?.decode === 'function') {
              heroImg.decode().then(() => {
                requestAnimationFrame(finish);
              }, finish);
              return;
            }
            if (preloaded || !preloadImage) {
              requestAnimationFrame(finish);
              return;
            }
          }

          if (!preloadImage || preloaded) {
            requestAnimationFrame(finish);
          } else {
            requestAnimationFrame(checkReady);
          }
        };

        requestAnimationFrame(checkReady);
      });
    };

    const leadPanel = leadPanelRef.current;
    const leadBottomCap = leadBottomCapRef.current;
    const leadTopCap = leadTopCapRef.current;
    const mainPanel = mainPanelRef.current;
    const mainBottomCap = mainBottomCapRef.current;
    const mainTopCap = mainTopCapRef.current;
    const content = contentRef.current;

    if (
      shouldRunCurtain &&
      !prefersReducedMotion &&
      leadPanel &&
      leadBottomCap &&
      leadTopCap &&
      mainPanel &&
      mainBottomCap &&
      mainTopCap &&
      content
    ) {
      isAnimating.current = true;
      setIsCurtainActive(true);
      lenis?.stop();

      const targetRoutePath = isCrossPageHash
        ? '/'
        : computedIsRoute
          ? href.split('#')[0] || '/'
          : currentPath;

      if (computedIsRoute || isCrossPageHash) {
        router.prefetch(targetRoutePath);
      }
      const imageReadyPromise = warmHeroImage(preloadImage);

      const allPanels = [leadPanel, mainPanel];
      const allCaps = [leadBottomCap, leadTopCap, mainBottomCap, mainTopCap];
      [...allPanels, ...allCaps].forEach((el) => {
        el.style.willChange = 'transform';
      });

      const logoImage = content.querySelector('.logo-medallion');
      const pulseRing = content.querySelector('.pulse-ring');

      content.style.pointerEvents = 'auto';

      const dropDuration = 0.42;
      const staggerDelay = 0.07;
      const fullCoverTime = dropDuration + staggerDelay;

      const liftCurtain = () => {
        const liftTl = gsap.timeline();
        const liftDuration = 0.44;
        liftTl.to(content, { autoAlpha: 0, duration: 0.2, ease: 'power2.inOut' }, 0);
        [
          { panel: mainPanel, topCap: mainTopCap, offset: 0 },
          { panel: leadPanel, topCap: leadTopCap, offset: 0.07 },
        ].forEach(({ panel, topCap, offset }, idx) => {
          liftTl.to(panel, { yPercent: 105, duration: liftDuration, ease: 'power3.inOut' }, offset);
          liftTl.to(topCap, { scaleY: 1, duration: liftDuration * 0.48, ease: 'power2.out' }, offset);
          liftTl.to(topCap, { scaleY: 0, duration: liftDuration * 0.52, ease: 'power2.in' }, offset + liftDuration * 0.48);

          if (idx === 1) {
            liftTl.add(() => {
              gsap.set(allPanels, { autoAlpha: 0, yPercent: -105 });
              gsap.set(allCaps, { scaleY: 0 });
              [...allPanels, ...allCaps].forEach((el) => {
                el.style.willChange = '';
              });
              content.style.pointerEvents = 'none';
              isAnimating.current = false;
              setIsCurtainActive(false);
              const activeLenis = (window as LenisWindow).__lenis;
              activeLenis?.resize?.();
              activeLenis?.start();
              requestAnimationFrame(() => {
                ScrollTrigger.refresh();
                activeLenis?.resize?.();
              });
            }, offset + liftDuration);
          }
        });
      };

      const dropTl = gsap.timeline();

      // 1. State Awal di Atas Layar
      dropTl.set(allPanels, { autoAlpha: 1, yPercent: -105 });
      dropTl.set(allCaps, { scaleY: 0 });
      dropTl.set(content, { autoAlpha: 0 });
      if (logoImage) dropTl.set(logoImage, { scale: 0.88, opacity: 0 });
      if (pulseRing) dropTl.set(pulseRing, { scale: 1, opacity: 0 });

      // 2. Drop GPU Wave Curtain (Navy Blue Royale -> Midnight Oxford)
      [
        { panel: leadPanel, bottomCap: leadBottomCap, offset: 0 },
        { panel: mainPanel, bottomCap: mainBottomCap, offset: staggerDelay },
      ].forEach(({ panel, bottomCap, offset }) => {
        dropTl.to(panel, { yPercent: 0, duration: dropDuration, ease: 'power3.inOut' }, offset);
        dropTl.to(bottomCap, { scaleY: 1, duration: dropDuration * 0.48, ease: 'power2.out' }, offset);
        dropTl.to(bottomCap, { scaleY: 0, duration: dropDuration * 0.52, ease: 'power2.in' }, offset + dropDuration * 0.48);
      });

      // 3. Reveal Logo & Motif Emas saat tirai menutup
      dropTl.to(content, { autoAlpha: 1, duration: 0.24, ease: 'power2.out' }, dropDuration * 0.45);
      if (logoImage) {
        dropTl.to(logoImage, { scale: 1, opacity: 1, duration: 0.42, ease: 'expo.out' }, dropDuration * 0.45);
      }
      if (pulseRing) {
        dropTl.to(
          pulseRing,
          { scale: 1.85, opacity: 0, duration: 0.45, ease: 'power2.out', startAt: { scale: 1, opacity: 0.7 } },
          fullCoverTime
        );
      }

      // 4. Jalankan Navigasi di balik tirai, tunggu route & foto siap sebelum tirai terangkat
      dropTl.add(() => {
        if (isCrossPageHash && normalizedHash) {
          router.push('/');
          jumpToHashAfterRoute(normalizedHash, () => {
            setTimeout(liftCurtain, 140);
          });
        } else if (computedIsRoute) {
          lenis?.scrollTo(0, { immediate: true, force: true });
          window.scrollTo({ top: 0, behavior: 'auto' });
          router.push(href);
          waitForRouteAndHero(targetRoutePath, imageReadyPromise).then(liftCurtain);
        } else if (href === '/' || href === currentPath) {
          if (lenis) {
            lenis.scrollTo(0, { immediate: true, force: true });
          } else {
            window.scrollTo({ top: 0, behavior: 'auto' });
          }
          setScrolledAttr(false);
          setTimeout(liftCurtain, 220);
        } else if (target) {
          if (lenis) {
            lenis.scrollTo(target, { immediate: true, force: true });
          } else {
            target.scrollIntoView({ behavior: 'auto', block: 'start' });
          }
          setTimeout(liftCurtain, 220);
        } else {
          setTimeout(liftCurtain, 180);
        }
      }, fullCoverTime + 0.04);
    } else if (target) {
      if (lenis) {
        lenis.scrollTo(target, { duration: 0.9 });
      } else {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } else if (isCrossPageHash && normalizedHash) {
      router.push('/');
      jumpToHashAfterRoute(normalizedHash);
    } else if (computedIsRoute || isRoute) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      router.push(href);
    } else if (isReturnToTop) {
      if (lenis) {
        lenis.scrollTo(0, { duration: 0.9 });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, [router, setScrolledAttr, warmHeroImage]);

  useEffect(() => {
    const listener = (e: Event) => {
      const customEvent = e as CustomEvent<{ href: string; isRoute?: boolean; preloadImage?: string }>;
      if (customEvent.detail && customEvent.detail.href) {
        executeTransition(customEvent.detail.href, customEvent.detail.isRoute, customEvent.detail.preloadImage);
      }
    };
    window.addEventListener('navigate-curtain', listener);
    return () => window.removeEventListener('navigate-curtain', listener);
  }, [executeTransition]);

  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setActiveDropdown(null);
    clearHighlight();
    e.currentTarget.blur();
    if (href === '/') {
      setScrolledAttr(false);
    }
    const isRoute = href.startsWith('/') && href !== pathname;
    executeTransition(href, isRoute);
  };

  if (pathname?.startsWith('/admin') || (pathname?.startsWith('/spmb') && !isCurtainActive)) {
    return null;
  }

  // Solid pearl capsule eliminates per-frame fixed backdrop-blur GPU readback on scroll
  const navCapsuleClass =
    'bg-card-bg/95 group-data-[scrolled=true]/nav:bg-card-bg border border-ink/12 shadow-[0_8px_28px_rgba(9,18,41,0.06)] group-data-[scrolled=true]/nav:shadow-[0_12px_36px_rgba(9,18,41,0.10)]';

  return (
    <>
    {!isHiddenRoute && (
    <header
      id="global-navbar"
      ref={navRef}
      data-scrolled="false"
      className={`group/nav fixed top-1 left-0 w-full ${isMobileMenuOpen ? 'z-[9995]' : 'z-[1000]'} px-4 md:px-[58px] pointer-events-none flex justify-center`}
    >
      <div 
        className="relative flex items-center justify-between md:justify-center gap-4 md:gap-6 h-[64px] transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)] w-full md:w-max mx-auto md:px-4 opacity-100 translate-y-0"
      >
        {/* LEFT: Logo */}
        <div className="flex shrink-0 justify-center z-20 pointer-events-none">
          <Link 
            href="/" 
            aria-label={`Beranda ${schoolName}`}
            onClick={(e) => handleNav(e, '/')}
            className="pointer-events-auto relative flex shrink-0 items-center justify-center w-[46px] h-[46px] rounded-full bg-white border border-ink/12 shadow-[0_8px_24px_rgba(9,18,41,0.08)] p-1.5 transition-transform duration-300 hover:scale-105 group focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-4 cursor-pointer"
          >
            {logoSrc ? (
              <img
                src={toSizedCloudinaryUrl(logoSrc, 256)}
                alt={`Logo ${schoolName}`}
                decoding="async"
                className="w-full h-full object-contain"
              />
            ) : (
              <span className="font-heading font-bold text-xs tracking-wider text-navy">{brandMonogram}</span>
            )}
          </Link>
        </div>

        {/* CENTER: Editorial Navigation Capsule */}
        <div className="items-center justify-center z-20 pointer-events-none hidden md:flex">
          <nav 
            ref={desktopNavRef}
            aria-label="Navigasi utama"
            onMouseLeave={() => {
              setActiveDropdown(null);
              clearHighlight();
            }}
            className={`relative pointer-events-auto flex items-center gap-1 h-[46px] px-1.5 rounded-full transition-[background-color,box-shadow] duration-500 ${navCapsuleClass}`}
          >
            {/* Clipped Royal Navy + Cream duplicate layer for zero-flicker pixel-synced text transition */}
            <div
              ref={highlightOverlayRef}
              aria-hidden="true"
              data-nav-highlight="true"
              style={{ clipPath: 'inset(4px 100% 4px 0px round 9999px)' }}
              className="pointer-events-none select-none absolute inset-0 z-20 flex items-center gap-1 px-1.5 rounded-full bg-navy text-cream opacity-0"
            >
              {visibleNavLinks.map((link) => (
                <span
                  key={`hl-${link.label}`}
                  data-nav-highlight-item={link.label}
                  className="flex items-center px-4 py-1.5 text-sm font-heading font-semibold uppercase tracking-[0.11em] whitespace-nowrap"
                >
                  {link.label}
                </span>
              ))}
            </div>
            {visibleNavLinks.map((link) => {
              const hasChildren = Boolean(link.children?.length);
              const isDropdownOpen = hasChildren && activeDropdown === link.label;

              return (
                <div
                  key={link.label}
                  data-nav-item={link.label}
                  onMouseEnter={(e) => {
                    setActiveDropdown(hasChildren ? link.label : null);
                    moveHighlightTo(e.currentTarget);
                    dispatchWarmSection(link.href);
                  }}
                  onMouseLeave={() => {
                    if (hasChildren) {
                      setActiveDropdown((prev) => (prev === link.label ? null : prev));
                    }
                  }}
                  onFocus={(e) => {
                    if (suppressFocusOpenRef.current) {
                      suppressFocusOpenRef.current = false;
                      return;
                    }
                    if (e.target instanceof HTMLElement && e.target.matches(':focus-visible')) {
                      moveHighlightTo(e.currentTarget);
                      setActiveDropdown(hasChildren ? link.label : null);
                    } else if (!hasChildren) {
                      setActiveDropdown(null);
                    }
                  }}
                  onBlur={(e) => {
                    const nextTarget = e.relatedTarget as Node | null;
                    if (!e.currentTarget.contains(nextTarget)) {
                      setActiveDropdown((prev) => (prev === link.label ? null : prev));
                    }
                    if (!desktopNavRef.current?.contains(nextTarget)) {
                      clearHighlight();
                    }
                  }}
                  className="relative group/navitem"
                >
                  <a
                    href={link.href}
                    data-dropdown-trigger={hasChildren ? 'true' : undefined}
                    onClick={(e) => handleNav(e, link.href)}
                    className="relative flex items-center px-4 py-1.5 text-sm font-heading font-semibold uppercase tracking-[0.11em] whitespace-nowrap text-ink/85 cursor-pointer focus-visible:outline-2 focus-visible:outline-navy focus-visible:outline-offset-2 rounded-full"
                  >
                    <span>{link.label}</span>
                  </a>

                  {/* Desktop Dropdown Panel (solid card surface to uphold glass dose cap) */}
                  {link.children && (
                    <div
                      aria-hidden={!isDropdownOpen}
                      className={`absolute top-full left-1/2 -translate-x-1/2 pt-3 transition-[opacity,visibility,transform] duration-200 ease-out z-50 ${
                        isDropdownOpen
                          ? 'opacity-100 visible translate-y-0 pointer-events-auto'
                          : 'opacity-0 invisible translate-y-2 pointer-events-none'
                      }`}
                    >
                      <div className="flex flex-col min-w-[228px] p-1.5 rounded-sm border border-ink/12 bg-card-bg shadow-[0_18px_40px_-12px_rgba(9,18,41,0.16)]">
                        {link.children.map(child => (
                          <a
                            key={child.label}
                            href={child.href}
                            onMouseEnter={() => dispatchWarmSection(child.href)}
                            onFocus={() => dispatchWarmSection(child.href)}
                            onClick={(e) => handleNav(e, child.href)}
                            className="px-4 py-2.5 text-sm font-heading font-semibold tracking-[0.08em] uppercase text-ink/85 hover:bg-navy hover:text-cream focus-visible:bg-navy focus-visible:text-cream rounded-sm transition-[background-color,color] duration-200 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-navy"
                          >
                            {child.label}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* RIGHT: Architectural Daftar CTA & Labeled Mobile Trigger */}
        <div className="flex shrink-0 items-center justify-center gap-3 z-20 pointer-events-none">
          <a
            href="#daftar"
            onClick={(e) => handleNav(e, '#daftar')}
            className="pointer-events-auto relative hidden md:inline-flex px-6 h-[44px] rounded-sm overflow-hidden group shrink-0 items-center justify-center bg-dark-ink text-cream shadow-[0_8px_20px_rgba(9,18,41,0.14)] cursor-pointer transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
          >
            <span className="relative z-10 text-sm font-heading font-semibold uppercase tracking-[0.12em]">
              Daftar
            </span>
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-royale translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)]"
            />
          </a>

          {/* Mobile Labeled Menu Toggle (min 44px target per R-03 & antislop-layoutmobile) */}
          <button 
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden pointer-events-auto relative min-w-[44px] min-h-[44px] px-3.5 inline-flex items-center justify-center gap-2 rounded-sm transition-colors duration-200 text-ink bg-card-bg/95 border border-ink/12 shadow-[0_8px_20px_rgba(9,18,41,0.08)] cursor-pointer focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
            aria-label={isMobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            <span className="font-heading text-sm font-semibold uppercase tracking-[0.1em]">
              {isMobileMenuOpen ? 'Tutup' : 'Menu'}
            </span>
          </button>
        </div>
      </div>
    </header>
    )}

      {/* Cinematic Curved Wave GPU Panels (Layer 1: Navy Blue Royale, Layer 2: Midnight Oxford) */}
      <div
        ref={leadPanelRef}
        aria-hidden="true"
        className="fixed inset-0 w-full h-[100dvh] z-[9997] pointer-events-none invisible bg-navy"
      >
        <div
          ref={leadTopCapRef}
          className="absolute left-0 w-full h-[22dvh] bottom-[calc(100%-2px)] origin-bottom pointer-events-none"
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full block">
            <path d="M 0 0 L 0 100 L 100 100 L 100 0 Q 50 100 0 0 Z" fill="var(--navy)" />
            <path d="M 0 0 Q 50 100 100 0" fill="none" stroke="#c79a45" strokeOpacity="0.45" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
        <div
          ref={leadBottomCapRef}
          className="absolute left-0 w-full h-[22dvh] top-[calc(100%-2px)] origin-top pointer-events-none"
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full block">
            <path d="M 0 0 Q 50 100 100 0 Z" fill="var(--navy)" />
            <path d="M 0 0 Q 50 100 100 0" fill="none" stroke="#c79a45" strokeOpacity="0.55" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
      </div>

      <div
        ref={mainPanelRef}
        aria-hidden="true"
        className="fixed inset-0 w-full h-[100dvh] z-[9998] pointer-events-none invisible bg-dark-ink-2"
      >
        <div
          ref={mainTopCapRef}
          className="absolute left-0 w-full h-[22dvh] bottom-[calc(100%-2px)] origin-bottom pointer-events-none"
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full block">
            <path d="M 0 0 L 0 100 L 100 100 L 100 0 Q 50 100 0 0 Z" fill="var(--ink-2)" />
          </svg>
        </div>
        <div
          ref={mainBottomCapRef}
          className="absolute left-0 w-full h-[22dvh] top-[calc(100%-2px)] origin-top pointer-events-none"
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full block">
            <path d="M 0 0 Q 50 100 100 0 Z" fill="var(--ink-2)" />
            <path d="M 0 0 Q 50 100 100 0" fill="none" stroke="#c79a45" strokeOpacity="0.35" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
      </div>

      {/* Page Transition Centerpiece Overlay */}
      <div 
        ref={contentRef}
        className="fixed inset-0 w-full h-[100dvh] z-[9999] pointer-events-none flex flex-col items-center justify-center invisible opacity-0 overflow-hidden"
      >
        <IslamicPattern color="#c79a45" opacity={0.08} />
        <div 
          className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_20%,rgba(5,11,28,0.88)_100%)]" 
        />
        <div className="logo-wrapper relative flex flex-col items-center justify-center">
          <div className="relative flex items-center justify-center">
            <div className="pulse-ring absolute w-48 h-48 rounded-full border border-gold/50 opacity-0" />
            <div className="logo-medallion relative flex items-center justify-center w-44 h-44 rounded-full bg-white border border-gold/60 shadow-[0_24px_60px_rgba(5,11,28,0.55)] p-6">
              {logoSrc ? (
                <img
                  src={toSizedCloudinaryUrl(logoSrc, 512)}
                  alt={`Logo ${schoolName}`}
                  decoding="async"
                  className="relative z-10 h-28 w-auto object-contain"
                />
              ) : (
                <span className="relative z-10 font-heading font-bold text-4xl tracking-widest text-navy">{brandMonogram}</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Full-Screen Mobile Menu Overlay */}
      <div 
        aria-hidden={!isMobileMenuOpen || isHiddenRoute}
        className={`fixed inset-0 z-[9990] flex flex-col justify-center items-center transition-[opacity,visibility,transform] duration-700 ease-[cubic-bezier(0.85,0,0.15,1)] md:hidden bg-dark-ink-2 ${
          !isHiddenRoute && isMobileMenuOpen ? 'visible opacity-100 pointer-events-auto translate-y-0' : 'invisible opacity-0 pointer-events-none translate-y-[-100%]'
        }`}
      >
        <IslamicPattern color="var(--gold)" opacity={0.09} />
        <nav aria-label="Navigasi seluler" className="flex flex-col items-center gap-6 w-full px-8 relative z-10 overflow-y-auto max-h-[85dvh] pt-16 pb-10">
          {visibleNavLinks.map((link, i) => (
            <div 
              key={link.label} 
              className="flex flex-col items-center gap-3 w-full relative"
              style={{
                transitionDelay: isMobileMenuOpen ? `${100 + (i * 50)}ms` : '0ms',
                transform: isMobileMenuOpen ? 'translateY(0)' : 'translateY(30px)',
                opacity: isMobileMenuOpen ? 1 : 0,
                transitionProperty: 'transform, opacity',
                transitionDuration: '600ms',
                transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)'
              }}
            >
              <a
                href={link.href}
                onClick={(e) => {
                  setIsMobileMenuOpen(false);
                  handleNav(e, link.href);
                }}
                className="text-2xl sm:text-3xl font-heading font-bold text-cream uppercase tracking-widest inline-block"
              >
                {link.label}
              </a>
              
              {/* Mobile Submenu */}
              {link.children && (
                <div className="flex flex-col items-center gap-2.5">
                  {link.children.map(child => (
                    <a
                      key={child.label}
                      href={child.href}
                      onClick={(e) => {
                        setIsMobileMenuOpen(false);
                        handleNav(e, child.href);
                      }}
                      className="text-base sm:text-lg font-heading text-cream/80 hover:text-cream uppercase tracking-wider transition-colors"
                    >
                      {child.label}
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}
          
          <div 
            className="w-1/2 h-px my-2 origin-center bg-[linear-gradient(90deg,transparent,var(--gold),transparent)]" 
            style={{
              transitionDelay: isMobileMenuOpen ? '500ms' : '0ms',
              transform: isMobileMenuOpen ? 'scaleX(1)' : 'scaleX(0)',
              opacity: isMobileMenuOpen ? 1 : 0,
              transitionProperty: 'transform, opacity',
              transitionDuration: '700ms'
            }} 
          />
          
          <a
            href="#daftar"
            onClick={(e) => {
              setIsMobileMenuOpen(false);
              handleNav(e, '#daftar');
            }}
            className="min-h-[48px] inline-flex items-center justify-center px-10 py-4 rounded-sm font-heading font-semibold text-sm uppercase tracking-[0.16em] border border-gold-soft/40 bg-navy text-cream cursor-pointer transition-colors hover:bg-gold hover:text-ink focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-2"
            style={{
              transitionDelay: isMobileMenuOpen ? '600ms' : '0ms',
              transform: isMobileMenuOpen ? 'translateY(0)' : 'translateY(30px)',
              opacity: isMobileMenuOpen ? 1 : 0,
              transitionProperty: 'transform, opacity, background-color, color',
              transitionDuration: '600ms',
              transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)'
            }}
          >
            Daftar Sekarang
          </a>
        </nav>
      </div>
    </>
  );
};
