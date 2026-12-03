'use client';

import React, { useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { IslamicPattern } from '@/components/ui/IslamicPattern';
import type { PublicSpmbSummary } from '@/lib/spmb/public-summary';
import { buildSpmbHref } from '@/lib/site-urls';

gsap.registerPlugin(ScrollTrigger);

interface AdmissionFormProps {
  judul: string;
  deskripsi: string;
  whatsapp: string;
  tahunAjaran: string;
  schoolName: string;
  spmb: PublicSpmbSummary;
}

function formatEndDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

const emptySubscribe = () => () => {};

export const AdmissionForm: React.FC<AdmissionFormProps> = ({
  judul,
  deskripsi,
  whatsapp: cmsWhatsapp,
  tahunAjaran,
  schoolName,
  spmb,
}) => {
  const router = useRouter();
  const container = useRef<HTMLElement>(null);
  const clientHost = useSyncExternalStore(
    emptySubscribe,
    () => window.location.host,
    () => ''
  );
  const [namaAnak, setNamaAnak] = useState('');
  const [namaOrtu, setNamaOrtu] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(
    null
  );

  useGSAP(
    () => {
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

      const spmbLines = container.current.querySelectorAll('.spmb-line');
      if (spmbLines.length > 0) {
        tl.to(
          spmbLines,
          {
            scaleX: 1,
            stagger: 0.08,
            duration: 0.9,
            ease: 'power4.inOut',
          },
          '-=0.8'
        );
      }
    },
    { scope: container }
  );

  const isPrepMode = spmb.available && spmb.maintenanceMode;
  const isWaveOpen = !isPrepMode && spmb.available && spmb.hasOpenWave;
  const primaryOpenWave = spmb.openWaves[0];
  const displaySchoolName = spmb.schoolSettings.nama_sekolah || schoolName;
  const displayYear = spmb.activeYearCode || tahunAjaran;
  const spmbCekStatusHref = buildSpmbHref('/cek-status', clientHost);
  const isExternalCekStatus = /^https?:\/\//i.test(spmbCekStatusHref);
  const waPelayananList = spmb.schoolSettings.wa_pelayanan || [];
  const fallbackWaDigits = cmsWhatsapp.replace(/\D/g, '');
  const primaryWaIntl = waPelayananList[0]?.wa_intl || fallbackWaDigits;
  const waMessage = encodeURIComponent(
    `Assalamu'alaikum Panitia SPMB ${displaySchoolName}, saya ingin bertanya seputar pendaftaran TA ${displayYear}.`
  );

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
      message: `Mengarahkan ke formulir resmi SPMB ${displaySchoolName}...`,
    });

    const targetHref = buildSpmbHref(`/?${params.toString()}`, clientHost || window.location.host);
    if (/^https?:\/\//i.test(targetHref)) {
      window.location.assign(targetHref);
      return;
    }
    router.push(targetHref);
  };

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
        <div className="spmb-reveal mb-5 flex justify-center">
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] ${
              isWaveOpen
                ? 'border-gold-soft/50 bg-gold-soft/15 text-gold-soft'
                : 'border-white/25 bg-white/10 text-cream/90'
            }`}
          >
            {isPrepMode
              ? `TA ${displayYear} · Portal SPMB sedang dalam persiapan`
              : isWaveOpen && primaryOpenWave
                ? `Gelombang ${primaryOpenWave.name} dibuka${
                    primaryOpenWave.remaining_quota >= 0
                      ? ` · sisa ${primaryOpenWave.remaining_quota} kursi`
                      : ''
                  }${
                    primaryOpenWave.start_date && primaryOpenWave.end_date
                      ? ` · ${formatEndDate(primaryOpenWave.start_date)} s.d. ${formatEndDate(primaryOpenWave.end_date)}`
                      : primaryOpenWave.end_date
                        ? ` · s.d. ${formatEndDate(primaryOpenWave.end_date)}`
                        : ''
                  }`
                : spmb.upcomingWave
                  ? `TA ${displayYear} · ${spmb.upcomingWave.name} dibuka ${formatEndDate(spmb.upcomingWave.start_date)}`
                  : `TA ${displayYear} · Pendaftaran gelombang baru belum dibuka`}
          </span>
        </div>

        <h2 className="spmb-reveal text-5xl md:text-7xl font-heading font-medium tracking-tighter mb-6">
          {judul}
        </h2>
        <p className="spmb-reveal text-lg md:text-xl lg:text-[22px] text-cream/90 mb-14 max-w-xl mx-auto leading-[1.6]">
          {isWaveOpen
            ? deskripsi
            : spmb.upcomingWave
              ? `Pendaftaran ${spmb.upcomingWave.name} Tahun Ajaran ${displayYear} dijadwalkan berlangsung pada ${formatEndDate(spmb.upcomingWave.start_date)} s.d. ${formatEndDate(spmb.upcomingWave.end_date)}. Hubungi tim pelayanan kami jika membutuhkan informasi lebih lanjut.`
              : `Pendaftaran siswa baru Tahun Ajaran ${displayYear} saat ini sedang ditutup atau belum dibuka oleh panitia. Hubungi tim pelayanan kami untuk informasi jadwal gelombang berikutnya.`}
        </p>

        {isPrepMode ? (
          <div className="spmb-reveal text-left flex flex-col gap-6 bg-pure-surface text-charcoal-ink p-8 sm:p-10 md:p-12 rounded-[2rem] shadow-2xl">
            <div className="space-y-2">
              <h3 className="font-heading text-2xl font-bold text-navy">
                Portal pendaftaran sedang dalam persiapan.
              </h3>
              <p className="text-base text-muted-fg leading-relaxed">
                {spmb.maintenanceMessage}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap gap-3">
              {waPelayananList.length > 0 ? (
                waPelayananList.map((wa) => (
                  <a
                    key={wa.nomor}
                    href={`https://wa.me/${wa.wa_intl}?text=${waMessage}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] inline-flex items-center justify-center px-6 py-3 rounded-lg bg-navy text-pure-surface text-sm font-semibold uppercase tracking-wider hover:bg-royale transition-colors focus-visible:outline-2 focus-visible:outline-royale focus-visible:outline-offset-2"
                  >
                    WA {wa.nama}
                  </a>
                ))
              ) : primaryWaIntl ? (
                <a
                  href={`https://wa.me/${primaryWaIntl}?text=${waMessage}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] inline-flex items-center justify-center px-6 py-3 rounded-lg bg-navy text-pure-surface text-sm font-semibold uppercase tracking-wider hover:bg-royale transition-colors focus-visible:outline-2 focus-visible:outline-royale focus-visible:outline-offset-2"
                >
                  Hubungi Panitia via WhatsApp
                </a>
              ) : null}
            </div>
          </div>
        ) : isWaveOpen ? (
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
              <div
                aria-hidden="true"
                className="spmb-line absolute bottom-0 left-0 h-[2px] bg-charcoal-ink/20 w-full origin-left scale-x-0 pointer-events-none"
              />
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
                <div
                  aria-hidden="true"
                  className="spmb-line absolute bottom-0 left-0 h-[2px] bg-charcoal-ink/20 w-full origin-left scale-x-0 pointer-events-none"
                />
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
                <div
                  aria-hidden="true"
                  className="spmb-line absolute bottom-0 left-0 h-[2px] bg-charcoal-ink/20 w-full origin-left scale-x-0 pointer-events-none"
                />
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
              {isExternalCekStatus ? (
                <a
                  href={spmbCekStatusHref}
                  className="min-h-[44px] inline-flex items-center font-medium text-navy underline decoration-navy/30 underline-offset-4 hover:text-royale focus-visible:outline-2 focus-visible:outline-royale focus-visible:outline-offset-2 rounded-sm px-1"
                >
                  Sudah daftar? Cek Status &amp; Lengkapi Berkas
                </a>
              ) : (
                <Link
                  href={spmbCekStatusHref}
                  className="min-h-[44px] inline-flex items-center font-medium text-navy underline decoration-navy/30 underline-offset-4 hover:text-royale focus-visible:outline-2 focus-visible:outline-royale focus-visible:outline-offset-2 rounded-sm px-1"
                >
                  Sudah daftar? Cek Status &amp; Lengkapi Berkas
                </Link>
              )}
              {primaryWaIntl && (
                <a
                  href={`https://wa.me/${primaryWaIntl}?text=${waMessage}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] inline-flex items-center font-medium text-muted-fg hover:text-navy underline decoration-ink/20 underline-offset-4 focus-visible:outline-2 focus-visible:outline-royale focus-visible:outline-offset-2 rounded-sm px-1"
                >
                  Tanya Panitia via WhatsApp
                </a>
              )}
            </div>
          </form>
        ) : (
          <div className="spmb-reveal text-left flex flex-col gap-6 bg-pure-surface text-charcoal-ink p-8 sm:p-10 md:p-12 rounded-[2rem] shadow-2xl">
            <div className="space-y-2">
              <h3 className="font-heading text-2xl font-bold text-navy">
                Pendaftaran gelombang baru belum dibuka.
              </h3>
              <p className="text-base text-muted-fg leading-relaxed">
                Jika putra-putri Anda sudah memiliki Nomor Pendaftaran, Anda tetap dapat memeriksa status dan melengkapi berkas kapan saja.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap gap-3">
              {isExternalCekStatus ? (
                <a
                  href={spmbCekStatusHref}
                  className="min-h-[48px] inline-flex items-center justify-center px-6 py-3 rounded-lg bg-navy text-pure-surface text-sm font-semibold uppercase tracking-wider hover:bg-royale transition-colors focus-visible:outline-2 focus-visible:outline-royale focus-visible:outline-offset-2"
                >
                  Cek Status Pendaftaran
                </a>
              ) : (
                <Link
                  href={spmbCekStatusHref}
                  className="min-h-[48px] inline-flex items-center justify-center px-6 py-3 rounded-lg bg-navy text-pure-surface text-sm font-semibold uppercase tracking-wider hover:bg-royale transition-colors focus-visible:outline-2 focus-visible:outline-royale focus-visible:outline-offset-2"
                >
                  Cek Status Pendaftaran
                </Link>
              )}
              {waPelayananList.length > 0 ? (
                waPelayananList.map((wa) => (
                  <a
                    key={wa.nomor}
                    href={`https://wa.me/${wa.wa_intl}?text=${waMessage}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] inline-flex items-center justify-center px-5 py-3 rounded-lg border border-navy/25 text-navy text-sm font-semibold hover:bg-navy/5 transition-colors focus-visible:outline-2 focus-visible:outline-royale focus-visible:outline-offset-2"
                  >
                    WA {wa.nama}
                  </a>
                ))
              ) : primaryWaIntl ? (
                <a
                  href={`https://wa.me/${primaryWaIntl}?text=${waMessage}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] inline-flex items-center justify-center px-5 py-3 rounded-lg border border-navy/25 text-navy text-sm font-semibold hover:bg-navy/5 transition-colors focus-visible:outline-2 focus-visible:outline-royale focus-visible:outline-offset-2"
                >
                  Hubungi Panitia via WhatsApp
                </a>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
