'use client';

import React, { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  HelpCircle,
  MessageCircle,
  RotateCcw,
  Send,
} from 'lucide-react';
import { OnboardingTour, type OnboardingSlide } from '@/components/onboarding/OnboardingTour';
import { IslamicPattern } from '@/components/ui/IslamicPattern';
import {
  evaluateWaveRealtime,
  type SpmbBootstrapData,
  type SpmbRegistrantBundle,
} from '@/lib/spmb/constants';
import type { SpmbDocKey, SpmbUploadKind } from '@/lib/spmb/storage';
import {
  SPMB_PRIMARY_BTN_CLASS,
  SPMB_SECONDARY_BTN_CLASS,
  executeSignedSpmbUpload,
} from '@/components/spmb/SpmbUi';
import { useSpmbPortalUrls } from '@/components/spmb/SpmbPortalShell';
import {
  buildCombinedCashNote,
  createInitialWizardState,
  type SpmbWizardFormState,
} from '@/components/spmb/wizard/types';
import { StepBasicAndExtended } from '@/components/spmb/wizard/StepBasicAndExtended';
import {
  StepHealthAndTahfidz,
  StepPreviousSchool,
} from '@/components/spmb/wizard/StepSchoolAndHealth';
import { StepParents, StepPayment } from '@/components/spmb/wizard/StepParentsAndPayment';
import {
  StepReviewAndDeclaration,
  SpmbSubmissionSuccessCard,
} from '@/components/spmb/wizard/StepReviewAndSuccess';

const STEPS = [
  { num: 1, title: 'Data Pokok' },
  { num: 2, title: 'Sekolah Asal' },
  { num: 3, title: 'Kesehatan & Tahfidz' },
  { num: 4, title: 'Orang Tua' },
  { num: 5, title: 'Pembayaran' },
  { num: 6, title: 'Pernyataan & Kirim' },
] as const;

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

async function dataUrlToPngFile(dataUrl: string, fileName: string): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], fileName, { type: 'image/png' });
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
  const draftKey = `tj_spmb_draft_v1:${activeYear.code}`;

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

  const [step, setStep] = useState<number>(1);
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

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null);
  const [queuedDocs, setQueuedDocs] = useState<Partial<Record<SpmbDocKey, File>>>({});
  const [sigOrtuDataUrl, setSigOrtuDataUrl] = useState('');
  const [sigSiswaDataUrl, setSigSiswaDataUrl] = useState('');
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
        // Ignore storage restrictions in private browsing
      }
    },
    [draftKey]
  );

  const clearDraftFromStorage = useCallback(() => {
    try {
      window.localStorage.removeItem(draftKey);
      window.dispatchEvent(new Event('tj-spmb-draft-sync'));
    } catch {
      // Ignore storage restrictions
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
        setForm({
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
        });
      }
    } catch {
      clearDraftFromStorage();
    }
    setDraftDismissed(true);
  };

  const parentSlides: OnboardingSlide[] = useMemo(
    () => [
      {
        id: 'parent-prep',
        eyebrow: 'Langkah Awal Orang Tua',
        title: 'Siapkan Data Diri & Berkas Utama',
        description:
          'Siapkan data calon siswa, data orang tua atau wali, serta nama sekolah asal. Foto Kartu Keluarga, Akta, atau bukti bayar bisa langsung diunggah atau disusulkan nanti.',
        illustration: <FileText className="w-9 h-9 text-[#0B1E4D]" />,
      },
      {
        id: 'parent-steps',
        eyebrow: 'Formulir 6 Langkah',
        title: 'Isi Bertahap & Pilih Cara Bayar',
        description:
          'Pilih gelombang aktif, lengkapi setiap tahap formulir dengan tenang, lalu pilih pembayaran transfer atau tunai di sekretariat sekolah.',
        illustration: <ClipboardList className="w-9 h-9 text-[#8c6419]" />,
      },
      {
        id: 'parent-status',
        eyebrow: 'Pantau Verifikasi',
        title: 'Simpan Nomor Pendaftaran Resmi',
        description:
          'Setelah formulir terkirim, simpan nomor pendaftaran Anda untuk memantau hasil pemeriksaan berkas dan pengesahan pembayaran di halaman Cek Status.',
        illustration: <CheckCircle2 className="w-9 h-9 text-[#065F46]" />,
      },
    ],
    []
  );

  const handleReplayParentTour = () => {
    try {
      window.localStorage.removeItem('tj_onboarding_v1:spmb-parent');
    } catch {
      // Ignore storage restriction
    }
    setTourSignal((prev) => prev + 1);
  };

  const scrollToFormTop = () => {
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const validateBasicStep = (): boolean => {
    const nextErr: Record<string, string> = {};
    const selectedWave = waves.find((w) => w.code === form.wave_code || w.name === form.wave_code);
    const waveRt = selectedWave
      ? evaluateWaveRealtime(selectedWave, settings.kuota_total_spmb || 0, yearUsedTotal)
      : null;

    if (!form.wave_code || !waveRt || !waveRt.canSelect) {
      nextErr.wave_code = 'Pilih gelombang pendaftaran yang sedang dibuka saat ini.';
    }
    if (form.siswa.namaLengkap.trim().length < 2) {
      nextErr.namaLengkap = 'Nama lengkap anak wajib diisi minimal 2 karakter.';
    }
    if (!form.siswa.jenisKelamin) {
      nextErr.jenisKelamin = 'Pilih jenis kelamin anak.';
    }
    if (form.siswa.tempatLahir.trim().length < 2) {
      nextErr.tempatLahir = 'Tempat lahir anak wajib diisi.';
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.siswa.tanggalLahir)) {
      nextErr.tanggalLahir = 'Tanggal lahir anak wajib diisi lengkap.';
    }
    const waDigits = (form.siswa.noHpWa || form.ayah.noHp || form.ibu.noHp || form.wali.noHp).replace(
      /\D/g,
      ''
    );
    if (waDigits.length < 8) {
      nextErr.noHpWa = 'Nomor HP/WA aktif orang tua minimal 8 digit angka.';
    }
    if (form.siswa.nisn && !/^\d{10}$/.test(form.siswa.nisn)) {
      nextErr.nisn = 'NISN harus tepat 10 digit angka.';
    }
    if (form.siswa.nik && !/^\d{16}$/.test(form.siswa.nik)) {
      nextErr.nik = 'NIK anak harus tepat 16 digit angka.';
    }
    if (form.siswa.noKk && !/^\d{16}$/.test(form.siswa.noKk)) {
      nextErr.noKk = 'Nomor KK harus tepat 16 digit angka.';
    }
    if (form.siswa.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.siswa.email)) {
      nextErr.email = 'Format email tidak valid.';
    }

    setErrors(nextErr);
    return Object.keys(nextErr).length === 0;
  };

  const validateStepBeforeAdvance = (currentStep: number): boolean => {
    if (currentStep === 1) return validateBasicStep();
    if (currentStep === 2 && form.sekolahAsal.npsn && !/^\d{8}$/.test(form.sekolahAsal.npsn)) {
      setErrors({ prevNpsn: 'NPSN sekolah asal harus 8 digit angka.' });
      return false;
    }
    if (currentStep === 4) {
      const e: Record<string, string> = {};
      if (form.ayah.nik && !/^\d{16}$/.test(form.ayah.nik)) {
        e.ayahNik = 'NIK Ayah harus 16 digit angka.';
      }
      if (form.ibu.nik && !/^\d{16}$/.test(form.ibu.nik)) {
        e.ibuNik = 'NIK Ibu harus 16 digit angka.';
      }
      setErrors(e);
      return Object.keys(e).length === 0;
    }
    if (currentStep === 5 && form.pembayaran.metode === 'BAYAR_TUNAI_SEKOLAH') {
      const note = buildCombinedCashNote(form.pembayaran);
      if (note.length < 5) {
        setErrors({
          keteranganTunai: 'Pilih atau tuliskan keterangan bayar tunai minimal 5 karakter.',
        });
        return false;
      }
    }
    setErrors({});
    return true;
  };

  const goToStep = (target: number) => {
    setGlobalError(null);
    if (target > step && !validateStepBeforeAdvance(step)) {
      scrollToFormTop();
      return;
    }
    setStep(target);
    scrollToFormTop();
  };

  const handleSubmitAll = async () => {
    setGlobalError(null);
    if (!validateBasicStep()) {
      setStep(1);
      scrollToFormTop();
      return;
    }
    if (form.pembayaran.metode === 'BAYAR_TUNAI_SEKOLAH') {
      const cashNote = buildCombinedCashNote(form.pembayaran);
      if (cashNote.length < 5) {
        setErrors({ keteranganTunai: 'Keterangan bayar tunai minimal 5 karakter.' });
        setStep(5);
        scrollToFormTop();
        return;
      }
    }
    if (!form.pernyataan.agreed) {
      setErrors({ agreed: 'Centang pernyataan keabsahan data sebelum mengirim pendaftaran.' });
      return;
    }

    setErrors({});
    setSubmitting(true);
    setSubmitStatusText('Menyimpan data pendaftaran dan menerbitkan nomor registrasi...');

    try {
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
          namaPengirim: form.pembayaran.namaPengirim,
          tanggalBayar: form.pembayaran.tanggalBayar,
          keteranganTunai: buildCombinedCashNote(form.pembayaran),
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
        registrant_id?: string;
        registration_no?: string;
        qr_verify_token?: string;
        bundle?: SpmbRegistrantBundle;
      };

      if (!res.ok || !json.ok || !json.bundle) {
        throw new Error(json.message || 'Gagal menyimpan pendaftaran.');
      }

      const activeBundle = json.bundle;
      const uploadFailures: FailedUploadItem[] = [];

      if (form.pembayaran.metode === 'TRANSFER_BANK' && paymentProofFile) {
        setSubmitStatusText('Mengompresi dan mengunggah bukti transfer terenkripsi SHA-256...');
        try {
          await executeSignedSpmbUpload({
            file: paymentProofFile,
            uploadKind: 'BUKTI_TRANSFER',
            registrantId: activeBundle.registrant.id,
            qrVerifyToken: activeBundle.registrant.qr_verify_token,
            registrationNo: activeBundle.registrant.registration_no,
            paymentMeta: {
              sender_bank: form.pembayaran.bankPengirim,
              sender_name: form.pembayaran.namaPengirim,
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

      const docEntries = Object.entries(queuedDocs).filter(
        (entry): entry is [SpmbDocKey, File] => Boolean(entry[1])
      );
      for (const [docKey, file] of docEntries) {
        setSubmitStatusText(`Mengunggah berkas ${docKey.replace(/_/g, ' ')}...`);
        try {
          await executeSignedSpmbUpload({
            file,
            uploadKind: docKey,
            registrantId: activeBundle.registrant.id,
            qrVerifyToken: activeBundle.registrant.qr_verify_token,
            registrationNo: activeBundle.registrant.registration_no,
          });
        } catch (upErr) {
          uploadFailures.push({
            label: docKey.replace(/_/g, ' '),
            kind: docKey,
            file,
            error: (upErr as Error).message,
          });
        }
      }

      const sigTasks: Array<{ kind: 'TTD_ORTU' | 'TTD_SISWA'; dataUrl: string; label: string }> = [];
      if (sigOrtuDataUrl) {
        sigTasks.push({ kind: 'TTD_ORTU', dataUrl: sigOrtuDataUrl, label: 'Tanda Tangan Orang Tua' });
      }
      if (sigSiswaDataUrl) {
        sigTasks.push({ kind: 'TTD_SISWA', dataUrl: sigSiswaDataUrl, label: 'Tanda Tangan Calon Murid' });
      }
      for (const sig of sigTasks) {
        setSubmitStatusText(`Menyimpan ${sig.label}...`);
        const sigFile = await dataUrlToPngFile(sig.dataUrl, `${sig.kind.toLowerCase()}.png`);
        try {
          await executeSignedSpmbUpload({
            file: sigFile,
            uploadKind: sig.kind,
            registrantId: activeBundle.registrant.id,
            qrVerifyToken: activeBundle.registrant.qr_verify_token,
            registrationNo: activeBundle.registrant.registration_no,
          });
        } catch (upErr) {
          uploadFailures.push({
            label: sig.label,
            kind: sig.kind,
            file: sigFile,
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
              sender_name: form.pembayaran.namaPengirim,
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
    setQueuedDocs({});
    setPaymentProofFile(null);
    setSigOrtuDataUrl('');
    setSigSiswaDataUrl('');
    setErrors({});
    setGlobalError(null);
    setIdempotencyKey(crypto.randomUUID());
    setStep(1);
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

  const showDraftBanner = Boolean(savedDraftJson && !draftDismissed && !submittedBundle && openWaves.length > 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 pb-28 sm:pb-12">
      <section className="relative overflow-hidden rounded-2xl bg-[#0B1E4D] text-white p-6 sm:p-8 shadow-[0_18px_42px_-20px_rgba(11,30,77,0.45)]">
        <IslamicPattern color="#c79a45" opacity={0.07} />
        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="font-accent italic text-sm sm:text-base text-[#e3c179]">
              {activeYear.label} · NPSN {settings.npsn}
            </p>
            <h1 className="font-heading font-bold text-2xl sm:text-4xl tracking-tight text-white">
              Pendaftaran Siswa Baru {settings.nama_sekolah}
            </h1>
            <p className="text-sm sm:text-base text-white/90 leading-relaxed">
              Isi 5 data pokok untuk memperoleh Nomor Pendaftaran instan. Data NIK, KK, dan foto
              berkas dapat disusulkan lewat Cek Status.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!submittedBundle ? (
              <>
                <button
                  type="button"
                  onClick={handleReplayParentTour}
                  className="min-h-12 px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white text-sm font-heading font-semibold hover:bg-white/20 inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e3c179]"
                >
                  <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Panduan Singkat</span>
                </button>
                <button
                  type="button"
                  onClick={resetForAnother}
                  className="min-h-12 px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white text-sm font-heading font-semibold hover:bg-white/20 inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e3c179]"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Mulai Ulang</span>
                </button>
              </>
            ) : null}
            <Link
              href={spmbHref('/cek-status')}
              className="min-h-12 px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white text-sm font-heading font-semibold hover:bg-white/20 inline-flex items-center justify-center shrink-0 focus-visible:outline-2 focus-visible:outline-[#e3c179]"
            >
              Cek Status &amp; Unggah Berkas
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
            <p className="text-sm sm:text-base text-[#4D5B7C] leading-relaxed max-w-2xl">
              Panitia SPMB {settings.nama_sekolah} ({activeYear.code}) saat ini belum memiliki
              gelombang pendaftaran yang terbuka berdasarkan jadwal WITA maupun kuota tersedia.
              Hubungi tim pelayanan resmi atau buka Cek Status bila Anda sudah memiliki nomor pendaftaran.
            </p>
            {waves.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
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
          <div className="space-y-6">
            {showDraftBanner ? (
              <div className="rounded-2xl border border-[#1B45B4]/30 bg-[#E6EAF2]/65 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-sm text-[#0B1E4D]">
                  <strong>Draf pengisian tersimpan otomatis di perangkat ini.</strong> Lanjutkan isian terakhir atau mulai formulir baru.
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleRestoreDraft}
                    className={`${SPMB_PRIMARY_BTN_CLASS} min-h-11 px-4 py-2 text-xs sm:text-sm`}
                  >
                    Pulihkan Draf
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearDraftFromStorage();
                      setDraftDismissed(true);
                    }}
                    className={`${SPMB_SECONDARY_BTN_CLASS} min-h-11 px-4 py-2 text-xs sm:text-sm`}
                  >
                    Mulai Baru
                  </button>
                </div>
              </div>
            ) : null}

            <nav aria-label="Tahapan formulir pendaftaran" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {STEPS.map((sItem) => {
                const isCurrent = step === sItem.num;
                const isDone = sItem.num < step;
                return (
                  <button
                    key={sItem.num}
                    type="button"
                    aria-current={isCurrent ? 'step' : undefined}
                    onClick={() => goToStep(sItem.num)}
                    className={`min-h-12 px-3 py-2 rounded-xl border text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#1B45B4] cursor-pointer ${
                      isCurrent
                        ? 'border-[#0B1E4D] bg-[#0B1E4D] text-white'
                        : isDone
                          ? 'border-[#065F46]/35 bg-[#ECFDF5] text-[#065F46]'
                          : 'border-[#7B89A6]/60 bg-[#FDFCFA] text-[#4D5B7C] hover:bg-[#E6EAF2]'
                    }`}
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wider">
                      Langkah {sItem.num}
                    </div>
                    <div className="font-heading font-semibold text-xs sm:text-sm truncate">
                      {sItem.title}
                    </div>
                  </button>
                );
              })}
            </nav>

            {globalError ? (
              <div
                role="alert"
                className="rounded-xl border border-[#991B1B]/30 bg-[#FEF2F2] text-[#991B1B] px-4 py-3 text-sm font-medium"
              >
                {globalError}
              </div>
            ) : null}

            {step === 1 ? (
              <StepBasicAndExtended
                form={form}
                waves={waves}
                settings={settings}
                errors={errors}
                onSelectWave={(code) => setFormAndSave((prev) => ({ ...prev, wave_code: code }))}
                onChangeSiswa={(patch) =>
                  setFormAndSave((prev) => ({ ...prev, siswa: { ...prev.siswa, ...patch } }))
                }
                onChangeDistanceKm={(km) =>
                  setFormAndSave((prev) => ({ ...prev, kesehatan: { ...prev.kesehatan, jarakKm: km } }))
                }
                onQuickJumpToPayment={() => goToStep(5)}
              />
            ) : null}

            {step === 2 ? (
              <StepPreviousSchool
                form={form}
                initialSchools={initialSchools}
                errors={errors}
                onChangeSchool={(patch) =>
                  setFormAndSave((prev) => ({
                    ...prev,
                    sekolahAsal: { ...prev.sekolahAsal, ...patch },
                  }))
                }
              />
            ) : null}

            {step === 3 ? (
              <StepHealthAndTahfidz
                form={form}
                onChangeKesehatan={(patch) =>
                  setFormAndSave((prev) => ({
                    ...prev,
                    kesehatan: { ...prev.kesehatan, ...patch },
                  }))
                }
              />
            ) : null}

            {step === 4 ? (
              <StepParents
                form={form}
                errors={errors}
                onChangeAyah={(patch) =>
                  setFormAndSave((prev) => ({ ...prev, ayah: { ...prev.ayah, ...patch } }))
                }
                onChangeIbu={(patch) =>
                  setFormAndSave((prev) => ({ ...prev, ibu: { ...prev.ibu, ...patch } }))
                }
                onChangeWali={(patch) =>
                  setFormAndSave((prev) => ({ ...prev, wali: { ...prev.wali, ...patch } }))
                }
              />
            ) : null}

            {step === 5 ? (
              <StepPayment
                form={form}
                settings={settings}
                paymentProofFile={paymentProofFile}
                errors={errors}
                onChangePayment={(patch) =>
                  setFormAndSave((prev) => ({
                    ...prev,
                    pembayaran: { ...prev.pembayaran, ...patch },
                  }))
                }
                onSelectProofFile={setPaymentProofFile}
              />
            ) : null}

            {step === 6 ? (
              <StepReviewAndDeclaration
                form={form}
                queuedDocs={queuedDocs}
                paymentProofFile={paymentProofFile}
                sigOrtuDataUrl={sigOrtuDataUrl}
                sigSiswaDataUrl={sigSiswaDataUrl}
                errorAgreed={errors.agreed}
                submitting={submitting}
                submitStatusText={submitStatusText}
                onSelectDoc={(docKey, file) =>
                  setQueuedDocs((prev) => ({ ...prev, [docKey]: file || undefined }))
                }
                onChangeStatement={(patch) =>
                  setFormAndSave((prev) => ({
                    ...prev,
                    pernyataan: { ...prev.pernyataan, ...patch },
                  }))
                }
                onChangeSigOrtu={setSigOrtuDataUrl}
                onChangeSigSiswa={setSigSiswaDataUrl}
                onJumpToStep={(target) => {
                  setErrors({});
                  setStep(target);
                  scrollToFormTop();
                }}
              />
            ) : null}

            <div className="fixed bottom-0 left-0 right-0 sm:static z-30 bg-[#FDFCFA]/95 sm:bg-transparent border-t sm:border-t-0 border-[#0B1E4D]/15 px-4 sm:px-0 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] sm:pt-2 sm:pb-0 flex items-center justify-between gap-3">
              {step > 1 ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => goToStep(step - 1)}
                  className={SPMB_SECONDARY_BTN_CLASS}
                >
                  <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Sebelumnya</span>
                </button>
              ) : (
                <div className="text-xs text-[#4D5B7C] hidden sm:block">
                  Langkah {step} dari {STEPS.length} (draf tersimpan otomatis)
                </div>
              )}

              {step < 6 ? (
                <button
                  type="button"
                  onClick={() => goToStep(step + 1)}
                  className={`${SPMB_PRIMARY_BTN_CLASS} ml-auto`}
                >
                  <span>Lanjut ke Langkah {step + 1}</span>
                  <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmitAll}
                  className={`${SPMB_PRIMARY_BTN_CLASS} ml-auto`}
                >
                  <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{submitting ? 'Memproses...' : 'Kirim Pendaftaran Resmi'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {!submittedBundle ? (
        <OnboardingTour
          storageKey="tj_onboarding_v1:spmb-parent"
          slides={parentSlides}
          theme="spmb"
          finishLabel="Mulai Daftar"
          openSignal={tourSignal}
        />
      ) : null}
    </div>
  );
}
