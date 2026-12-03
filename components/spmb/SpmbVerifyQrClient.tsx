'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, LockOpen, QrCode } from 'lucide-react';
import {
  getPaymentStatusMeta,
  getRegistrationStatusMeta,
  type PaymentStatus,
  type RegistrationStatus,
  type SpmbRegistrantBundle,
  type WaPelayananItem,
} from '@/lib/spmb/constants';
import {
  SPMB_INPUT_CLASS,
  SPMB_PRIMARY_BTN_CLASS,
  SPMB_SECONDARY_BTN_CLASS,
  SpmbFieldShell,
  SpmbStatusBadge,
} from '@/components/spmb/SpmbUi';
import { useSpmbPortalUrls } from '@/components/spmb/SpmbPortalShell';

interface PublicSummary {
  masked_name: string;
  academic_year_code: string;
  academic_year_label: string;
  wave_name: string;
  registration_status: RegistrationStatus;
  payment_status: PaymentStatus;
  school_name: string;
  wa_pelayanan: WaPelayananItem[];
}

export function SpmbVerifyQrClient({ scanToken }: { scanToken: string }) {
  const { spmbHref } = useSpmbPortalUrls();
  const [loading, setLoading] = useState(Boolean(scanToken));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tier, setTier] = useState<'PUBLIC' | 'PARENT' | 'COMMITTEE' | null>(null);
  const [publicSummary, setPublicSummary] = useState<PublicSummary | null>(null);
  const [bundle, setBundle] = useState<SpmbRegistrantBundle | null>(null);

  const [verifCode, setVerifCode] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  useEffect(() => {
    if (!scanToken) return;
    let active = true;
    const controller = new AbortController();

    fetch(`/api/spmb/qr-verify?scan=${encodeURIComponent(scanToken)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = (await res.json()) as {
          ok?: boolean;
          message?: string;
          tier?: 'PUBLIC' | 'PARENT' | 'COMMITTEE';
          publicSummary?: PublicSummary;
          bundle?: SpmbRegistrantBundle;
        };
        if (!active) return;
        if (!res.ok || !json.ok) {
          throw new Error(json.message || 'Token QR tidak valid.');
        }
        setTier(json.tier || 'PUBLIC');
        setPublicSummary(json.publicSummary || null);
        setBundle(json.bundle || null);
      })
      .catch((err: Error) => {
        if (active && err.name !== 'AbortError') setErrorMsg(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [scanToken]);

  const handleUnlockParent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifCode.trim().length < 4) {
      setUnlockError('Masukkan minimal 4 digit akhir WA terdaftar atau NIK anak.');
      return;
    }
    setUnlocking(true);
    setUnlockError(null);
    try {
      const res = await fetch('/api/spmb/qr-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scan_token: scanToken,
          verification_code: verifCode.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        bundle?: SpmbRegistrantBundle;
      };
      if (!res.ok || !json.ok || !json.bundle) {
        throw new Error(json.message || 'Kode verifikasi tidak sesuai.');
      }
      setTier('PARENT');
      setBundle(json.bundle);
    } catch (err) {
      setUnlockError((err as Error).message);
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {!scanToken ? (
        <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
            <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Verifikasi Keabsahan QR Formulir</span>
          </div>
          <h1 className="font-heading font-bold text-2xl text-[#0B1E4D]">
            Pindai QR Code pada Formulir Resmi F4
          </h1>
          <p className="text-sm text-[#4D5B7C] leading-relaxed">
            Halaman ini dibuka langsung dari pemindaian kode QR di halaman kartu bukti pendaftaran.
            Untuk mengecek status memakai nomor pendaftaran, gunakan menu Cek Status.
          </p>
          <Link href={spmbHref('/cek-status')} className={SPMB_PRIMARY_BTN_CLASS}>
            Buka Cek Status Pendaftaran
          </Link>
        </div>
      ) : loading ? (
        <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-8 text-sm font-medium text-[#4D5B7C]">
          Memeriksa keabsahan token QR Code pendaftaran...
        </div>
      ) : errorMsg ? (
        <div role="alert" className="rounded-2xl border border-[#991B1B]/30 bg-[#FEF2F2] p-6 space-y-3 text-[#991B1B]">
          <h1 className="font-heading font-bold text-lg">Token QR Tidak Ditemukan</h1>
          <p className="text-sm">{errorMsg}</p>
          <Link href={spmbHref('/')} className={SPMB_SECONDARY_BTN_CLASS}>
            Kembali ke Portal SPMB
          </Link>
        </div>
      ) : bundle ? (
        <div className="rounded-2xl border-2 border-[#065F46]/35 bg-[#FDFCFA] p-6 sm:p-8 space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-heading font-bold uppercase tracking-wider text-[#065F46]">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {tier === 'COMMITTEE'
                ? 'Akses Penuh Panitia (COMMITTEE)'
                : 'Akses Terverifikasi Orang Tua (PARENT)'}
            </span>
          </div>

          <div className="space-y-1">
            <h1 className="font-heading font-bold text-2xl sm:text-3xl text-[#0B1E4D] tabular-nums">
              {bundle.registrant.registration_no}
            </h1>
            <p className="text-lg font-bold text-[#141D33]">{bundle.registrant.full_name}</p>
            <p className="text-sm text-[#4D5B7C]">
              {[bundle.registrant.birth_place, bundle.registrant.birth_date].filter(Boolean).join(', ') || 'TTL menyusul'} · {bundle.wave.name}{' '}
              ({bundle.academicYear.code})
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <SpmbStatusBadge
              label={getRegistrationStatusMeta(bundle.registrant.registration_status).label}
              tone={getRegistrationStatusMeta(bundle.registrant.registration_status).tone}
            />
            <SpmbStatusBadge
              label={getPaymentStatusMeta(bundle.registrant.payment_status).label}
              tone={getPaymentStatusMeta(bundle.registrant.payment_status).tone}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-4 text-sm">
            <div>
              <div className="text-xs text-[#4D5B7C]">Sekolah Asal</div>
              <div className="font-semibold text-[#141D33]">
                {bundle.registrant.prev_school_name || 'Menyusul'}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#4D5B7C]">No. WA Terdaftar</div>
              <div className="font-semibold text-[#141D33] tabular-nums">
                {bundle.registrant.parent_wa_phone}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={spmbHref(`/cek-status?no=${encodeURIComponent(bundle.registrant.registration_no)}`)}
              className={SPMB_PRIMARY_BTN_CLASS}
            >
              Kelola Berkas di Cek Status
            </Link>
            {tier === 'COMMITTEE' ? (
              <Link href={spmbHref('/panitia')} className={SPMB_SECONDARY_BTN_CLASS}>
                Buka Konsol Panitia
              </Link>
            ) : null}
          </div>
        </div>
      ) : publicSummary ? (
        <div className="space-y-6">
          <div className="rounded-2xl border-2 border-[#065F46]/35 bg-[#FDFCFA] p-6 sm:p-8 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-heading font-bold uppercase tracking-wider text-[#065F46]">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Formulir Asli Terdaftar (Pratinjau Publik Tersamar)</span>
            </div>

            <div className="space-y-1">
              <h1 className="font-heading font-bold text-2xl text-[#0B1E4D]">
                Inisial: {publicSummary.masked_name}
              </h1>
              <p className="text-sm text-[#4D5B7C]">
                {publicSummary.school_name} · {publicSummary.academic_year_label} · Gelombang{' '}
                {publicSummary.wave_name}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <SpmbStatusBadge
                label={getRegistrationStatusMeta(publicSummary.registration_status).label}
                tone={getRegistrationStatusMeta(publicSummary.registration_status).tone}
              />
              <SpmbStatusBadge
                label={getPaymentStatusMeta(publicSummary.payment_status).label}
                tone={getPaymentStatusMeta(publicSummary.payment_status).tone}
              />
            </div>

            <p className="text-xs text-[#4D5B7C] leading-relaxed">
              Demi perlindungan data pribadi anak, nama lengkap, NIK, alamat, dan kontak hanya dapat
              dibuka oleh orang tua terdaftar atau panitia SPMB aktif.
            </p>
          </div>

          <form
            onSubmit={handleUnlockParent}
            className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-6 space-y-4"
          >
            <div className="flex items-center gap-2 font-heading font-bold text-base text-[#0B1E4D]">
              <LockOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Buka Detail Pendaftaran (Khusus Orang Tua/Wali)</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
              <div className="flex-1">
                <SpmbFieldShell
                  id="qr-unlock-code"
                  label="4 Digit Terakhir No. WA Pendaftar atau NIK Anak"
                >
                  <input
                    id="qr-unlock-code"
                    type="text"
                    inputMode="numeric"
                    value={verifCode}
                    onChange={(e) => setVerifCode(e.target.value.replace(/\D/g, '').slice(0, 16))}
                    placeholder="Contoh: 9906"
                    className={SPMB_INPUT_CLASS}
                  />
                </SpmbFieldShell>
              </div>
              <button type="submit" disabled={unlocking} className={SPMB_PRIMARY_BTN_CLASS}>
                {unlocking ? 'Memverifikasi...' : 'Buka Detail'}
              </button>
            </div>
            {unlockError ? (
              <p role="alert" className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] rounded-lg px-3 py-2">
                {unlockError}
              </p>
            ) : null}
          </form>
        </div>
      ) : null}
    </div>
  );
}
