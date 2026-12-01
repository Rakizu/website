'use client';

import React, { useRef, useState, useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { IslamicPattern } from '@/components/ui/IslamicPattern';
import { Menu, X } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const navLinks = [
  { 
    label: 'Profil', 
    href: '#visi',
    children: [
      { label: 'Visi & Misi', href: '#visi' },
      { label: 'Tim Pendidik', href: '#guru' },
      { label: 'Jejaring Alumni', href: '#alumni' },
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
}

export const Navbar = ({
  logoSrc = '/uploads/school-logo.png',
  schoolName = 'SMPIT Thoriqul Jannah',
}: NavbarProps) => {
  const navRef = useRef<HTMLElement>(null);
  const curtainRef = useRef<SVGSVGElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const isAnimating = useRef(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const setScrolledAttr = (scrolled: boolean) => {
    if (!navRef.current) return;
    navRef.current.dataset.scrolled = scrolled ? 'true' : 'false';
  };

  // Effect untuk mempercepat animasi (skip) saat baru pindah halaman via Navbar
  useEffect(() => {
    if (sessionStorage.getItem('skipNextReveal') === 'true') {
      sessionStorage.removeItem('skipNextReveal');
      const interval = setInterval(() => {
        ScrollTrigger.getAll().forEach(t => {
          if (t.isActive && t.animation) {
            t.animation.progress(1);
          }
        });
      }, 50);
      setTimeout(() => clearInterval(interval), 1500);
    }
  }, [pathname]);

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

  useGSAP(() => {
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

    // Initialize curtain safely out of sight only if not currently animating a transition
    if (curtainRef.current && !isAnimating.current) {
      gsap.set(curtainRef.current, { autoAlpha: 0 });
      curtainRef.current.querySelectorAll('path').forEach(p => p.setAttribute("d", "M 0 0 L 100 0 L 100 0 Q 50 0 0 0 Z"));
    }
  }, { scope: navRef, dependencies: [pathname] });

  const shouldHideNav = false; // Navbar is always visible but naturally hidden behind GatePage initially

  const executeTransition = (href: string, isRoute: boolean = false) => {
    if (isAnimating.current) return;
    
    // Gunakan window.location.pathname agar selalu fresh dan terhindar dari stale closure di useEffect
    const currentPath = window.location.pathname;
    
    // Pengecualian khusus: Jika di halaman artikel dan klik navbar Artikel, tetap di halaman (gulir ke grid bawah)
    const isArticleToArticle = currentPath.startsWith('/artikel') && href === '#artikel';
    const isCrossPageHash = currentPath !== '/' && href.startsWith('#') && !isArticleToArticle;
    
    // Cegah error "not a valid selector" jika href adalah '/'
    const isValidSelector = href.startsWith('#');
    const target = (!isRoute && !isCrossPageHash && isValidSelector) ? document.querySelector(href) : null;
    
    // Cek apakah pengunjung sudah berada di section tersebut (rect.top berada di dekat area pandang)
    let isAlreadyInSection = false;
    if (target) {
      const rect = target.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      // Jika jarak atas elemen kurang dari setengah layar, berarti kita sedang melihatnya
      if (Math.abs(rect.top) < viewportHeight * 0.5) {
        isAlreadyInSection = true;
      }
    }
    
    // Tirai dipicu jika: rute berubah, lompat dari halaman lain, target valid TAPI belum dilihat, atau kembali ke atas
    const computedIsRoute = isRoute || (href.startsWith('/') && href !== currentPath);
    const isReturnToTop = href === '/' && currentPath === '/' && window.scrollY > 0;
    const shouldRunCurtain = (target && !isArticleToArticle && !isAlreadyInSection) || computedIsRoute || isCrossPageHash || isReturnToTop;
    
    if (shouldRunCurtain && curtainRef.current && contentRef.current) {
      isAnimating.current = true;
      const svg = curtainRef.current;
      const paths = [
        svg.querySelector('.layer-gold') as SVGPathElement,
        svg.querySelector('.layer-ink') as SVGPathElement
      ];
      
      const content = contentRef.current;
      const logoWrapper = content.querySelector('.logo-wrapper');
      const logoImage = content.querySelector('.logo-wrapper img');
      const pulseRing = content.querySelector('.pulse-ring');
      
      content.style.pointerEvents = 'auto'; // Block clicks
      
      const tl = gsap.timeline();
      const easeInOut = "power4.inOut";
      const duration = 1.0;
      const staggerDelay = 0.12;
      
      // 1. Initial State
      tl.set(svg, { autoAlpha: 1 });
      tl.set(content, { autoAlpha: 0 });
      tl.set(logoImage, { scale: 0.85, opacity: 0 });
      tl.set(pulseRing, { scale: 1, opacity: 0 });
      paths.forEach(p => p?.setAttribute("d", "M 0 0 L 100 0 L 100 0 Q 50 0 0 0 Z"));
      
      // 2. Liquid Drop (IN)
      paths.forEach((path, index) => {
         if (!path) return;
         const progress = { value: 0 };
         tl.to(progress, {
            value: 100,
            duration: duration,
            ease: easeInOut,
            onUpdate: () => {
               // AWWWARDS STANDARD: Pure sine wave for perfect symmetrical liquid sweep
               const x = progress.value / 100;
               const bow = Math.sin(x * Math.PI) * 150; // Deep elegant curve
               path.setAttribute("d", `M 0 0 L 100 0 L 100 ${progress.value} Q 50 ${progress.value + bow} 0 ${progress.value} Z`);
            }
         }, index * staggerDelay);
      });
      
      // 3. Reveal Content (Logo & Vignette fade in as the curtain covers the screen)
      tl.to(content, { autoAlpha: 1, duration: 0.5, ease: "power2.out" }, duration * 0.4);
      tl.to(logoImage, { scale: 1, opacity: 1, duration: 1.2, ease: "expo.out" }, duration * 0.4);
      
      // 4. Centerpiece Micro-interactions
      const contentReadyTime = duration + staggerDelay; 
      tl.to(pulseRing, {
         scale: 2, opacity: 0, duration: 0.8, ease: "power2.out", startAt: { scale: 1, opacity: 0.8 }
      }, contentReadyTime);
      
      // 5. Trigger Routing / Scrolling in the background
      tl.add(() => {
         const syncAnimations = () => {
           requestAnimationFrame(() => {
             requestAnimationFrame(() => {
               ScrollTrigger.getAll().forEach(t => {
                 if (t.animation) {
                   t.animation.progress(t.progress);
                 }
               });
             });
           });
         };
         
         const resetToTopAnimations = () => {
           requestAnimationFrame(() => {
             requestAnimationFrame(() => {
               ScrollTrigger.getAll().forEach(t => {
                 if (t.animation) {
                   t.animation.progress(0);
                 }
               });
             });
           });
         };

         if (isCrossPageHash) {
           sessionStorage.setItem('skipNextReveal', 'true');
           router.push('/');
           setTimeout(() => {
             const t = document.querySelector(href);
             if (t) {
               t.scrollIntoView({ behavior: 'auto', block: 'start' });
               ScrollTrigger.refresh();
               syncAnimations();
             }
           }, 600);
          } else if (computedIsRoute) {
            sessionStorage.setItem('skipNextReveal', 'true');
            router.push(href);
          } else if (href === '/' || href === currentPath) {
            window.scrollTo({ top: 0, behavior: 'auto' });
            setScrolledAttr(false);
            ScrollTrigger.refresh();
            resetToTopAnimations();
          } else if (target) {
            target.scrollIntoView({ behavior: 'auto', block: 'start' });
            ScrollTrigger.refresh();
            syncAnimations();
          }
      }, contentReadyTime + 0.2);
      
      // 6. Liquid Lift (OUT)
      const reversePaths = [...paths].reverse();
      const liftStartTime = contentReadyTime + 0.8;
      
      // Fade out content perfectly seamlessly as the lift begins
      tl.to(content, { autoAlpha: 0, duration: 0.5, ease: "power2.inOut" }, liftStartTime);
      
      reversePaths.forEach((path, index) => {
         if (!path) return;
         const liftProgress = { value: 0 };
         tl.to(liftProgress, {
            value: 100,
            duration: duration,
            ease: easeInOut,
            onUpdate: () => {
               const x = liftProgress.value / 100;
               const bow = Math.sin(x * Math.PI) * 150; 
               // Lift animation: The liquid drains downwards seamlessly
               path.setAttribute("d", `M 0 ${liftProgress.value} Q 50 ${liftProgress.value + bow} 100 ${liftProgress.value} L 100 100 L 0 100 Z`);
            },
            onComplete: index === 1 ? () => {
               gsap.set(svg, { autoAlpha: 0 });
               content.style.pointerEvents = 'none';
               isAnimating.current = false;
               
               // Bypassing radar for GatePage since it might pierce through fading elements
               // GSAP ScrollTrigger will auto-update the theme based on position after jump
            } : undefined
         }, liftStartTime + (index * staggerDelay));
      });
    } else if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (isRoute) {
      router.push(href);
    } else if (isCrossPageHash) {
      router.push('/');
      setTimeout(() => {
        const t = document.querySelector(href);
        if (t) {
          t.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 600);
    } else if (computedIsRoute) {
      router.push(href);
    } else if (isReturnToTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const listener = (e: Event) => {
      const customEvent = e as CustomEvent<{ href: string, isRoute?: boolean }>;
      if (customEvent.detail && customEvent.detail.href) {
        executeTransition(customEvent.detail.href, customEvent.detail.isRoute);
      }
    };
    window.addEventListener('navigate-curtain', listener);
    return () => window.removeEventListener('navigate-curtain', listener);
  }, []);

  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    if (href === '/') {
      setScrolledAttr(false);
    }
    const isRoute = href.startsWith('/') && href !== pathname;
    executeTransition(href, isRoute);
  };

  // Warm Parchment Editorial Translucent Capsule (1 glass surface per screen per R-10, WCAG AA ink contrast on light & dark chapters)
  const navCapsuleClass =
    'bg-[#fbf6ec]/88 group-data-[scrolled=true]/nav:bg-[#fbf6ec]/96 backdrop-blur-md border border-ink/10 shadow-[0_8px_28px_rgba(34,26,20,0.06)] group-data-[scrolled=true]/nav:shadow-[0_12px_36px_rgba(34,26,20,0.10)]';

  return (
    <header
      id="global-navbar"
      ref={navRef}
      data-scrolled="false"
      className="group/nav fixed top-1 left-0 w-full z-[1000] px-4 md:px-[58px] pointer-events-none flex justify-center will-change-transform"
    >
      {/* Cinematic Liquid Color Cascade (SVG) */}
      <svg 
        className="fixed inset-0 w-full h-[100dvh] scale-[1.02] z-[9998] pointer-events-none invisible opacity-0"
        viewBox="0 0 100 100" 
        preserveAspectRatio="none"
        ref={curtainRef}
      >
        <path className="layer-gold" d="M 0 0 L 100 0 L 100 0 Q 50 0 0 0 Z" fill="#c79a45" />
        <path className="layer-ink" d="M 0 0 L 100 0 L 100 0 Q 50 0 0 0 Z" fill="var(--ink)" />
      </svg>

      {/* Main Content (Transparent Overlay) */}
      <div 
        ref={contentRef}
        className="fixed inset-0 w-full h-[100dvh] z-[9999] pointer-events-none flex flex-col items-center justify-center invisible opacity-0 overflow-hidden"
      >
        {/* 1. Background Pattern */}
        <IslamicPattern color="#c79a45" opacity={0.04} />
        
        {/* 2. Cinematic Spotlight/Vignette */}
        <div 
          className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_20%,rgba(0,0,0,0.85)_100%)]" 
        />

        {/* 3. Center Emblem */}
        <div className="logo-wrapper relative flex flex-col items-center justify-center">
          <div className="relative flex items-center justify-center">
            {/* Elegant radar pulse */}
            <div className="pulse-ring absolute w-48 h-48 rounded-full border border-accent-gold/50 opacity-0" />
            
            {/* Core Emblem Container */}
            <div className="relative flex items-center justify-center w-44 h-44 rounded-full bg-white border border-gold/60 shadow-[0_24px_60px_rgba(0,0,0,0.45)] p-6">
              <img src={logoSrc} alt={`Logo ${schoolName}`} className="relative z-10 h-28 w-auto object-contain" />
            </div>
          </div>
        </div>
      </div>

      <div 
        className="relative flex items-center justify-between md:justify-center gap-4 md:gap-6 h-[64px] transition-all duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)] w-full md:w-max mx-auto md:px-4 opacity-100 translate-y-0"
      >
        {/* LEFT: Logo */}
        <div className="flex shrink-0 justify-center z-20 pointer-events-none">
          <Link 
            href="/" 
            aria-label={`Beranda ${schoolName}`}
            onClick={(e) => handleNav(e, '/')}
            className="pointer-events-auto relative flex shrink-0 items-center justify-center w-[46px] h-[46px] rounded-full bg-white border border-ink/12 shadow-[0_8px_24px_rgba(34,26,20,0.08)] p-1.5 transition-transform duration-300 hover:scale-105 group focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-4 cursor-pointer"
          >
            <img src={logoSrc} alt={`Logo ${schoolName}`} className="w-full h-full object-contain" />
          </Link>
        </div>

        {/* CENTER: Warm Parchment Editorial Navigation Capsule */}
        <div className="items-center justify-center z-20 pointer-events-none hidden md:flex">
          <nav 
            aria-label="Navigasi utama"
            className={`pointer-events-auto flex items-center gap-1 h-[46px] px-2 rounded-full transition-all duration-500 ${navCapsuleClass}`}
          >
            {navLinks.map((link) => (
              <div key={link.label} className="relative group">
                <a
                  href={link.href}
                  onClick={(e) => handleNav(e, link.href)}
                  className="relative flex items-center px-4 py-2 text-[13px] font-heading font-semibold uppercase tracking-[0.14em] transition-colors duration-200 text-ink/80 hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2 rounded-full"
                >
                  <span className="relative z-10">{link.label}</span>
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1.5 left-4 right-4 h-px bg-gold origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out"
                  />
                </a>

                {/* Desktop Dropdown Panel (solid card surface to uphold glass dose cap) */}
                {link.children && (
                  <div className="absolute top-full left-1/2 -translate-x-1/2 pt-3 opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-all duration-200 ease-out translate-y-2 group-hover:translate-y-0 group-focus-within:translate-y-0 z-50">
                    <div className="flex flex-col min-w-[216px] p-1.5 rounded-sm border border-ink/12 bg-[#fbf6ec] shadow-[0_18px_40px_-12px_rgba(34,26,20,0.16)]">
                      {link.children.map(child => (
                        <a 
                          key={child.label}
                          href={child.href}
                          onClick={(e) => handleNav(e, child.href)}
                          className="px-4 py-2.5 text-xs font-heading font-semibold tracking-[0.12em] uppercase text-ink/80 hover:text-ink hover:bg-muted/70 rounded-sm transition-colors duration-200 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-ink"
                        >
                          {child.label}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </nav>
        </div>

        {/* RIGHT: Architectural Daftar CTA & Labeled Mobile Trigger */}
        <div className="flex shrink-0 items-center justify-center gap-3 z-20 pointer-events-none">
          <a
            href="#daftar"
            onClick={(e) => handleNav(e, '#daftar')}
            className="pointer-events-auto relative hidden md:inline-flex px-6 h-[44px] rounded-sm overflow-hidden group shrink-0 items-center justify-center bg-ink text-cream shadow-[0_8px_20px_rgba(34,26,20,0.12)] cursor-pointer transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
          >
            <span className="relative z-10 text-xs font-heading font-semibold uppercase tracking-[0.16em]">
              Daftar
            </span>
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-sage-deep translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)]"
            />
          </a>

          {/* Mobile Labeled Menu Toggle (min 44px target per R-03 & antislop-layoutmobile) */}
          <button 
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden pointer-events-auto relative min-w-[44px] min-h-[44px] px-3.5 inline-flex items-center justify-center gap-2 rounded-sm transition-colors duration-200 text-ink bg-[#fbf6ec]/95 border border-ink/12 shadow-[0_8px_20px_rgba(34,26,20,0.08)] cursor-pointer focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
            aria-label={isMobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            <span className="font-heading text-xs font-semibold uppercase tracking-[0.14em]">
              {isMobileMenuOpen ? 'Tutup' : 'Menu'}
            </span>
          </button>
        </div>
      </div>

      {/* Full-Screen Mobile Menu Overlay */}
      <div 
        aria-hidden={!isMobileMenuOpen}
        className={`fixed inset-0 z-[9990] flex flex-col justify-center items-center transition-all duration-700 ease-[cubic-bezier(0.85,0,0.15,1)] md:hidden bg-ink ${
          isMobileMenuOpen ? 'visible opacity-100 pointer-events-auto translate-y-0' : 'invisible opacity-0 pointer-events-none translate-y-[-100%]'
        }`}
      >
        <IslamicPattern color="var(--gold)" opacity={0.05} />
        <nav aria-label="Navigasi seluler" className="flex flex-col items-center gap-8 w-full px-8 relative z-10 overflow-y-auto max-h-[80vh] pb-10">
          {navLinks.map((link, i) => (
            <div 
              key={link.label} 
              className="flex flex-col items-center gap-4 w-full relative"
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
                className="text-3xl sm:text-4xl font-heading font-bold text-cream uppercase tracking-widest inline-block"
              >
                {link.label}
              </a>
              
              {/* Mobile Submenu */}
              {link.children && (
                <div className="flex flex-col items-center gap-3">
                  {link.children.map(child => (
                    <a
                      key={child.label}
                      href={child.href}
                      onClick={(e) => {
                        setIsMobileMenuOpen(false);
                        handleNav(e, child.href);
                      }}
                      className="text-lg sm:text-xl font-heading text-cream/75 hover:text-cream uppercase tracking-wider transition-colors"
                    >
                      {child.label}
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}
          
          <div 
            className="w-1/2 h-px my-4 origin-center bg-[linear-gradient(90deg,transparent,var(--gold),transparent)]" 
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
            className="min-h-[48px] inline-flex items-center justify-center px-10 py-4 rounded-sm font-heading font-semibold text-sm uppercase tracking-[0.16em] border border-gold/30 bg-sage-deep text-cream cursor-pointer transition-colors hover:bg-gold hover:text-ink"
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

    </header>
  );
};
