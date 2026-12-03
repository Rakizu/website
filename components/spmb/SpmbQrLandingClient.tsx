'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Printer,
} from 'lucide-react';
import { IslamicPattern } from '@/components/ui/IslamicPattern';
import type { PublicSpmbSummary } from '@/lib/spmb/public-summary';
import {
  renderBrandedQrDataUrl,
  renderSpmbQrPosterDataUrl,
  openSpmbQrPosterPrintWindow,
} from '@/lib/spmb/qr-branded';
import {
  SPMB_GOLD_BTN_CLASS,
  SPMB_PRIMARY_BTN_CLASS,
  SPMB_SECONDARY_BTN_CLASS,
  triggerBlobDownload,
} from '@/components/spmb/SpmbUi';
import { useSpmbPortalUrls } from '@/components/spmb/SpmbPortalShell';

async function dataUrlToPngBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export function SpmbQrLandingClient({
  spmb,
  liveTargetUrl,
  canonicalTargetUrl,
  displayHostLabel,
}: {
  spmb: PublicSpmbSummary;
  liveTargetUrl: string;
  canonicalTargetUrl: string;
  displayHostLabel: string;
}) {
  const { spmbHref } = useSpmbPortalUrls();
  const [fgColor, setFgColor] = useState<'#0B1E4D' | '#111827'>('#0B1E4D');
  const [useCanonicalUrl, setUseCanonicalUrl] = useState<boolean>(
    liveTargetUrl === canonicalTargetUrl
  );
  const [qrResult, setQrResult] = useState<{
    key: string;
    dataUrl: string;
    error: string | null;
  }>({ key: '', dataUrl: '', error: null });
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [busyAction, setBusyAction] = useState<'png' | 'poster' | 'print' | null>(null);
  const [actionStatus, setActionStatus] = useState<string | null>(null);

  const settings = spmb.schoolSettings;
  const schoolName = settings.nama_sekolah || 'SMP IT Thoriqul Jannah';
  const yayasanName = settings.nama_yayasan || 'YAYASAN AT THORIQ AL JANNAH';
  const npsn = settings.npsn || '70054289';
  const yearCode = spmb.activeYearCode || '2027/2028';
  const activeQrUrl = useCanonicalUrl ? canonicalTargetUrl : liveTargetUrl;
  const currentQrKey = `${activeQrUrl}::${fgColor}`;
  const qrLoading = qrResult.key !== currentQrKey;
  const qrDataUrl = qrResult.key === currentQrKey ? qrResult.dataUrl : '';
  const qrError = qrResult.key === currentQrKey ? qrResult.error : null;
  const primaryOpenWave = spmb.openWaves[0] || null;
  const waveSummaryText = spmb.maintenanceMode
    ? 'Portal SPMB dalam Persiapan Pembukaan'
    : primaryOpenWave
      ? `${primaryOpenWave.name} (${primaryOpenWave.start_date} s.d. ${primaryOpenWave.end_date})${primaryOpenWave.remaining_quota >= 0 ? ` | Sisa ${primaryOpenWave.remaining_quota} kursi` : ''}`
      : `Pendaftaran Tahun Ajaran ${yearCode}`;

  useEffect(() => {
    let active = true;
    renderBrandedQrDataUrl({
      url: activeQrUrl,
      logoUrl: '/uploads/school-logo.png',
      sizePx: 1200,
      fgColor,
    })
      .then((dataUrl) => {
        if (active) {
          setQrResult({ key: currentQrKey, dataUrl, error: null });
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setQrResult({
            key: currentQrKey,
            dataUrl: '',
            error: (err as Error).message || 'Gagal merender kode QR berlogo.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [activeQrUrl, fgColor, currentQrKey]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(activeQrUrl);
      setCopiedLink(true);
      setActionStatus('Tautan SPMB berhasil disalin.');
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setActionStatus('Salin tautan secara manual dari kotak alamat di layar.');
    }
  };

  const handleDownloadQrPng = async () => {
    if (!qrDataUrl) return;
    setBusyAction('png');
    setActionStatus(null);
    try {
      const blob = await dataUrlToPngBlob(qrDataUrl);
      const yearSlug = yearCode.replace(/\//g, '-');
      triggerBlobDownload(blob, `QR_SPMB_${yearSlug}_SMPIT_Thoriqul_Jannah.png`);
      setActionStatus('File QR Code PNG berlogo (1200px) berhasil diunduh.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadPoster = async () => {
    setBusyAction('poster');
    setActionStatus(null);
    try {
      const posterDataUrl = await renderSpmbQrPosterDataUrl({
        url: activeQrUrl,
        displayUrl: useCanonicalUrl ? displayHostLabel : activeQrUrl.replace(/^https?:\/\//i, ''),
        schoolName,
        yayasanName,
        academicYearCode: yearCode,
        waveSummaryText,
        waContacts: settings.wa_pelayanan,
        fgColor,
      });
      const blob = await dataUrlToPngBlob(posterDataUrl);
      const yearSlug = yearCode.replace(/\//g, '-');
      triggerBlobDownload(blob, `Poster_QR_SPMB_${yearSlug}.png`);
      setActionStatus('Poster cetak QR SPMB berhasil diunduh.');
    } catch (err) {
      setActionStatus((err as Error).message || 'Gagal menyusun poster cetak QR.');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePrintPoster = async () => {
    setBusyAction('print');
    setActionStatus(null);
    try {
      const posterDataUrl = await renderSpmbQrPosterDataUrl({
        url: activeQrUrl,
        displayUrl: useCanonicalUrl ? displayHostLabel : activeQrUrl.replace(/^https?:\/\//i, ''),
        schoolName,
        yayasanName,
        academicYearCode: yearCode,
        waveSummaryText,
        waContacts: settings.wa_pelayanan,
        fgColor,
      });
      const opened = openSpmbQrPosterPrintWindow(
        posterDataUrl,
        `Poster QR SPMB ${schoolName} ${yearCode}`
      );
      if (!opened) {
        setActionStatus('Izinkan popup peramban agar pratinjau cetak poster terbuka.');
      }
    } catch (err) {
      setActionStatus((err as Error).message || 'Gagal membuka pratinjau cetak poster.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Panggung QR berlogo di tengah (tampil lebih dulu di layar ponsel agar langsung siap dipindai) */}
        <section
          aria-label="Kode QR Resmi SPMB Berlogo Sekolah"
          className="order-1 lg:order-2 lg:col-span-5 rounded-3xl border-2 border-[#c79a45]/55 bg-[#FDFCFA] p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-[0_22px_54px_-26px_rgba(11,30,77,0.28)]"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
                Kode QR Pendaftaran
              </span>
              <div
                role="radiogroup"
                aria-label="Warna kode QR"
                className="inline-flex rounded-xl border border-[#7B89A6]/60 bg-[#F8F7F4] p-1 gap-1"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={fgColor === '#0B1E4D'}
                  onClick={() => setFgColor('#0B1E4D')}
                  className={`min-h-11 px-3 rounded-lg text-xs font-heading font-semibold transition-colors ${
                    fgColor === '#0B1E4D'
                      ? 'bg-[#0B1E4D] text-white'
                      : 'text-[#0B1E4D] hover:bg-[#E6EAF2]'
                  }`}
                >
                  Navy Resmi
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={fgColor === '#111827'}
                  onClick={() => setFgColor('#111827')}
                  className={`min-h-11 px-3 rounded-lg text-xs font-heading font-semibold transition-colors ${
                    fgColor === '#111827'
                      ? 'bg-[#111827] text-white'
                      : 'text-[#141D33] hover:bg-[#E6EAF2]'
                  }`}
                >
                  Hitam Cetak
                </button>
              </div>
            </div>

            <div className="mx-auto w-full max-w-[360px] aspect-square rounded-2xl border border-[#0B1E4D]/15 bg-white p-3 flex items-center justify-center">
              {qrLoading ? (
                <div className="text-sm font-medium text-[#4D5B7C] text-center px-4">
                  Menyusun kode QR berlogo sekolah...
                </div>
              ) : qrError ? (
                <div role="alert" className="text-sm font-medium text-[#991B1B] text-center px-4">
                  {qrError}
                </div>
              ) : qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrDataUrl}
                  alt={`QR Code Link SPMB ${schoolName} dengan logo sekolah di tengah`}
                  width={360}
                  height={360}
                  className="w-full h-full object-contain rounded-xl"
                />
              ) : null}
            </div>

            <p className="text-xs sm:text-sm text-[#4D5B7C] text-center leading-relaxed">
              Arahkan kamera ponsel atau aplikasi pemindai ke kode QR di atas untuk membuka halaman
              pendaftaran SPMB.
            </p>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#0B1E4D]/10">
            {liveTargetUrl !== canonicalTargetUrl ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4D5B7C] bg-[#F8F7F4] rounded-xl px-3.5 py-2.5 border border-[#0B1E4D]/12">
                <span>Tujuan link QR:</span>
                <div className="inline-flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setUseCanonicalUrl(true)}
                    className={`min-h-11 px-3 rounded-lg font-semibold ${
                      useCanonicalUrl
                        ? 'bg-[#0B1E4D] text-white'
                        : 'bg-white text-[#0B1E4D] border border-[#7B89A6]/60'
                    }`}
                  >
                    Domain Resmi
                  </button>
                  <button
                    type="button"
                    onClick={() => setUseCanonicalUrl(false)}
                    className={`min-h-11 px-3 rounded-lg font-semibold ${
                      !useCanonicalUrl
                        ? 'bg-[#0B1E4D] text-white'
                        : 'bg-white text-[#0B1E4D] border border-[#7B89A6]/60'
                    }`}
                  >
                    Server Aktif
                  </button>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={qrLoading || !qrDataUrl || busyAction !== null}
                onClick={() => void handleDownloadQrPng()}
                className={`${SPMB_PRIMARY_BTN_CLASS} text-xs sm:text-sm w-full`}
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{busyAction === 'png' ? 'Menyimpan...' : 'Unduh QR PNG'}</span>
              </button>

              <button
                type="button"
                disabled={qrLoading || !qrDataUrl || busyAction !== null}
                onClick={() => void handleDownloadPoster()}
                className={`${SPMB_SECONDARY_BTN_CLASS} text-xs sm:text-sm w-full`}
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{busyAction === 'poster' ? 'Menyusun...' : 'Unduh Poster PNG'}</span>
              </button>
            </div>

            <button
              type="button"
              disabled={qrLoading || !qrDataUrl || busyAction !== null}
              onClick={() => void handlePrintPoster()}
              className={`${SPMB_SECONDARY_BTN_CLASS} text-xs sm:text-sm w-full`}
            >
              <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{busyAction === 'print' ? 'Menyiapkan...' : 'Cetak Poster QR (A4 / F4)'}</span>
            </button>

            {actionStatus ? (
              <p role="status" className="text-xs font-semibold text-[#065F46] text-center">
                {actionStatus}
              </p>
            ) : null}
          </div>
        </section>

        {/* Panel Identitas Sekolah & Tautan Resmi */}
        <section className="order-2 lg:order-1 lg:col-span-7 relative overflow-hidden rounded-3xl bg-[#0B1E4D] text-white p-6 sm:p-10 flex flex-col justify-between gap-8 shadow-[0_24px_60px_-28px_rgba(4,10,26,0.65)]">
          <IslamicPattern color="#c79a45" opacity={0.07} />

          <div className="relative z-10 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <Image
                  src="/uploads/school-logo.png"
                  alt={`Logo ${schoolName}`}
                  width={54}
                  height={54}
                  className="w-13 h-13 object-contain bg-white/95 rounded-xl p-1.5 shrink-0"
                />
                <div className="leading-snug">
                  <div className="text-xs font-heading font-bold uppercase tracking-wider text-[#e3c179]">
                    {yayasanName}
                  </div>
                  <div className="font-heading font-bold text-lg sm:text-xl text-white">
                    {schoolName}
                  </div>
                  <div className="text-xs text-white/75">
                    Tahun Ajaran {yearCode} · NPSN {npsn}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h1 className="font-heading font-bold text-3xl sm:text-4xl leading-tight text-white">
                Pendaftaran Murid Baru dalam Satu Pindai
              </h1>
              <p className="text-sm sm:text-base text-white/88 leading-relaxed max-w-2xl">
                Pindai kode QR untuk langsung menuju portal pendaftaran resmi. Orang tua cukup
                mengisi 5 data pokok dan unggah bukti transfer apabila sudah membayar, lalu
                terhubung langsung ke WhatsApp Panitia Pelayanan.
              </p>
            </div>

            <div className="rounded-2xl border border-[#e3c179]/35 bg-white/8 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-heading font-bold uppercase tracking-wider text-[#e3c179]">
                  Status Pendaftaran Saat Ini
                </span>
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-heading font-bold ${
                    spmb.maintenanceMode
                      ? 'bg-[#FEF3C7] text-[#78350F]'
                      : spmb.hasOpenWave
                        ? 'bg-[#ECFDF5] text-[#065F46]'
                        : 'bg-white/15 text-white'
                  }`}
                >
                  {spmb.maintenanceMode
                    ? 'Mode Persiapan'
                    : spmb.hasOpenWave
                      ? 'Pendaftaran Dibuka'
                      : 'Belum Dibuka'}
                </span>
              </div>

              {primaryOpenWave ? (
                <div className="text-sm text-white/95 space-y-1">
                  <div className="font-heading font-bold text-base text-white">
                    {primaryOpenWave.name} ({primaryOpenWave.start_date} s.d.{' '}
                    {primaryOpenWave.end_date})
                  </div>
                  {primaryOpenWave.remaining_quota >= 0 ? (
                    <div className="text-xs sm:text-sm text-[#e3c179] font-semibold">
                      Kuota tersisa: {primaryOpenWave.remaining_quota} kursi
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-white/85">{waveSummaryText}</p>
              )}

              <div className="pt-2 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-white/70">Alamat Resmi Portal SPMB</div>
                  <div className="font-mono text-sm sm:text-base font-bold text-[#e3c179] truncate">
                    {activeQrUrl}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className="min-h-11 px-4 py-2 rounded-xl border border-white/30 bg-white/10 text-white text-xs sm:text-sm font-heading font-semibold hover:bg-white/20 inline-flex items-center justify-center gap-2 shrink-0"
                >
                  {copiedLink ? (
                    <Check className="w-4 h-4 text-[#e3c179]" aria-hidden="true" />
                  ) : (
                    <Copy className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{copiedLink ? 'Tersalin' : 'Salin Link'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="relative z-10 space-y-4">
            <div className="flex flex-wrap gap-3">
              <Link href={spmbHref('/')} className={SPMB_GOLD_BTN_CLASS}>
                <span>Buka Formulir Pendaftaran</span>
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                href={spmbHref('/cek-status')}
                className="min-h-12 px-5 py-3 rounded-xl border border-white/30 bg-white/10 text-white font-heading font-semibold text-sm sm:text-base hover:bg-white/20 inline-flex items-center justify-center"
              >
                Cek Status Pendaftaran
              </Link>
            </div>

            <div className="pt-4 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-white/80">Butuh bantuan panitia saat mendaftar?</div>
              <div className="flex flex-wrap gap-2">
                {settings.wa_pelayanan.slice(0, 2).map((wa) => (
                  <a
                    key={wa.nomor}
                    href={`https://wa.me/${wa.wa_intl}?text=${encodeURIComponent(
                      `Assalamu'alaikum ${wa.nama}, saya ingin bertanya tentang pendaftaran SPMB ${schoolName}.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-11 px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-semibold text-white hover:bg-white/20 inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#e3c179]" aria-hidden="true" />
                    <span>{wa.nama}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
