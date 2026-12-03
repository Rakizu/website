import React from 'react';
import Link from 'next/link';
import { ArrowLeft, MessageCircle, ShieldAlert } from 'lucide-react';
import { IslamicPattern } from '@/components/ui/IslamicPattern';
import type { WaPelayananItem } from '@/lib/spmb/constants';
import { SPMB_PRIMARY_BTN_CLASS, SPMB_SECONDARY_BTN_CLASS } from '@/components/spmb/SpmbUi';

interface SpmbMaintenanceCardProps {
  schoolName: string;
  academicYearLabel: string;
  npsn: string;
  message: string;
  waPelayanan: WaPelayananItem[];
  schoolHomeUrl: string;
}

export function SpmbMaintenanceCard({
  schoolName,
  academicYearLabel,
  npsn,
  message,
  waPelayanan,
  schoolHomeUrl,
}: SpmbMaintenanceCardProps) {
  const isExternalHome = /^https?:\/\//i.test(schoolHomeUrl);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-[#0B1E4D] text-white p-6 sm:p-8 shadow-[0_18px_42px_-20px_rgba(11,30,77,0.45)]">
        <IslamicPattern color="#c79a45" opacity={0.07} />
        <div className="relative z-10 space-y-2.5 max-w-2xl text-left">
          <p className="font-accent italic text-sm sm:text-base text-[#e3c179]">
            {academicYearLabel} · NPSN {npsn}
          </p>
          <h1 className="font-heading font-bold text-2xl sm:text-4xl tracking-tight text-white">
            Portal SPMB {schoolName} Sedang Dalam Persiapan
          </h1>
          <p className="text-sm sm:text-base text-white/90 leading-relaxed">
            Panitia penerimaan murid baru sedang menyiapkan jadwal gelombang dan kelengkapan administrasi resmi sebelum dibuka untuk umum.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-[#78350F]/25 bg-[#FDFCFA] p-6 sm:p-8 space-y-5 text-left">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#78350F]/25 bg-[#FEF3C7] px-3.5 py-1.5 text-xs font-heading font-bold uppercase tracking-wider text-[#78350F]">
          <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Mode Persiapan Aktif</span>
        </div>

        <p className="text-base text-[#141D33] leading-relaxed max-w-2xl">
          {message}
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {waPelayanan.map((wa) => (
            <a
              key={wa.nomor}
              href={`https://wa.me/${wa.wa_intl}?text=${encodeURIComponent(
                `Assalamu'alaikum ${wa.nama}, kapan Portal SPMB ${schoolName} (${academicYearLabel}) dibuka untuk pendaftaran?`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className={SPMB_PRIMARY_BTN_CLASS}
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Hubungi {wa.nama}</span>
            </a>
          ))}

          {isExternalHome ? (
            <a href={schoolHomeUrl} className={SPMB_SECONDARY_BTN_CLASS}>
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kembali ke Beranda Sekolah</span>
            </a>
          ) : (
            <Link href={schoolHomeUrl} className={SPMB_SECONDARY_BTN_CLASS}>
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kembali ke Beranda Sekolah</span>
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}

export function SpmbPreviewBanner({
  actorName,
  panitiaHref,
}: {
  actorName: string;
  panitiaHref: string;
}) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5">
      <div
        role="status"
        className="rounded-xl border border-[#78350F]/30 bg-[#FEF3C7] text-[#78350F] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left"
      >
        <div className="text-sm font-medium">
          <strong>Mode Pratinjau Panitia ({actorName}):</strong> Portal saat ini dikunci untuk pengunjung umum karena Mode Persiapan aktif.
        </div>
        <Link
          href={panitiaHref}
          className="min-h-12 px-4 rounded-xl border border-[#78350F]/35 bg-white text-[#78350F] text-xs sm:text-sm font-heading font-semibold inline-flex items-center justify-center shrink-0 hover:bg-[#FDFCFA] focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
        >
          Kembali ke Konsol Panitia
        </Link>
      </div>
    </div>
  );
}
