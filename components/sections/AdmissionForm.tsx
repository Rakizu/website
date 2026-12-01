'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { IslamicPattern } from '@/components/ui/IslamicPattern';

gsap.registerPlugin(ScrollTrigger);

const DEFAULT_SPMB_WA = '6285326999906';
const DEFAULT_SPMB_DESC =
  'Pendaftaran siswa baru tahun ajaran 2026/2027 telah dibuka. Amankan kursi untuk putra-putri Anda.';

interface AdmissionFormProps {
  judul?: string;
  deskripsi?: string;
  whatsapp?: string;
  tahunAjaran?: string;
}

export const AdmissionForm: React.FC<AdmissionFormProps> = ({
  judul = 'Waktunya Memilih.',
  deskripsi = DEFAULT_SPMB_DESC,
  whatsapp: officialWhatsapp = DEFAULT_SPMB_WA,
  tahunAjaran = '2026/2027',
}) => {
  const router = useRouter();
  const container = useRef<HTMLElement>(null);
  const [namaAnak, setNamaAnak] = useState('');
  const [namaOrtu, setNamaOrtu] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(
    null
  );

  useGSAP(() => {
    if (!container.current) return;

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: container.current,
        start: 'top 75%',
        once: true,
      },
    });

    tl.fromTo(
      container.current.querySelectorAll('.spmb-reveal'),
      { y: 60, opacity: 0 },
      { y: 0, opacity: 1, stagger: 0.15, duration: 1.2, ease: 'power3.out' }
    );

    tl.to(
      '.spmb-line',
      {
        scaleX: 1,
        stagger: 0.08,
        duration: 0.9,
        ease: 'power4.inOut',
      },
      '-=0.8'
    );
  }, { scope: container });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanAnak = namaAnak.trim();
    const cleanOrtu = namaOrtu.trim();
    const cleanWa = whatsapp.trim();

    if (!cleanAnak || !cleanOrtu || !cleanWa) {
      setFeedback({
        type: 'error',
        message: 'Lengkapi nama anak, nama orang tua, dan nomor WhatsApp terlebih dahulu.',
      });
      return;
    }

    const digitsOnly = cleanWa.replace(/\D/g, '');
    if (digitsOnly.length < 8) {
      setFeedback({
        type: 'error',
        message: 'Masukkan nomor WhatsApp aktif yang valid (minimal 8 digit).',
      });
      return;
    }

    const params = new URLSearchParams({
      nama: cleanAnak,
      ortu: cleanOrtu,
      wa: cleanWa,
    });

    setFeedback({
      type: 'success',
      message: 'Mengarahkan ke formulir resmi SPMB SMP IT Thoriqul Jannah...',
    });

    router.push(`/spmb?${params.toString()}`);
  };

  const cleanWaTarget = officialWhatsapp.replace(/\D/g, '') || DEFAULT_SPMB_WA;

  return (
    <section
      id="daftar"
      data-theme="dark"
      ref={container}
      className="py-32 md:py-48 bg-navy text-pure-surface relative overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_70%_58%_at_50%_30%,rgba(28,66,158,0.38),transparent_68%)] pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_50%,rgba(4,10,26,0.48)_100%)] pointer-events-none"
      />
      <IslamicPattern color="#c79a45" opacity={0.095} />
      <div className="absolute top-0 right-0 w-1/2 h-full bg-card-bg/5 skew-x-12 translate-x-1/4 pointer-events-none" />

      <div className="max-w-[800px] mx-auto px-6 md:px-16 relative z-10 text-center">
        <h2 className="spmb-reveal text-5xl md:text-7xl font-heading font-medium tracking-tighter mb-6">
          {judul}
        </h2>
        <p className="spmb-reveal text-lg md:text-xl lg:text-[22px] text-cream/90 mb-16 max-w-xl mx-auto leading-[1.6]">
          {deskripsi === DEFAULT_SPMB_DESC && tahunAjaran !== '2026/2027'
            ? deskripsi.replace('2026/2027', tahunAjaran)
            : deskripsi}
        </p>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="spmb-reveal text-left flex flex-col gap-8 bg-pure-surface p-8 sm:p-10 md:p-16 rounded-[2rem] shadow-2xl"
        >
          <div className="relative flex flex-col gap-2">
            <label
              htmlFor="spmb-nama"
              className="text-sm font-medium uppercase tracking-widest text-charcoal-ink"
            >
              Nama Lengkap Anak
            </label>
            <input
              id="spmb-nama"
              type="text"
              value={namaAnak}
              onChange={(e) => {
                setNamaAnak(e.target.value);
                setFeedback(null);
              }}
              required
              className="w-full min-h-[48px] border-b-2 border-transparent bg-transparent py-3.5 text-lg text-charcoal-ink rounded-sm focus-visible:outline-2 focus-visible:outline-royale focus-visible:outline-offset-2 focus:border-royale transition-colors placeholder:text-ink/60"
              placeholder="Sesuai Akta Kelahiran"
            />
            <div aria-hidden="true" className="spmb-line absolute bottom-0 left-0 h-[2px] bg-charcoal-ink/20 w-full origin-left scale-x-0 pointer-events-none" />
          </div>

          <div className="flex flex-col md:flex-row gap-8">
            <div className="relative flex flex-col gap-2 w-full">
              <label
                htmlFor="spmb-ortu"
                className="text-sm font-medium uppercase tracking-widest text-charcoal-ink"
              >
                Nama Orang Tua
              </label>
              <input
                id="spmb-ortu"
                type="text"
                value={namaOrtu}
                onChange={(e) => {
                  setNamaOrtu(e.target.value);
                  setFeedback(null);
                }}
                required
                className="w-full min-h-[48px] border-b-2 border-transparent bg-transparent py-3.5 text-lg text-charcoal-ink rounded-sm focus-visible:outline-2 focus-visible:outline-royale focus-visible:outline-offset-2 focus:border-royale transition-colors placeholder:text-ink/60"
                placeholder="Ayah atau Ibu"
              />
              <div aria-hidden="true" className="spmb-line absolute bottom-0 left-0 h-[2px] bg-charcoal-ink/20 w-full origin-left scale-x-0 pointer-events-none" />
            </div>
            <div className="relative flex flex-col gap-2 w-full">
              <label
                htmlFor="spmb-wa"
                className="text-sm font-medium uppercase tracking-widest text-charcoal-ink"
              >
                Nomor WhatsApp
              </label>
              <input
                id="spmb-wa"
                type="tel"
                inputMode="tel"
                value={whatsapp}
                onChange={(e) => {
                  setWhatsapp(e.target.value);
                  setFeedback(null);
                }}
                required
                className="w-full min-h-[48px] border-b-2 border-transparent bg-transparent py-3.5 text-lg text-charcoal-ink rounded-sm focus-visible:outline-2 focus-visible:outline-royale focus-visible:outline-offset-2 focus:border-royale transition-colors placeholder:text-ink/60"
                placeholder="08..."
              />
              <div aria-hidden="true" className="spmb-line absolute bottom-0 left-0 h-[2px] bg-charcoal-ink/20 w-full origin-left scale-x-0 pointer-events-none" />
            </div>
          </div>

          {feedback && (
            <div
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`rounded-lg border px-4 py-3 text-sm font-medium ${
                feedback.type === 'error'
                  ? 'bg-red-50 border-red-300 text-red-900'
                  : 'bg-royale/10 border-royale text-navy'
              }`}
            >
              {feedback.message}
            </div>
          )}

          <button
            type="submit"
            className="mt-4 group relative w-full min-h-[56px] py-5 bg-navy text-pure-surface font-medium text-sm tracking-widest uppercase overflow-hidden active:scale-[0.99] transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-royale focus-visible:outline-offset-2"
          >
            <span className="relative z-10 group-hover:text-ink transition-colors duration-300">
              Lanjut ke E-Formulir SPMB
            </span>
            <div className="absolute inset-0 bg-accent-gold transform translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)]" />
          </button>

          <div className="pt-2 border-t border-charcoal-ink/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm">
            <Link
              href="/spmb/cek-status"
              className="min-h-[44px] inline-flex items-center font-medium text-navy underline decoration-navy/30 underline-offset-4 hover:text-royale focus-visible:outline-2 focus-visible:outline-royale focus-visible:outline-offset-2 rounded-sm px-1"
            >
              Sudah daftar? Cek Status &amp; Lengkapi Berkas
            </Link>
            <a
              href={`https://wa.me/${cleanWaTarget}?text=${encodeURIComponent("Assalamu'alaikum Panitia SPMB SMP IT Thoriqul Jannah, saya ingin bertanya seputar pendaftaran.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center font-medium text-muted-fg hover:text-navy underline decoration-ink/20 underline-offset-4 focus-visible:outline-2 focus-visible:outline-royale focus-visible:outline-offset-2 rounded-sm px-1"
            >
              Tanya Panitia via WhatsApp
            </a>
          </div>
        </form>
      </div>
    </section>
  );
};
