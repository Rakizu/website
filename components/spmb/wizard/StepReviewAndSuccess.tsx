'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  Upload,
} from 'lucide-react';
import {
  SPMB_BERKAS_SPEC,
  getPaymentStatusMeta,
  getRegistrationStatusMeta,
  type SpmbRegistrantBundle,
} from '@/lib/spmb/constants';
import type { SpmbDocKey } from '@/lib/spmb/storage';
import { generateSpmbF4Pdf } from '@/lib/spmb/pdf-f4';
import {
  SPMB_GOLD_BTN_CLASS,
  SPMB_INPUT_CLASS,
  SPMB_PRIMARY_BTN_CLASS,
  SPMB_SECONDARY_BTN_CLASS,
  SpmbFieldShell,
  SpmbStatusBadge,
  archiveGeneratedF4PdfBlob,
  triggerBlobDownload,
} from '@/components/spmb/SpmbUi';
import { SpmbQrSvg } from '@/components/spmb/SpmbQrSvg';
import { useSpmbPortalUrls } from '@/components/spmb/SpmbPortalShell';
import type { SpmbWizardFormState } from '@/components/spmb/wizard/types';

export function StepReviewAndDeclaration({
  form,
  queuedDocs,
  paymentProofFile,
  errorAgreed,
  submitting,
  submitStatusText,
  onSelectDoc,
  onChangeStatement,
}: {
  form: SpmbWizardFormState;
  queuedDocs: Partial<Record<SpmbDocKey, File>>;
  paymentProofFile: File | null;
  errorAgreed?: string;
  submitting: boolean;
  submitStatusText: string;
  onSelectDoc: (docKey: SpmbDocKey, file: File | null) => void;
  onChangeStatement: (patch: Partial<SpmbWizardFormState['pernyataan']>) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-7 space-y-5">
        <div>
          <p className="text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
            Langkah 6 (Ringkasan &amp; Unggah Berkas)
          </p>
          <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#0B1E4D] mt-0.5">
            Unggah Berkas Opsional &amp; Pernyataan
          </h2>
          <p className="text-sm text-[#4D5B7C] mt-1">
            Seluruh berkas boleh diunggah sekarang atau menyusul kapan saja lewat menu Cek Status.
          </p>
        </div>

        <div className="rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
          <div>
            <div className="text-xs text-[#4D5B7C]">Gelombang</div>
            <div className="font-heading font-bold text-[#0B1E4D]">{form.wave_code || '-'}</div>
          </div>
          <div>
            <div className="text-xs text-[#4D5B7C]">Nama Lengkap Anak</div>
            <div className="font-heading font-bold text-[#0B1E4D]">{form.siswa.namaLengkap || '-'}</div>
          </div>
          <div>
            <div className="text-xs text-[#4D5B7C]">Jenis Kelamin</div>
            <div className="font-semibold text-[#141D33]">{form.siswa.jenisKelamin || '-'}</div>
          </div>
          <div>
            <div className="text-xs text-[#4D5B7C]">Tempat &amp; Tanggal Lahir</div>
            <div className="font-semibold text-[#141D33]">
              {form.siswa.tempatLahir || '-'}, {form.siswa.tanggalLahir || '-'}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#4D5B7C]">No. WA Aktif</div>
            <div className="font-semibold text-[#141D33]">{form.siswa.noHpWa || '-'}</div>
          </div>
          <div>
            <div className="text-xs text-[#4D5B7C]">Pembayaran</div>
            <div className="font-semibold text-[#141D33]">
              {form.pembayaran.metode === 'BAYAR_TUNAI_SEKOLAH'
                ? 'Bayar Tunai di Sekolah'
                : paymentProofFile
                  ? `Transfer Bank (Lampiran: ${paymentProofFile.name})`
                  : 'Transfer Bank (Bukti menyusul)'}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="font-heading font-bold text-base text-[#0B1E4D]">
            Slot Berkas Persyaratan (Opsional Saat Pendaftaran Awal)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {SPMB_BERKAS_SPEC.map((spec) => {
              const file = queuedDocs[spec.key];
              return (
                <div
                  key={spec.key}
                  className="rounded-xl border border-[#7B89A6]/70 bg-[#F8F7F4] p-3.5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="font-heading font-bold text-sm text-[#0B1E4D]">
                      {spec.label}
                    </div>
                    <p className="text-xs text-[#4D5B7C] mt-0.5 leading-relaxed">{spec.guide}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="min-h-12 px-3.5 py-2 rounded-xl border border-[#7B89A6] bg-[#FDFCFA] hover:bg-[#E6EAF2] text-xs font-semibold text-[#0B1E4D] inline-flex items-center gap-2 cursor-pointer">
                      <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{file ? 'Ganti File' : 'Pilih Foto / PDF'}</span>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        className="sr-only"
                        disabled={submitting}
                        onChange={(e) => onSelectDoc(spec.key, e.target.files?.[0] || null)}
                      />
                    </label>
                    {file ? (
                      <div className="flex items-center gap-2 text-xs text-[#065F46] font-medium">
                        <span className="truncate max-w-[140px]">{file.name}</span>
                        <button
                          type="button"
                          onClick={() => onSelectDoc(spec.key, null)}
                          className="underline text-[#991B1B]"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-[#4D5B7C]">Status: Boleh Menyusul</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-[#0B1E4D]/20 bg-[#F8F7F4] p-4 space-y-4">
          <div className="max-w-xs">
            <SpmbFieldShell id="spmb-tempat-ttd" label="Kota Pernyataan">
              <input
                id="spmb-tempat-ttd"
                type="text"
                value={form.pernyataan.tempat}
                onChange={(e) => onChangeStatement({ tempat: e.target.value })}
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
          </div>

          <label className="min-h-12 flex items-start gap-3 cursor-pointer p-3 rounded-xl border border-[#7B89A6] bg-[#FDFCFA]">
            <input
              id="spmb-agreed"
              type="checkbox"
              checked={form.pernyataan.agreed}
              onChange={(e) => onChangeStatement({ agreed: e.target.checked })}
              className="mt-1 w-5 h-5 accent-[#1B45B4] shrink-0"
            />
            <span className="text-sm text-[#141D33] leading-relaxed">
              Saya menyatakan bahwa seluruh data yang diisikan pada formulir pendaftaran ini benar
              dan dapat dipertanggungjawabkan sesuai dokumen asli. Apabila anak kami dinyatakan
              diterima, kami bersedia mematuhi seluruh tata tertib sekolah.
            </span>
          </label>
          {errorAgreed ? (
            <p role="alert" className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] rounded-lg px-3 py-2">
              {errorAgreed}
            </p>
          ) : null}

          {submitting && submitStatusText ? (
            <p role="status" className="text-sm font-semibold text-[#0B1E4D] bg-[#E6EAF2] rounded-xl px-4 py-3">
              {submitStatusText}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function SpmbSubmissionSuccessCard({
  bundle,
  failedUploads,
  onRetryFailedUpload,
  onRegisterAnother,
}: {
  bundle: SpmbRegistrantBundle;
  failedUploads: Array<{ label: string; kind: 'BUKTI_TRANSFER' | SpmbDocKey; file: File; error: string }>;
  onRetryFailedUpload: (item: {
    label: string;
    kind: 'BUKTI_TRANSFER' | SpmbDocKey;
    file: File;
  }) => Promise<void>;
  onRegisterAnother: () => void;
}) {
  const { spmbHref } = useSpmbPortalUrls();
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);
  const [retryingKind, setRetryingKind] = useState<string | null>(null);

  const r = bundle.registrant;
  const regBadge = getRegistrationStatusMeta(r.registration_status);
  const payBadge = getPaymentStatusMeta(r.payment_status);
  const verifyPath = spmbHref(`/verifikasi?scan=${encodeURIComponent(r.qr_verify_token)}`);
  const qrUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${verifyPath}` : verifyPath;

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    setPdfFeedback(null);
    try {
      const { blob, fileName } = await generateSpmbF4Pdf(bundle);
      triggerBlobDownload(blob, fileName);
      setPdfFeedback(`Berhasil mengunduh ${fileName}.`);
      void archiveGeneratedF4PdfBlob(blob, fileName, bundle);
    } catch (err) {
      setPdfFeedback((err as Error).message || 'Gagal menyusun PDF Formulir F4.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border-2 border-[#065F46]/35 bg-[#FDFCFA] p-6 sm:p-8 space-y-6 shadow-[0_18px_48px_-24px_rgba(6,95,70,0.28)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-heading font-bold uppercase tracking-wider text-[#065F46]">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Pendaftaran Berhasil Tercatat</span>
            </div>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#0B1E4D] tabular-nums">
              {r.registration_no}
            </h2>
            <p className="text-base font-semibold text-[#141D33]">{r.full_name}</p>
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
          <p className="font-semibold text-[#0B1E4D]">Simpan Nomor Pendaftaran Ini:</p>
          <p>
            Untuk melengkapi foto akta, KK, KTP, NISN, atau memantau konfirmasi Bendahara &amp;
            Panitia, buka halaman <strong>Cek Status &amp; Berkas</strong> menggunakan Nomor Pendaftaran{' '}
            <strong className="tabular-nums">{r.registration_no}</strong> dan 4 digit akhir nomor WA{' '}
            <strong className="tabular-nums">{r.parent_wa_phone.slice(-4)}</strong>.
          </p>
        </div>

        {failedUploads.length > 0 ? (
          <div role="alert" className="rounded-xl border border-[#78350F]/30 bg-[#FEF3C7] p-4 space-y-3">
            <p className="text-sm font-bold text-[#78350F]">
              Pendaftaran tetap tersimpan, namun ada berkas yang gagal terunggah:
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
            disabled={downloadingPdf}
            onClick={handleDownloadPdf}
            className={SPMB_PRIMARY_BTN_CLASS}
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{downloadingPdf ? 'Menyusun PDF F4...' : 'Unduh Formulir Resmi F4 (PDF)'}</span>
          </button>

          <Link
            href={spmbHref(`/cek-status?no=${encodeURIComponent(r.registration_no)}`)}
            className={SPMB_GOLD_BTN_CLASS}
          >
            <span>Lanjutkan Upload Berkas &amp; Cek Status</span>
            <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
          </Link>

          <button type="button" onClick={onRegisterAnother} className={SPMB_SECONDARY_BTN_CLASS}>
            Daftar Calon Siswa Lain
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
