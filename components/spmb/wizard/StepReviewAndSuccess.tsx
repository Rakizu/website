'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  MessageCircle,
  Printer,
  RefreshCw,
} from 'lucide-react';
import {
  buildParentWaConfirmationUrl,
  getPaymentStatusMeta,
  getRegistrationStatusMeta,
  resolvePrimaryParentName,
  type SpmbRegistrantBundle,
} from '@/lib/spmb/constants';
import type { SpmbUploadKind } from '@/lib/spmb/storage';
import { generateSpmbF4Pdf } from '@/lib/spmb/pdf-f4';
import { openSpmbF4PrintWindow } from '@/lib/spmb/print-f4-html';
import {
  SPMB_GOLD_BTN_CLASS,
  SPMB_PRIMARY_BTN_CLASS,
  SPMB_SECONDARY_BTN_CLASS,
  SpmbStatusBadge,
  archiveGeneratedF4PdfBlob,
  triggerBlobDownload,
} from '@/components/spmb/SpmbUi';
import { SpmbQrSvg } from '@/components/spmb/SpmbQrSvg';
import { useSpmbPortalUrls } from '@/components/spmb/SpmbPortalShell';

export function SpmbSubmissionSuccessCard({
  bundle,
  failedUploads,
  onRetryFailedUpload,
  onRegisterAnother,
}: {
  bundle: SpmbRegistrantBundle;
  failedUploads: Array<{
    label: string;
    kind: Exclude<SpmbUploadKind, 'FORMULIR_F4'>;
    file: File;
    error: string;
  }>;
  onRetryFailedUpload: (item: {
    label: string;
    kind: Exclude<SpmbUploadKind, 'FORMULIR_F4'>;
    file: File;
  }) => Promise<void>;
  onRegisterAnother: () => void;
}) {
  const { spmbHref } = useSpmbPortalUrls();
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);
  const [retryingKind, setRetryingKind] = useState<string | null>(null);
  const [countdownSec, setCountdownSec] = useState<number>(5);
  const [autoRedirectCancelled, setAutoRedirectCancelled] = useState(false);
  const [autoRedirectNote, setAutoRedirectNote] = useState<string | null>(null);

  const r = bundle.registrant;
  const regBadge = getRegistrationStatusMeta(r.registration_status);
  const payBadge = getPaymentStatusMeta(r.payment_status);
  const parentName = resolvePrimaryParentName(r) || '-';
  const originUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const verifyPath = spmbHref(
    `/verifikasi?no=${encodeURIComponent(r.registration_no)}&scan=${encodeURIComponent(r.qr_verify_token)}`
  );
  const qrUrl = originUrl ? `${originUrl}${verifyPath}` : verifyPath;

  const primaryWa = buildParentWaConfirmationUrl(bundle, originUrl, 0);
  const waContactsCount = bundle.academicYear.school_settings.wa_pelayanan?.length || 1;
  const secondaryWa = waContactsCount > 1 ? buildParentWaConfirmationUrl(bundle, originUrl, 1) : null;

  useEffect(() => {
    if (autoRedirectCancelled || countdownSec <= 0) return;
    const timer = window.setTimeout(() => {
      if (countdownSec === 1) {
        setCountdownSec(0);
        const opened = window.open(primaryWa.url, '_blank', 'noopener,noreferrer');
        if (!opened) {
          setAutoRedirectNote(
            'Browser menahan pembukaan otomatis WhatsApp. Tekan tombol hijau di atas untuk langsung mengirim chat ke Panitia Pelayanan.'
          );
        } else {
          setAutoRedirectNote(
            `Jendela WhatsApp ke ${primaryWa.contact.nama} sudah dibuka. Anda tetap bisa mencetak formulir F4 di bawah ini.`
          );
        }
      } else {
        setCountdownSec((prev) => prev - 1);
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [autoRedirectCancelled, countdownSec, primaryWa.contact.nama, primaryWa.url]);

  const handleCancelAutoRedirect = () => {
    setAutoRedirectCancelled(true);
    setAutoRedirectNote('Pengalihan otomatis dihentikan. Tekan tombol hijau kapan saja saat siap mengirim chat.');
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    setPdfFeedback(null);
    try {
      const { blob, fileName } = await generateSpmbF4Pdf(bundle);
      triggerBlobDownload(blob, fileName);
      setPdfFeedback(`Berhasil mengunduh ${fileName} (4 lembar F4).`);
      void archiveGeneratedF4PdfBlob(blob, fileName, bundle);
    } catch (err) {
      setPdfFeedback((err as Error).message || 'Gagal menyusun PDF Formulir F4.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDirectPrint = async () => {
    setPdfFeedback(null);
    try {
      const opened = await openSpmbF4PrintWindow(bundle);
      if (!opened) {
        setPdfFeedback('Izinkan jendela sembul (popup) pada peramban agar pratinjau cetak F4 terbuka.');
      }
    } catch (err) {
      setPdfFeedback((err as Error).message || 'Gagal membuka jendela cetak F4.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border-2 border-[#065F46]/40 bg-[#ECFDF5] p-5 sm:p-7 space-y-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-heading font-bold uppercase tracking-wider text-[#065F46]">
            <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Langkah Terakhir Wajib</span>
          </div>
          <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#141D33]">
            Kirim Konfirmasi ke WhatsApp Panitia Pelayanan
          </h2>
          <p className="text-sm text-[#141D33]/85 leading-relaxed">
            Pesan WhatsApp sudah diisi otomatis dengan nomor pendaftaran dan data ananda agar panitia langsung mengetahui pendaftaran Anda.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap gap-3">
          <a
            href={primaryWa.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setAutoRedirectCancelled(true)}
            className="min-h-12 px-5 py-3 rounded-xl bg-[#065F46] text-white font-heading font-bold text-sm sm:text-base hover:bg-[#054d39] transition-colors inline-flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-[#0B1E4D] focus-visible:outline-offset-2"
          >
            <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Kirim Chat WA ke {primaryWa.contact.nama} ({primaryWa.contact.nomor})</span>
          </a>

          {secondaryWa ? (
            <a
              href={secondaryWa.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setAutoRedirectCancelled(true)}
              className={SPMB_SECONDARY_BTN_CLASS}
            >
              <MessageCircle className="w-4 h-4 text-[#065F46] shrink-0" aria-hidden="true" />
              <span>Alternatif: {secondaryWa.contact.nama}</span>
            </a>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#065F46] font-medium">
          {!autoRedirectCancelled && countdownSec > 0 ? (
            <>
              <span role="status">
                Membuka WhatsApp panitia secara otomatis dalam{' '}
                <strong className="tabular-nums">{countdownSec} detik</strong>...
              </span>
              <button
                type="button"
                onClick={handleCancelAutoRedirect}
                className="min-h-11 px-3 py-1.5 rounded-lg border border-[#065F46]/35 bg-white text-[#065F46] font-semibold hover:bg-[#F8F7F4]"
              >
                Tetap di Halaman Ini
              </button>
            </>
          ) : autoRedirectNote ? (
            <span role="status">{autoRedirectNote}</span>
          ) : null}
        </div>

        <details className="rounded-xl border border-[#065F46]/20 bg-white/80 px-4 py-2.5 text-xs text-[#141D33]">
          <summary className="font-semibold text-[#065F46] py-1">
            Lihat isi pesan WhatsApp yang disiapkan
          </summary>
          <pre className="whitespace-pre-wrap font-sans text-xs text-[#141D33] mt-2 leading-relaxed">
            {primaryWa.message}
          </pre>
        </details>
      </div>

      <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-heading font-bold uppercase tracking-wider text-[#065F46]">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Pendaftaran Berhasil Tercatat</span>
            </div>
            <h3 className="font-heading font-bold text-2xl sm:text-3xl text-[#0B1E4D] tabular-nums">
              {r.registration_no}
            </h3>
            <p className="text-base font-semibold text-[#141D33]">
              {r.full_name} ({r.gender})
            </p>
            <p className="text-sm text-[#4D5B7C]">
              Orang Tua / Wali: <strong className="text-[#141D33]">{parentName}</strong> · Asal Sekolah:{' '}
              <strong className="text-[#141D33]">{r.prev_school_name || '-'}</strong>
            </p>
            <p className="text-sm text-[#4D5B7C]">
              {bundle.academicYear.label} · {bundle.wave.name}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <SpmbStatusBadge label={regBadge.label} tone={regBadge.tone} />
              <SpmbStatusBadge label={payBadge.label} tone={payBadge.tone} />
            </div>
          </div>

          <div className="flex flex-col items-start md:items-center gap-2">
            <SpmbQrSvg value={qrUrl} size={148} label={`QR Verifikasi ${r.registration_no}`} />
            <span className="text-xs text-[#4D5B7C]">Scan QR untuk cek keabsahan formulir</span>
          </div>
        </div>

        <div className="rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-4 text-sm text-[#141D33] space-y-1">
          <p className="font-semibold text-[#0B1E4D]">Simpan Nomor Pendaftaran &amp; PIN Cek Status:</p>
          <p>
            Gunakan Nomor Pendaftaran <strong className="tabular-nums">{r.registration_no}</strong> dan
            4 digit akhir nomor WA <strong className="tabular-nums">{r.parent_wa_phone.slice(-4)}</strong>{' '}
            untuk mengecek verifikasi atau menyusulkan foto bukti bayar di halaman Cek Status.
          </p>
        </div>

        {failedUploads.length > 0 ? (
          <div role="alert" className="rounded-xl border border-[#78350F]/30 bg-[#FEF3C7] p-4 space-y-3">
            <p className="text-sm font-bold text-[#78350F]">
              Pendaftaran tetap tersimpan, namun ada file bukti bayar yang gagal terunggah:
            </p>
            <div className="space-y-2">
              {failedUploads.map((item) => (
                <div
                  key={item.kind}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white/80 rounded-lg p-3 border border-[#78350F]/20"
                >
                  <div className="text-xs text-[#141D33]">
                    <strong>{item.label}</strong>: {item.error}
                  </div>
                  <button
                    type="button"
                    disabled={retryingKind === item.kind}
                    onClick={async () => {
                      setRetryingKind(item.kind);
                      try {
                        await onRetryFailedUpload(item);
                      } finally {
                        setRetryingKind(null);
                      }
                    }}
                    className={`${SPMB_SECONDARY_BTN_CLASS} text-xs min-h-11 px-3 py-1.5`}
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{retryingKind === item.kind ? 'Mengunggah...' : 'Coba Unggah Lagi'}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handleDirectPrint()}
            className={SPMB_PRIMARY_BTN_CLASS}
          >
            <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Cetak Formulir F4 (4 Lembar)</span>
          </button>

          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handleDownloadPdf}
            className={SPMB_SECONDARY_BTN_CLASS}
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{downloadingPdf ? 'Menyusun PDF F4...' : 'Unduh Formulir F4 (PDF)'}</span>
          </button>

          <Link
            href={spmbHref(`/cek-status?no=${encodeURIComponent(r.registration_no)}`)}
            className={SPMB_GOLD_BTN_CLASS}
          >
            <span>Buka Cek Status &amp; Susulan</span>
            <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
          </Link>

          <button type="button" onClick={onRegisterAnother} className={SPMB_SECONDARY_BTN_CLASS}>
            Daftar Calon Murid Lain
          </button>
        </div>

        {pdfFeedback ? (
          <p role="status" className="text-xs font-medium text-[#0B1E4D]">
            {pdfFeedback}
          </p>
        ) : null}
      </div>
    </div>
  );
}
