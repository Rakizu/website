'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  HelpCircle,
  MessageCircle,
  RotateCcw,
  Send,
  Upload,
} from 'lucide-react';
import { OnboardingTour, type OnboardingSlide } from '@/components/onboarding/OnboardingTour';
import { IslamicPattern } from '@/components/ui/IslamicPattern';
import {
  SPMB_DAPODIK_REFS,
  evaluateWaveRealtime,
  type SpmbBootstrapData,
  type SpmbRefSchool,
  type SpmbRegistrantBundle,
} from '@/lib/spmb/constants';
import type { SpmbUploadKind } from '@/lib/spmb/storage';
import {
  SPMB_INPUT_CLASS,
  SPMB_PRIMARY_BTN_CLASS,
  SPMB_SECONDARY_BTN_CLASS,
  SPMB_SELECT_CLASS,
  SpmbFieldShell,
  SpmbFileThumbnail,
  executeSignedSpmbUpload,
} from '@/components/spmb/SpmbUi';
import { useSpmbPortalUrls } from '@/components/spmb/SpmbPortalShell';
import {
  buildCombinedCashNote,
  createInitialWizardState,
  type SpmbWizardFormState,
} from '@/components/spmb/wizard/types';
import { SpmbSubmissionSuccessCard } from '@/components/spmb/wizard/StepReviewAndSuccess';

type ParentRoleOption = 'AYAH' | 'IBU' | 'WALI';

type FailedUploadItem = {
  label: string;
  kind: Exclude<SpmbUploadKind, 'FORMULIR_F4'>;
  file: File;
  error: string;
};

function subscribeDraftStore(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback();
  window.addEventListener('storage', handler);
  window.addEventListener('tj-spmb-draft-sync', handler);
  return () => {
    window.removeEventListener('storage', handler);
    window.removeEventListener('tj-spmb-draft-sync', handler);
  };
}

function inferParentRoleFromForm(form: SpmbWizardFormState): ParentRoleOption {
  if (form.wali.nama.trim() || form.siswa.tinggalBersama === 'Wali') return 'WALI';
  if (form.ibu.nama.trim() && !form.ayah.nama.trim()) return 'IBU';
  return 'AYAH';
}

function getActiveParentName(form: SpmbWizardFormState, role: ParentRoleOption): string {
  if (role === 'IBU') return form.ibu.nama;
  if (role === 'WALI') return form.wali.nama;
  return form.ayah.nama;
}

export function SpmbWizard({
  initialBootstrap,
  prefill,
}: {
  initialBootstrap: SpmbBootstrapData;
  prefill: { nama?: string; ortu?: string; wa?: string };
}) {
  const formTopRef = useRef<HTMLDivElement>(null);
  const { spmbHref } = useSpmbPortalUrls();
  const { activeYear, waves, initialSchools } = initialBootstrap;
  const settings = activeYear.school_settings;
  const draftKey = `tj_spmb_draft_v2:${activeYear.code}`;

  const yearUsedTotal = useMemo(
    () => waves.reduce((sum, w) => sum + Math.max(0, Number(w.used_count || 0)), 0),
    [waves]
  );

  const openWaves = useMemo(
    () =>
      waves.filter(
        (w) => evaluateWaveRealtime(w, settings.kuota_total_spmb || 0, yearUsedTotal).canSelect
      ),
    [waves, settings.kuota_total_spmb, yearUsedTotal]
  );
  const defaultWave = openWaves[0];

  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => crypto.randomUUID());
  const [form, setForm] = useState<SpmbWizardFormState>(() =>
    createInitialWizardState({
      defaultWaveCode: defaultWave?.code || '',
      defaultNominalRp: settings.nominal_pendaftaran || 0,
      defaultTempatTtd: settings.tempat_ttd || 'Sinjai',
      defaultOpsiTunai: settings.opsi_tunai_sekolah?.[0] || '',
      defaultGraduationYear: activeYear.prefix_year || '2027',
      prefillNama: prefill.nama,
      prefillOrtu: prefill.ortu,
      prefillWa: prefill.wa,
    })
  );
  const [parentRole, setParentRole] = useState<ParentRoleOption>('AYAH');

  const [schoolSuggestions, setSchoolSuggestions] = useState<SpmbRefSchool[]>(initialSchools.slice(0, 6));
  const [schoolDropdownOpen, setSchoolDropdownOpen] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null);
  const [copiedRek, setCopiedRek] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitStatusText, setSubmitStatusText] = useState('');
  const [submittedBundle, setSubmittedBundle] = useState<SpmbRegistrantBundle | null>(null);
  const [failedUploads, setFailedUploads] = useState<FailedUploadItem[]>([]);
  const [tourSignal, setTourSignal] = useState(0);
  const [draftDismissed, setDraftDismissed] = useState(false);

  const savedDraftJson = useSyncExternalStore(
    subscribeDraftStore,
    () => {
      try {
        return window.localStorage.getItem(draftKey);
      } catch {
        return null;
      }
    },
    () => null
  );

  const persistDraftToStorage = useCallback(
    (nextForm: SpmbWizardFormState) => {
      try {
        window.localStorage.setItem(
          draftKey,
          JSON.stringify({ form: nextForm, updatedAt: Date.now() })
        );
        window.dispatchEvent(new Event('tj-spmb-draft-sync'));
      } catch {
        // Ignore storage restrictions in private browsing.
      }
    },
    [draftKey]
  );

  const clearDraftFromStorage = useCallback(() => {
    try {
      window.localStorage.removeItem(draftKey);
      window.dispatchEvent(new Event('tj-spmb-draft-sync'));
    } catch {
      // Ignore storage restrictions.
    }
  }, [draftKey]);

  const setFormAndSave = useCallback(
    (updater: (prev: SpmbWizardFormState) => SpmbWizardFormState) => {
      setDraftDismissed(true);
      setForm((prev) => {
        const next = updater(prev);
        persistDraftToStorage(next);
        return next;
      });
    },
    [persistDraftToStorage]
  );

  const handleRestoreDraft = () => {
    if (!savedDraftJson) return;
    try {
      const parsed = JSON.parse(savedDraftJson) as { form?: Partial<SpmbWizardFormState> };
      if (parsed?.form) {
        const base = createInitialWizardState({
          defaultWaveCode: defaultWave?.code || '',
          defaultNominalRp: settings.nominal_pendaftaran || 0,
          defaultTempatTtd: settings.tempat_ttd || 'Sinjai',
          defaultOpsiTunai: settings.opsi_tunai_sekolah?.[0] || '',
          defaultGraduationYear: activeYear.prefix_year || '2027',
        });
        const merged: SpmbWizardFormState = {
          ...base,
          ...parsed.form,
          siswa: { ...base.siswa, ...(parsed.form.siswa || {}) },
          sekolahAsal: { ...base.sekolahAsal, ...(parsed.form.sekolahAsal || {}) },
          kesehatan: { ...base.kesehatan, ...(parsed.form.kesehatan || {}) },
          ayah: { ...base.ayah, ...(parsed.form.ayah || {}) },
          ibu: { ...base.ibu, ...(parsed.form.ibu || {}) },
          wali: { ...base.wali, ...(parsed.form.wali || {}) },
          pembayaran: { ...base.pembayaran, ...(parsed.form.pembayaran || {}) },
          pernyataan: { ...base.pernyataan, ...(parsed.form.pernyataan || {}), agreed: false },
        };
        setForm(merged);
        setParentRole(inferParentRoleFromForm(merged));
      }
    } catch {
      clearDraftFromStorage();
    }
    setDraftDismissed(true);
  };

  useEffect(() => {
    const query = form.sekolahAsal.nama.trim();
    if (query.length < 2) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/spmb/schools?q=${encodeURIComponent(query)}`);
        const json = (await res.json()) as { ok?: boolean; schools?: SpmbRefSchool[] };
        if (!cancelled && res.ok && json.ok && Array.isArray(json.schools)) {
          setSchoolSuggestions(json.schools.slice(0, 6));
        }
      } catch {
        // Keep current suggestions on transient network issue.
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [form.sekolahAsal.nama]);

  const visibleSchoolSuggestions =
    form.sekolahAsal.nama.trim().length < 2 ? initialSchools.slice(0, 6) : schoolSuggestions;

  const parentSlides: OnboardingSlide[] = useMemo(
    () => [
      {
        id: 'parent-express-form',
        eyebrow: 'Pendaftaran Cepat 1 Halaman',
        title: 'Isi 5 Data Pokok & Pembayaran',
        description:
          'Cukup isi Nama Lengkap Anak, Jenis Kelamin, Nama Orang Tua/Wali, Nomor WhatsApp, Asal Sekolah, serta bukti transfer jika sudah membayar. Data lain bisa ditulis tangan di kertas formulir F4.',
        illustration: <CheckCircle2 className="w-9 h-9 text-[#0B1E4D]" />,
      },
      {
        id: 'parent-express-wa',
        eyebrow: 'Konfirmasi Langsung',
        title: 'Lanjut Kirim Chat ke WhatsApp Panitia',
        description:
          'Setelah formulir terkirim, Nomor Pendaftaran langsung terbit dan Anda akan diarahkan ke WhatsApp Panitia Pelayanan untuk konfirmasi cepat.',
        illustration: <MessageCircle className="w-9 h-9 text-[#065F46]" />,
      },
    ],
    []
  );

  const handleReplayParentTour = () => {
    try {
      window.localStorage.removeItem('tj_onboarding_v1:spmb-parent');
    } catch {
      // Ignore storage restriction.
    }
    setTourSignal((prev) => prev + 1);
  };

  const scrollToFormTop = () => {
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectParentRole = (nextRole: ParentRoleOption) => {
    const currentValue = getActiveParentName(form, parentRole);
    setParentRole(nextRole);
    setFormAndSave((prev) => ({
      ...prev,
      siswa: {
        ...prev.siswa,
        tinggalBersama: nextRole === 'WALI' ? 'Wali' : 'Orang Tua',
      },
      ayah: { ...prev.ayah, nama: nextRole === 'AYAH' ? currentValue : '' },
      ibu: { ...prev.ibu, nama: nextRole === 'IBU' ? currentValue : '' },
      wali: { ...prev.wali, nama: nextRole === 'WALI' ? currentValue : '' },
    }));
  };

  const handleChangeParentName = (val: string) => {
    setFormAndSave((prev) => ({
      ...prev,
      siswa: {
        ...prev.siswa,
        tinggalBersama: parentRole === 'WALI' ? 'Wali' : 'Orang Tua',
      },
      ayah: { ...prev.ayah, nama: parentRole === 'AYAH' ? val : '' },
      ibu: { ...prev.ibu, nama: parentRole === 'IBU' ? val : '' },
      wali: { ...prev.wali, nama: parentRole === 'WALI' ? val : '' },
    }));
  };

  const handlePickSchoolSuggestion = (sch: SpmbRefSchool) => {
    setFormAndSave((prev) => ({
      ...prev,
      sekolahAsal: {
        ...prev.sekolahAsal,
        nama: sch.school_name,
        npsn: sch.npsn || '',
        status: sch.school_status || '',
        jenjang: sch.level || 'SD',
        alamat: [sch.address, sch.district, sch.regency].filter(Boolean).join(', '),
      },
    }));
    setSchoolDropdownOpen(false);
    setErrors((e) => ({ ...e, sekolahAsal: '' }));
  };

  const handleCopyRekening = async () => {
    if (!settings.bank_rekening) return;
    try {
      await navigator.clipboard.writeText(settings.bank_rekening);
      setCopiedRek(true);
      window.setTimeout(() => setCopiedRek(false), 2500);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  };

  const validateExpressForm = (): boolean => {
    const nextErr: Record<string, string> = {};
    const selectedWave = waves.find((w) => w.code === form.wave_code || w.name === form.wave_code);
    const waveRt = selectedWave
      ? evaluateWaveRealtime(selectedWave, settings.kuota_total_spmb || 0, yearUsedTotal)
      : null;

    if (!form.wave_code || !waveRt || !waveRt.canSelect) {
      nextErr.wave_code = 'Pilih gelombang pendaftaran yang sedang dibuka saat ini.';
    }
    if (form.siswa.namaLengkap.trim().length < 2) {
      nextErr.namaLengkap = 'Nama lengkap anak sesuai Akta/Ijazah wajib diisi minimal 2 huruf.';
    }
    if (!form.siswa.jenisKelamin) {
      nextErr.jenisKelamin = 'Pilih jenis kelamin calon murid (Laki-laki atau Perempuan).';
    }
    const parentName = getActiveParentName(form, parentRole).trim();
    if (parentName.length < 2) {
      nextErr.namaOrtu = 'Nama orang tua (Ayah/Ibu/Wali) wajib diisi minimal 2 huruf.';
    }
    const waDigits = form.siswa.noHpWa.replace(/\D/g, '');
    if (waDigits.length < 8) {
      nextErr.noHpWa = 'Nomor WhatsApp aktif wajib diisi minimal 8 angka.';
    }
    if (form.sekolahAsal.nama.trim().length < 2) {
      nextErr.sekolahAsal = 'Nama asal sekolah (SD/MI) wajib diisi minimal 2 huruf.';
    }
    if (!form.pernyataan.agreed) {
      nextErr.agreed = 'Centang pernyataan kebenaran data sebelum mengirim pendaftaran.';
    }

    setErrors(nextErr);
    return Object.keys(nextErr).length === 0;
  };

  const handleSubmitExpress = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError(null);
    if (!validateExpressForm()) {
      setGlobalError('Mohon lengkapi kolom wajib yang ditandai merah di bawah ini.');
      scrollToFormTop();
      return;
    }

    setSubmitting(true);
    setSubmitStatusText('Menyimpan pendaftaran dan menerbitkan nomor urut...');

    try {
      const cashNote =
        form.pembayaran.metode === 'BAYAR_TUNAI_SEKOLAH'
          ? buildCombinedCashNote(form.pembayaran) || 'Akan dibayar tunai di Kantor TU Sekolah'
          : '';

      const payload = {
        idempotency_key: idempotencyKey,
        wave_code: form.wave_code,
        siswa: form.siswa,
        sekolahAsal: form.sekolahAsal,
        kesehatan: form.kesehatan,
        ayah: form.ayah,
        ibu: form.ibu,
        wali: form.wali,
        pembayaran: {
          metode: form.pembayaran.metode,
          nominalRp: form.pembayaran.nominalRp,
          bankPengirim: form.pembayaran.bankPengirim,
          namaPengirim:
            form.pembayaran.namaPengirim.trim() || getActiveParentName(form, parentRole).trim(),
          tanggalBayar: form.pembayaran.tanggalBayar,
          keteranganTunai: cashNote,
        },
        pernyataan: form.pernyataan,
      };

      const res = await fetch('/api/spmb/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        bundle?: SpmbRegistrantBundle;
      };

      if (!res.ok || !json.ok || !json.bundle) {
        throw new Error(json.message || 'Gagal menyimpan pendaftaran.');
      }

      const activeBundle = json.bundle;
      const uploadFailures: FailedUploadItem[] = [];

      if (form.pembayaran.metode === 'TRANSFER_BANK' && paymentProofFile) {
        setSubmitStatusText('Mengompresi dan mengunggah foto bukti transfer...');
        try {
          await executeSignedSpmbUpload({
            file: paymentProofFile,
            uploadKind: 'BUKTI_TRANSFER',
            registrantId: activeBundle.registrant.id,
            qrVerifyToken: activeBundle.registrant.qr_verify_token,
            registrationNo: activeBundle.registrant.registration_no,
            paymentMeta: {
              sender_bank: form.pembayaran.bankPengirim,
              sender_name:
                form.pembayaran.namaPengirim.trim() || getActiveParentName(form, parentRole).trim(),
              payment_date: form.pembayaran.tanggalBayar,
              amount_rp: form.pembayaran.nominalRp,
            },
          });
        } catch (upErr) {
          uploadFailures.push({
            label: 'Bukti Transfer Bank',
            kind: 'BUKTI_TRANSFER',
            file: paymentProofFile,
            error: (upErr as Error).message,
          });
        }
      }

      const refreshedRes = await fetch('/api/spmb/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registration_no: activeBundle.registrant.registration_no,
          verification_code: activeBundle.registrant.parent_wa_phone.slice(-4),
        }),
      }).catch(() => null);

      const refreshedJson = refreshedRes
        ? ((await refreshedRes.json().catch(() => null)) as { bundle?: SpmbRegistrantBundle } | null)
        : null;

      clearDraftFromStorage();
      setFailedUploads(uploadFailures);
      setSubmittedBundle(refreshedJson?.bundle || activeBundle);
      scrollToFormTop();
    } catch (err) {
      setGlobalError((err as Error).message || 'Pendaftaran gagal dikirim.');
      scrollToFormTop();
    } finally {
      setSubmitting(false);
      setSubmitStatusText('');
    }
  };

  const retrySingleUpload = async (item: {
    label: string;
    kind: Exclude<SpmbUploadKind, 'FORMULIR_F4'>;
    file: File;
  }) => {
    if (!submittedBundle) return;
    await executeSignedSpmbUpload({
      file: item.file,
      uploadKind: item.kind,
      registrantId: submittedBundle.registrant.id,
      qrVerifyToken: submittedBundle.registrant.qr_verify_token,
      registrationNo: submittedBundle.registrant.registration_no,
      paymentMeta:
        item.kind === 'BUKTI_TRANSFER'
          ? {
              sender_bank: form.pembayaran.bankPengirim,
              sender_name:
                form.pembayaran.namaPengirim.trim() || getActiveParentName(form, parentRole).trim(),
              payment_date: form.pembayaran.tanggalBayar,
              amount_rp: form.pembayaran.nominalRp,
            }
          : undefined,
    });
    const refreshedRes = await fetch('/api/spmb/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registration_no: submittedBundle.registrant.registration_no,
        verification_code: submittedBundle.registrant.parent_wa_phone.slice(-4),
      }),
    }).catch(() => null);
    const refreshedJson = refreshedRes
      ? ((await refreshedRes.json().catch(() => null)) as { bundle?: SpmbRegistrantBundle } | null)
      : null;
    if (refreshedJson?.bundle) {
      setSubmittedBundle(refreshedJson.bundle);
    }
    setFailedUploads((prev) => prev.filter((x) => x.kind !== item.kind));
  };

  const resetForAnother = () => {
    clearDraftFromStorage();
    setDraftDismissed(true);
    setSubmittedBundle(null);
    setFailedUploads([]);
    setPaymentProofFile(null);
    setErrors({});
    setGlobalError(null);
    setIdempotencyKey(crypto.randomUUID());
    setParentRole('AYAH');
    setForm(
      createInitialWizardState({
        defaultWaveCode: defaultWave?.code || '',
        defaultNominalRp: settings.nominal_pendaftaran || 0,
        defaultTempatTtd: settings.tempat_ttd || 'Sinjai',
        defaultOpsiTunai: settings.opsi_tunai_sekolah?.[0] || '',
        defaultGraduationYear: activeYear.prefix_year || '2027',
      })
    );
    scrollToFormTop();
  };

  const showDraftBanner = Boolean(
    savedDraftJson && !draftDismissed && !submittedBundle && openWaves.length > 0
  );
  const currentParentName = getActiveParentName(form, parentRole);
  const activeWaveSummary = useMemo(
    () => waves.find((w) => w.code === form.wave_code || w.name === form.wave_code) || defaultWave,
    [waves, form.wave_code, defaultWave]
  );

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 pb-20 sm:pb-12">
      <section className="relative overflow-hidden rounded-2xl bg-[#0B1E4D] text-white p-6 sm:p-7">
        <IslamicPattern color="#c79a45" opacity={0.07} />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="font-accent italic text-sm text-[#e3c179]">
              {activeYear.label} · NPSN {settings.npsn}
            </p>
            <h1 className="font-heading font-bold text-2xl sm:text-3xl tracking-tight text-white">
              Pendaftaran Murid Baru {settings.nama_sekolah}
            </h1>
            <p className="text-sm sm:text-base text-white/90 leading-relaxed">
              Isi 5 data pokok dan info pembayaran di bawah ini. Data lainnya cukup ditulis tangan
              di kertas formulir cetak F4.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!submittedBundle ? (
              <button
                type="button"
                onClick={handleReplayParentTour}
                className="min-h-12 px-3.5 py-2 rounded-xl bg-white/10 border border-white/25 text-white text-sm font-heading font-semibold hover:bg-white/20 inline-flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-[#e3c179]"
              >
                <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Panduan</span>
              </button>
            ) : null}
            <Link
              href={spmbHref('/cek-status')}
              className="min-h-12 px-3.5 py-2 rounded-xl bg-white/10 border border-white/25 text-white text-sm font-heading font-semibold hover:bg-white/20 inline-flex items-center justify-center shrink-0 focus-visible:outline-2 focus-visible:outline-[#e3c179]"
            >
              Cek Status
            </Link>
          </div>
        </div>
      </section>

      <div ref={formTopRef} className="scroll-mt-20">
        {openWaves.length === 0 && !submittedBundle ? (
          <div className="rounded-2xl border border-[#78350F]/25 bg-[#FDFCFA] p-6 sm:p-8 space-y-4">
            <h2 className="font-heading font-bold text-xl text-[#0B1E4D]">
              Gelombang Pendaftaran Belum Dibuka Saat Ini
            </h2>
            <p className="text-sm sm:text-base text-[#4D5B7C] leading-relaxed">
              Panitia SPMB {settings.nama_sekolah} ({activeYear.code}) belum memiliki gelombang
              pendaftaran yang terbuka berdasarkan jadwal WITA maupun kuota tersedia. Hubungi tim
              pelayanan resmi atau buka Cek Status bila Anda sudah memiliki nomor pendaftaran.
            </p>
            {waves.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {waves.map((w) => {
                  const rt = evaluateWaveRealtime(
                    w,
                    settings.kuota_total_spmb || 0,
                    yearUsedTotal
                  );
                  return (
                    <div
                      key={w.wave_id}
                      className="rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-3.5 text-sm space-y-1"
                    >
                      <div className="font-heading font-bold text-[#0B1E4D]">{w.name}</div>
                      <div className="text-xs text-[#4D5B7C] tabular-nums">
                        {w.start_date} s.d. {w.end_date}
                      </div>
                      <div className="text-xs font-semibold text-[#78350F]">{rt.statusLabel}</div>
                    </div>
                  );
                })}
              </div>
            ) : null}
            <div className="flex flex-wrap gap-3 pt-1">
              {settings.wa_pelayanan.map((wa) => (
                <a
                  key={wa.nomor}
                  href={`https://wa.me/${wa.wa_intl}?text=${encodeURIComponent(`Assalamu'alaikum ${wa.nama}, kapan gelombang pendaftaran ${activeYear.code} dibuka?`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={SPMB_PRIMARY_BTN_CLASS}
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Hubungi {wa.nama}</span>
                </a>
              ))}
              <Link href={spmbHref('/cek-status')} className={SPMB_SECONDARY_BTN_CLASS}>
                Buka Cek Status
              </Link>
            </div>
          </div>
        ) : submittedBundle ? (
          <SpmbSubmissionSuccessCard
            bundle={submittedBundle}
            failedUploads={failedUploads}
            onRetryFailedUpload={retrySingleUpload}
            onRegisterAnother={resetForAnother}
          />
        ) : (
          <form onSubmit={handleSubmitExpress} noValidate className="space-y-5">
            {showDraftBanner ? (
              <div className="rounded-2xl border border-[#1B45B4]/30 bg-[#E6EAF2]/65 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-sm text-[#0B1E4D]">
                  <strong>Ada isian terakhir yang belum terkirim di perangkat ini.</strong>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleRestoreDraft}
                    className={`${SPMB_PRIMARY_BTN_CLASS} min-h-11 px-4 py-2 text-sm`}
                  >
                    Lanjutkan Isian
                  </button>
                  <button
                    type="button"
                    onClick={resetForAnother}
                    className={`${SPMB_SECONDARY_BTN_CLASS} min-h-11 px-4 py-2 text-sm`}
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Buat Baru</span>
                  </button>
                </div>
              </div>
            ) : null}

            {globalError ? (
              <div
                role="alert"
                className="rounded-2xl border border-[#991B1B]/35 bg-[#FEF2F2] text-[#991B1B] px-5 py-4 text-sm font-semibold"
              >
                {globalError}
              </div>
            ) : null}

            {/* Gelombang Aktif */}
            <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading font-bold text-base sm:text-lg text-[#0B1E4D]">
                  Gelombang Pendaftaran
                </h2>
                {activeWaveSummary ? (
                  <span className="inline-flex items-center px-3 py-1 rounded-full border border-[#065F46]/25 bg-[#ECFDF5] text-xs font-heading font-bold text-[#065F46]">
                    {activeWaveSummary.remaining_quota >= 0
                      ? `Tersisa ${activeWaveSummary.remaining_quota} kursi`
                      : 'Dibuka Sekarang'}
                  </span>
                ) : null}
              </div>

              {openWaves.length === 1 && activeWaveSummary ? (
                <div className="rounded-xl border border-[#0B1E4D]/20 bg-[#F8F7F4] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm">
                  <span className="font-heading font-bold text-[#0B1E4D]">
                    {activeWaveSummary.name} ({activeWaveSummary.code})
                  </span>
                  <span className="text-xs text-[#4D5B7C] tabular-nums">
                    Jadwal: {activeWaveSummary.start_date} s.d. {activeWaveSummary.end_date}
                  </span>
                </div>
              ) : (
                <fieldset className="space-y-2">
                  <legend className="sr-only">Pilih Gelombang Pendaftaran</legend>
                  <div
                    role="radiogroup"
                    aria-label="Pilih Gelombang Pendaftaran"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                  >
                    {openWaves.map((w) => {
                      const selected = form.wave_code === w.code;
                      return (
                        <button
                          key={w.wave_id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setFormAndSave((p) => ({ ...p, wave_code: w.code }))}
                          className={`min-h-12 p-3.5 rounded-xl border text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                            selected
                              ? 'border-[#0B1E4D] bg-[#0B1E4D] text-white'
                              : 'border-[#7B89A6]/70 bg-white text-[#0B1E4D] hover:bg-[#E6EAF2]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-heading font-bold text-sm">{w.name}</span>
                            {selected ? <Check className="w-4 h-4 shrink-0" aria-hidden="true" /> : null}
                          </div>
                          <div
                            className={`text-xs mt-1 tabular-nums ${
                              selected ? 'text-white/85' : 'text-[#4D5B7C]'
                            }`}
                          >
                            {w.start_date} s.d. {w.end_date}
                            {w.remaining_quota >= 0 ? ` · Sisa ${w.remaining_quota}` : ''}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}
              {errors.wave_code ? (
                <p role="alert" className="text-xs font-medium text-[#991B1B]">
                  {errors.wave_code}
                </p>
              ) : null}
            </div>

            {/* 5 Data Pokok Wajib */}
            <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="font-heading font-bold text-lg sm:text-xl text-[#0B1E4D]">
                  Data Pokok Pendaftaran (5 Isian Wajib)
                </h2>
                <p className="text-sm text-[#4D5B7C] mt-0.5">
                  Isi dengan huruf jelas sesuai dokumen keluarga. Kolom pelengkap lain boleh ditulis
                  tangan di formulir cetak F4.
                </p>
              </div>

              <SpmbFieldShell
                id="spmb-nama-anak"
                label="1. Nama Lengkap Anak (sesuai Akta Kelahiran / Ijazah)"
                required
                error={errors.namaLengkap}
              >
                <input
                  id="spmb-nama-anak"
                  type="text"
                  autoComplete="name"
                  required
                  value={form.siswa.namaLengkap}
                  onChange={(e) => {
                    const value = e.target.value;
                    setErrors((prev) => ({ ...prev, namaLengkap: '' }));
                    setFormAndSave((prev) => ({
                      ...prev,
                      siswa: { ...prev.siswa, namaLengkap: value },
                    }));
                  }}
                  placeholder="Contoh: Muhammad Fatih Al Faruq"
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>

              <fieldset className="flex flex-col gap-2">
                <legend className="text-sm font-semibold text-[#0B1E4D]">
                  2. Jenis Kelamin Calon Murid <span className="text-[#991B1B]">*</span>
                </legend>
                <div
                  role="radiogroup"
                  aria-label="Jenis Kelamin Calon Murid"
                  className="grid grid-cols-2 gap-3"
                >
                  {(['Laki-laki', 'Perempuan'] as const).map((jk) => {
                    const active = form.siswa.jenisKelamin === jk;
                    return (
                      <button
                        key={jk}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setErrors((prev) => ({ ...prev, jenisKelamin: '' }));
                          setFormAndSave((prev) => ({
                            ...prev,
                            siswa: { ...prev.siswa, jenisKelamin: jk },
                          }));
                        }}
                        className={`min-h-12 px-4 py-3 rounded-xl border font-heading font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2 ${
                          active
                            ? 'border-[#0B1E4D] bg-[#0B1E4D] text-white'
                            : 'border-[#7B89A6] bg-[#FDFCFA] text-[#0B1E4D] hover:bg-[#E6EAF2]'
                        }`}
                      >
                        {active ? <Check className="w-4 h-4 shrink-0" aria-hidden="true" /> : null}
                        <span>{jk}</span>
                      </button>
                    );
                  })}
                </div>
                {errors.jenisKelamin ? (
                  <p role="alert" className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#991B1B]/20 rounded-lg px-2.5 py-1.5">
                    {errors.jenisKelamin}
                  </p>
                ) : null}
              </fieldset>

              <div className="space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label htmlFor="spmb-nama-ortu" className="text-sm font-semibold text-[#0B1E4D]">
                    3. Nama Orang Tua / Wali <span className="text-[#991B1B]">*</span>
                  </label>
                  <div
                    role="radiogroup"
                    aria-label="Pilih Ayah, Ibu, atau Wali"
                    className="inline-flex rounded-xl border border-[#7B89A6]/70 bg-[#F8F7F4] p-1 gap-1 self-start"
                  >
                    {(
                      [
                        { key: 'AYAH', label: 'Ayah' },
                        { key: 'IBU', label: 'Ibu' },
                        { key: 'WALI', label: 'Wali' },
                      ] as const
                    ).map((opt) => {
                      const active = parentRole === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => handleSelectParentRole(opt.key)}
                          className={`min-h-11 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-heading font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                            active
                              ? 'bg-[#0B1E4D] text-white'
                              : 'text-[#0B1E4D] hover:bg-[#E6EAF2]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <input
                  id="spmb-nama-ortu"
                  type="text"
                  required
                  value={currentParentName}
                  onChange={(e) => {
                    setErrors((prev) => ({ ...prev, namaOrtu: '' }));
                    handleChangeParentName(e.target.value);
                  }}
                  placeholder={`Masukkan nama lengkap ${parentRole === 'IBU' ? 'Ibu' : parentRole === 'WALI' ? 'Wali' : 'Ayah'}`}
                  className={SPMB_INPUT_CLASS}
                />
                {errors.namaOrtu ? (
                  <p role="alert" className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#991B1B]/20 rounded-lg px-2.5 py-1.5">
                    {errors.namaOrtu}
                  </p>
                ) : null}
              </div>

              <SpmbFieldShell
                id="spmb-wa"
                label="4. Nomor WhatsApp Aktif Orang Tua / Wali"
                required
                hint="Panitia menghubungi nomor ini. 4 digit terakhir juga dipakai untuk Cek Status."
                error={errors.noHpWa}
              >
                <input
                  id="spmb-wa"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  value={form.siswa.noHpWa}
                  onChange={(e) => {
                    const value = e.target.value;
                    setErrors((prev) => ({ ...prev, noHpWa: '' }));
                    setFormAndSave((prev) => ({
                      ...prev,
                      siswa: { ...prev.siswa, noHpWa: value },
                    }));
                  }}
                  placeholder="Contoh: 085326999906"
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>

              <div className="relative space-y-1.5">
                <SpmbFieldShell
                  id="spmb-asal-sekolah"
                  label="5. Asal Sekolah (SD / MI)"
                  required
                  hint="Ketik langsung nama SD atau MI asal ananda."
                  error={errors.sekolahAsal}
                >
                  <input
                    id="spmb-asal-sekolah"
                    type="text"
                    required
                    value={form.sekolahAsal.nama}
                    onFocus={() => setSchoolDropdownOpen(true)}
                    onBlur={() => {
                      window.setTimeout(() => setSchoolDropdownOpen(false), 180);
                    }}
                    onChange={(e) => {
                      const value = e.target.value;
                      setErrors((prev) => ({ ...prev, sekolahAsal: '' }));
                      setSchoolDropdownOpen(true);
                      setFormAndSave((prev) => ({
                        ...prev,
                        sekolahAsal: {
                          ...prev.sekolahAsal,
                          nama: value,
                          npsn: '',
                        },
                      }));
                    }}
                    placeholder="Contoh: SDIT Thoriqul Jannah / SDN 3 Balangnipa"
                    className={SPMB_INPUT_CLASS}
                  />
                </SpmbFieldShell>

                {schoolDropdownOpen && visibleSchoolSuggestions.length > 0 ? (
                  <div className="rounded-xl border border-[#7B89A6] bg-[#FDFCFA] shadow-sm divide-y divide-[#0B1E4D]/10 max-h-56 overflow-y-auto">
                    {visibleSchoolSuggestions.map((sch) => (
                      <button
                        key={sch.npsn}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handlePickSchoolSuggestion(sch);
                        }}
                        onClick={() => handlePickSchoolSuggestion(sch)}
                        className="w-full min-h-11 px-3.5 py-2.5 text-left hover:bg-[#E6EAF2] transition-colors flex items-center justify-between gap-2 text-sm text-[#141D33]"
                      >
                        <span className="font-semibold">{sch.school_name}</span>
                        <span className="text-xs text-[#4D5B7C] shrink-0">{sch.district || sch.level}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Pembayaran Pendaftaran */}
            <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="font-heading font-bold text-lg sm:text-xl text-[#0B1E4D]">
                  Pembayaran &amp; Bukti Transfer
                </h2>
                <p className="text-sm text-[#4D5B7C] mt-0.5">
                  Pilih cara pembayaran pendaftaran. Jika belum sempat transfer sekarang, bukti
                  transfer boleh menyusul lewat menu Cek Status.
                </p>
              </div>

              <fieldset className="space-y-3">
                <legend className="sr-only">Metode Pembayaran Pendaftaran</legend>
                <div
                  role="radiogroup"
                  aria-label="Metode Pembayaran Pendaftaran"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={form.pembayaran.metode === 'TRANSFER_BANK'}
                    onClick={() =>
                      setFormAndSave((p) => ({
                        ...p,
                        pembayaran: { ...p.pembayaran, metode: 'TRANSFER_BANK' },
                      }))
                    }
                    className={`min-h-14 p-4 rounded-xl border text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                      form.pembayaran.metode === 'TRANSFER_BANK'
                        ? 'border-[#0B1E4D] bg-[#0B1E4D] text-white'
                        : 'border-[#7B89A6]/70 bg-white text-[#0B1E4D] hover:bg-[#E6EAF2]'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-heading font-bold text-sm sm:text-base">
                      <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Transfer Bank</span>
                    </div>
                    <p
                      className={`text-xs mt-1 ${
                        form.pembayaran.metode === 'TRANSFER_BANK' ? 'text-white/85' : 'text-[#4D5B7C]'
                      }`}
                    >
                      Transfer ke rekening resmi sekolah dan unggah foto struknya di bawah.
                    </p>
                  </button>

                  {settings.izinkan_bayar_tunai_sekolah !== false ? (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={form.pembayaran.metode === 'BAYAR_TUNAI_SEKOLAH'}
                      onClick={() =>
                        setFormAndSave((p) => ({
                          ...p,
                          pembayaran: {
                            ...p.pembayaran,
                            metode: 'BAYAR_TUNAI_SEKOLAH',
                            opsiTunai:
                              p.pembayaran.opsiTunai ||
                              settings.opsi_tunai_sekolah?.[0] ||
                              'Akan dibayar tunai di Kantor TU Sekolah',
                          },
                        }))
                      }
                      className={`min-h-14 p-4 rounded-xl border text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                        form.pembayaran.metode === 'BAYAR_TUNAI_SEKOLAH'
                          ? 'border-[#0B1E4D] bg-[#0B1E4D] text-white'
                          : 'border-[#7B89A6]/70 bg-white text-[#0B1E4D] hover:bg-[#E6EAF2]'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-heading font-bold text-sm sm:text-base">
                        <Banknote className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Bayar Tunai di Sekolah</span>
                      </div>
                      <p
                        className={`text-xs mt-1 ${
                          form.pembayaran.metode === 'BAYAR_TUNAI_SEKOLAH'
                            ? 'text-white/85'
                            : 'text-[#4D5B7C]'
                        }`}
                      >
                        Membayar langsung di Kantor TU / Sekretariat saat mengantar berkas.
                      </p>
                    </button>
                  ) : null}
                </div>
              </fieldset>

              {form.pembayaran.metode === 'TRANSFER_BANK' ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#0B1E4D]/20 bg-[#F8F7F4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5 text-sm">
                      <div className="text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
                        Rekening Resmi Penerimaan
                      </div>
                      <div className="font-heading font-bold text-base text-[#0B1E4D]">
                        {settings.bank_nama || 'Hubungi WA Panitia untuk nomor rekening'}
                      </div>
                      {settings.bank_rekening ? (
                        <div className="font-mono font-bold text-lg text-[#141D33] tabular-nums">
                          {settings.bank_rekening}
                        </div>
                      ) : null}
                      <div className="text-xs text-[#4D5B7C]">
                        a.n. <strong className="text-[#141D33]">{settings.bank_atas_nama}</strong>
                        {settings.nominal_pendaftaran ? (
                          <span>
                            {' '}
                            · Biaya:{' '}
                            <strong className="text-[#141D33]">
                              Rp {settings.nominal_pendaftaran.toLocaleString('id-ID')}
                            </strong>
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {settings.bank_rekening ? (
                      <button
                        type="button"
                        onClick={() => void handleCopyRekening()}
                        className={`${SPMB_SECONDARY_BTN_CLASS} text-xs sm:text-sm min-h-12 px-4 py-2 shrink-0`}
                      >
                        <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{copiedRek ? 'Rekening Disalin' : 'Salin Rekening'}</span>
                      </button>
                    ) : null}
                  </div>

                  <div className="rounded-xl border border-dashed border-[#7B89A6] bg-[#F8F7F4] p-4 space-y-3">
                    <div>
                      <div className="font-heading font-bold text-sm text-[#0B1E4D]">
                        Unggah Foto Bukti Transfer (Opsional jika sudah transfer)
                      </div>
                      <p className="text-xs text-[#4D5B7C] mt-0.5">
                        Boleh langsung pilih foto dari galeri/kamera HP (otomatis diperkecil), atau
                        lewati jika akan transfer setelah mendapat nomor pendaftaran.
                      </p>
                    </div>

                    {paymentProofFile ? (
                      <div className="space-y-3">
                        <div className="flex items-center gap-3 rounded-xl border border-[#065F46]/30 bg-white p-3">
                          <SpmbFileThumbnail
                            key={`${paymentProofFile.name}-${paymentProofFile.size}-${paymentProofFile.lastModified}`}
                            file={paymentProofFile}
                            alt="Pratinjau bukti transfer"
                            sizeClass="w-14 h-14"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-[#065F46] truncate">
                              {paymentProofFile.name}
                            </div>
                            <div className="text-xs text-[#4D5B7C]">
                              Siap diunggah saat tombol kirim ditekan.
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPaymentProofFile(null)}
                            className="min-h-11 px-3 py-1.5 rounded-lg border border-[#991B1B]/30 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2]"
                          >
                            Hapus
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <SpmbFieldShell id="spmb-bank-pengirim" label="Bank / E-Wallet Pengirim (Opsional)">
                            <select
                              id="spmb-bank-pengirim"
                              value={form.pembayaran.bankPengirim}
                              onChange={(e) =>
                                setFormAndSave((p) => ({
                                  ...p,
                                  pembayaran: { ...p.pembayaran, bankPengirim: e.target.value },
                                }))
                              }
                              className={SPMB_SELECT_CLASS}
                            >
                              <option value="">Pilih bank pengirim...</option>
                              {SPMB_DAPODIK_REFS.bankPopuler.map((b) => (
                                <option key={b} value={b}>
                                  {b}
                                </option>
                              ))}
                            </select>
                          </SpmbFieldShell>

                          <SpmbFieldShell id="spmb-nama-pengirim" label="Nama Pemilik Rekening (Opsional)">
                            <input
                              id="spmb-nama-pengirim"
                              type="text"
                              value={form.pembayaran.namaPengirim}
                              onChange={(e) =>
                                setFormAndSave((p) => ({
                                  ...p,
                                  pembayaran: { ...p.pembayaran, namaPengirim: e.target.value },
                                }))
                              }
                              placeholder="Nama pengirim transfer"
                              className={SPMB_INPUT_CLASS}
                            />
                          </SpmbFieldShell>
                        </div>
                      </div>
                    ) : null}

                    <label className={`${SPMB_SECONDARY_BTN_CLASS} text-sm cursor-pointer`}>
                      <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{paymentProofFile ? 'Ganti Foto Bukti Transfer' : 'Pilih Foto Bukti Transfer'}</span>
                      <input
                        id="spmb-bukti-transfer"
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="sr-only"
                        disabled={submitting}
                        onChange={(e) => setPaymentProofFile(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[#78350F]/25 bg-[#FEF3C7]/60 p-4 space-y-3 text-sm text-[#141D33]">
                  <p className="font-medium text-[#78350F]">
                    Pembayaran dilakukan tunai langsung kepada Bendahara / Panitia di Kantor TU
                    {settings.nama_sekolah}.
                  </p>
                  {settings.opsi_tunai_sekolah && settings.opsi_tunai_sekolah.length > 1 ? (
                    <SpmbFieldShell id="spmb-opsi-tunai" label="Keterangan Pembayaran Tunai (Opsional)">
                      <select
                        id="spmb-opsi-tunai"
                        value={form.pembayaran.opsiTunai}
                        onChange={(e) =>
                          setFormAndSave((p) => ({
                            ...p,
                            pembayaran: { ...p.pembayaran, opsiTunai: e.target.value },
                          }))
                        }
                        className={SPMB_SELECT_CLASS}
                      >
                        {settings.opsi_tunai_sekolah.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </SpmbFieldShell>
                  ) : null}
                </div>
              )}
            </div>

            {/* Persetujuan & Kirim */}
            <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-6 space-y-4">
              <label
                htmlFor="spmb-agreed"
                className="min-h-12 flex items-start gap-3 p-3.5 rounded-xl border border-[#7B89A6] bg-[#F8F7F4] cursor-pointer"
              >
                <input
                  id="spmb-agreed"
                  type="checkbox"
                  checked={form.pernyataan.agreed}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setErrors((prev) => ({ ...prev, agreed: '' }));
                    setFormAndSave((prev) => ({
                      ...prev,
                      pernyataan: { ...prev.pernyataan, agreed: checked },
                    }));
                  }}
                  className="mt-1 w-5 h-5 accent-[#1B45B4] shrink-0"
                />
                <span className="text-sm text-[#141D33] leading-relaxed">
                  Saya menyatakan data yang diisi benar sesuai dokumen anak. Data lengkap lainnya
                  akan dilengkapi di formulir cetak F4 atau menu Cek Status.
                </span>
              </label>

              {errors.agreed ? (
                <p
                  role="alert"
                  className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#991B1B]/20 rounded-lg px-3 py-2"
                >
                  {errors.agreed}
                </p>
              ) : null}

              {submitting && submitStatusText ? (
                <p
                  role="status"
                  className="text-sm font-semibold text-[#0B1E4D] bg-[#E6EAF2] rounded-xl px-4 py-3"
                >
                  {submitStatusText}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className={`${SPMB_PRIMARY_BTN_CLASS} w-full min-h-14 text-base`}
              >
                <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{submitting ? 'Mengirim Pendaftaran...' : 'Kirim Pendaftaran Sekarang'}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      <OnboardingTour
        storageKey="tj_onboarding_v1:spmb-parent"
        slides={parentSlides}
        theme="spmb"
        finishLabel="Mulai Daftar"
        openSignal={tourSignal}
      />
    </div>
  );
}
