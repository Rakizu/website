'use client';

import React, { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { usePathname } from 'next/navigation';

gsap.registerPlugin(ScrollTrigger);

const navLinks = [
  { label: 'Visi', href: '#visi' },
  { label: 'Fasilitas', href: '#fasilitas' },
  { label: 'Guru', href: '#guru' },
  { label: 'Kurikulum', href: '#kurikulum' },
  { label: 'Akademik', href: '#ekskul-akademik' },
  { label: 'Ekskul', href: '#ekskul-non-akademik' },
  { label: 'Prestasi', href: '#hall-of-fame' },
  { label: 'Artikel', href: '#artikel' },
];
export interface FooterProps {
  schoolName?: string;
  tagline?: string;
  npsn?: string;
  address?: string;
  contactEmail?: string;
}

export const Footer = ({
  schoolName = 'SMP IT Thoriqul Jannah',
  tagline = 'Mencetak Generasi Sholeh, Mandiri, Kreatif, dan Berprestasi.',
  npsn = '70054289',
  address = 'Jl. Lamatti, Kel. Bongki, Kec. Sinjai Utara, Kode Pos 92615',
  contactEmail = 'admin@thoriquljannah.sch.id',
}: FooterProps) => {
  const container = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const isDisabledRoute = pathname?.startsWith('/admin') || pathname?.startsWith('/spmb');
  const isCompact = pathname?.startsWith('/artikel');
  
  useGSAP(() => {
    if (!container.current || isCompact || isDisabledRoute) return;
    
    const text = container.current.querySelector('.footer-text');
    
    // Efek "Tiang Didirikan" (3D Hinge / Swing Up)
    gsap.fromTo(text,
      { opacity: 0, rotationX: -90, transformPerspective: 1000, transformOrigin: "bottom center" },
      { 
        opacity: 1, 
        rotationX: 0,
        duration: 1.8, 
        ease: "back.out(1.4)", // Memberikan sedikit pantulan layaknya tiang yang baru tegak
        scrollTrigger: {
          trigger: container.current,
          start: "top 75%",
          once: true,
        }
      }
    );
  }, { scope: container });

  if (isDisabledRoute) {
    return null;
  }

  return (
    <footer ref={container} data-theme="dark" className={`bg-dark-ink-2 text-card-bg ${isCompact ? 'pt-16 md:pt-24' : 'pt-32 md:pt-48'} pb-12 border-t border-white/10 overflow-hidden relative`}>
      {/* Ambient radial gold spotlight (zero-blur GPU gradient wash) */}
      <div
        aria-hidden="true"
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,rgba(199,154,69,0.09)_0%,transparent_70%)] pointer-events-none"
      />
      
      <div className="max-w-[1200px] mx-auto px-6 md:px-16 flex flex-col items-center text-center relative z-10">
        
        {/* Massive Footer Typography (Hidden on compact mode) */}
        {!isCompact && (
          <div className="overflow-hidden mb-16 md:mb-24 perspective-[1000px]">
            <h2 className="footer-text origin-bottom text-[12vw] font-heading font-black uppercase tracking-tighter leading-[0.8] text-white">
              Mari Melangkah
            </h2>
          </div>
        )}
        
        <div className={`flex flex-col md:flex-row justify-between w-full ${isCompact ? 'mt-4' : 'mt-12 pt-16 border-t border-white/10'} gap-16 md:gap-12 text-left`}>
          
          <div className="max-w-sm">
            <div className="font-heading font-bold text-3xl mb-6 text-white tracking-tight">{schoolName}</div>
            <p className="text-mist leading-relaxed mb-8 text-lg font-body max-w-[35ch]">
              {tagline} Sebuah langkah nyata untuk masa depan.
            </p>
            <div className="inline-flex items-center gap-3 bg-white/5 border border-white/12 px-4 py-2 rounded-full">
              <span aria-hidden="true" className="w-2 h-2 rotate-45 bg-gold inline-block" />
              <span className="text-sm font-semibold uppercase tracking-[0.16em] text-card-bg/90">
                NPSN: {npsn}
              </span>
            </div>
          </div>

          <div className="flex flex-col md:flex-row gap-16 md:gap-32">
            <div className="flex flex-col gap-8">
              <h4 className="text-sm uppercase tracking-[0.16em] font-semibold text-mist/85">Navigasi</h4>
              <div className="grid grid-cols-2 gap-x-16 gap-y-5">
                {navLinks.map(link => (
                  <a 
                    key={link.label} 
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      window.dispatchEvent(
                        new CustomEvent('navigate-curtain', { detail: { href: link.href } })
                      );
                    }}
                    className="group relative flex items-center text-card-bg/85 hover:text-gold-soft transition-colors duration-300 font-body text-lg rounded-sm focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-4"
                  >
                    <span className="relative overflow-hidden">
                      {link.label}
                      <span aria-hidden="true" className="absolute bottom-0 left-0 w-full h-[1px] bg-gold-soft origin-right scale-x-0 group-hover:scale-x-100 group-hover:origin-left transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)]" />
                    </span>
                  </a>
                ))}
              </div>
            </div>
            
            <div className="flex flex-col gap-8">
              <h4 className="text-sm uppercase tracking-[0.16em] font-semibold text-mist/85">Kontak & Lokasi</h4>
              <div className="flex flex-col gap-5 text-mist max-w-[250px] font-body text-base">
                <p className="leading-relaxed">
                  {address}
                </p>
                <a href={`mailto:${contactEmail}`} className="hover:text-gold-soft transition-colors mt-2 inline-flex items-center gap-3 group rounded-sm focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-4">
                  <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-gold/20 transition-colors duration-500">
                    <svg aria-hidden="true" className="w-4 h-4 text-mist group-hover:text-gold-soft transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <span className="text-sm font-medium">Kirim Email</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="w-full flex flex-col md:flex-row items-center justify-between mt-24 pt-8 border-t border-white/10 text-sm text-mist/80 font-body">
          <p>&copy; {new Date().getFullYear()} {schoolName}. All rights reserved.</p>
          <div className="flex gap-8 mt-6 md:mt-0">
            <a
              href="#visi"
              onClick={(e) => {
                e.preventDefault();
                window.dispatchEvent(new CustomEvent('navigate-curtain', { detail: { href: '#visi' } }));
              }}
              className="hover:text-white transition-colors relative after:content-[''] after:absolute after:-right-4 after:top-1/2 after:-translate-y-1/2 after:w-1 after:h-1 after:bg-mist/40 after:rounded-full focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-4"
            >
              Kebijakan Privasi
            </a>
            <a
              href="#daftar"
              onClick={(e) => {
                e.preventDefault();
                window.dispatchEvent(new CustomEvent('navigate-curtain', { detail: { href: '#daftar' } }));
              }}
              className="hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-gold-soft focus-visible:outline-offset-4"
            >
              Syarat &amp; Ketentuan
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
