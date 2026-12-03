'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Printer,
  RefreshCw,
  Upload,
} from 'lucide-react';
import {
  SPMB_BERKAS_SPEC,
  getPaymentStatusMeta,
  getRegistrationStatusMeta,
  type SpmbRegistrantBundle,
} from '@/lib/spmb/constants';
import type { SpmbDocKey, SpmbUploadKind } from '@/lib/spmb/storage';
import { generateSpmbF4Pdf } from '@/lib/spmb/pdf-f4';
import { openSpmbF4PrintWindow } from '@/lib/spmb/print-f4-html';
import {
  SPMB_GOLD_BTN_CLASS,
  SPMB_INPUT_CLASS,
  SPMB_PRIMARY_BTN_CLASS,
  SPMB_SECONDARY_BTN_CLASS,
  SpmbFieldShell,
  SpmbFileThumbnail,
  SpmbStatusBadge,
  archiveGeneratedF4PdfBlob,
  triggerBlobDownload,
} from '@/components/spmb/SpmbUi';
import { SpmbQrSvg } from '@/components/spmb/SpmbQrSvg';
import { useSpmbPortalUrls } from '@/components/spmb/SpmbPortalShell';
import { SignaturePadCanvas } from '@/components/spmb/wizard/SignaturePadCanvas';
import type { SpmbWizardFormState } from '@/components/spmb/wizard/types';

export function StepReviewAndDeclaration({
  form,
  queuedDocs,
  paymentProofFile,
  sigOrtuDataUrl,
  sigSiswaDataUrl,
  errorAgreed,
  submitting,
  submitStatusText,
  onSelectDoc,
  onChangeStatement,
  onChangeSigOrtu,
  onChangeSigSiswa,
  onJumpToStep,
}: {
  form: SpmbWizardFormState;
  queuedDocs: Partial<Record<SpmbDocKey, File>>;
  paymentProofFile: File | null;
  sigOrtuDataUrl: string;
  sigSiswaDataUrl: string;
  errorAgreed?: string;
  submitting: boolean;
  submitStatusText: string;
  onSelectDoc: (docKey: SpmbDocKey, file: File | null) => void;
  onChangeStatement: (patch: Partial<SpmbWizardFormState['pernyataan']>) => void;
  onChangeSigOrtu: (dataUrl: string) => void;
  onChangeSigSiswa: (dataUrl: string) => void;
  onJumpToStep: (targetStep: number) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-7 space-y-5">
        <div>
          <p className="text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
            Langkah 6 (Ringkasan &amp; Unggah Berkas)
          </p>
          <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#0B1E4D] mt-0.5">
            Periksa Ringkasan, Berkas Opsional &amp; Pernyataan
          </h2>
          <p className="text-sm text-[#4D5B7C] mt-1">
            Periksa data Anda atau tekan tombol Ubah bila ingin memperbaiki bagian tertentu sebelum dikirim.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-sm">
          <div className="rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading font-bold text-sm text-[#0B1E4D]">A. Identitas Calon Murid</h3>
              <button
                type="button"
                onClick={() => onJumpToStep(1)}
                className="text-xs font-bold text-[#1B45B4] underline cursor-pointer"
              >
                Ubah
              </button>
            </div>
            <div className="font-semibold text-[#141D33]">
              {form.siswa.namaLengkap || '-'} ({form.siswa.jenisKelamin || '-'})
            </div>
            <div className="text-xs text-[#4D5B7C]">
              TTL: {form.siswa.tempatLahir || '-'}, {form.siswa.tanggalLahir || '-'}
            </div>
            <div className="text-xs text-[#4D5B7C] tabular-nums">
              WA: {form.siswa.noHpWa || '-'} | NIK: {form.siswa.nik || 'Menyusul'} | KK: {form.siswa.noKk || 'Menyusul'}
            </div>
          </div>

          <div className="rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading font-bold text-sm text-[#0B1E4D]">B &amp; C. Sekolah &amp; Tahfidz</h3>
              <button
                type="button"
                onClick={() => onJumpToStep(2)}
                className="text-xs font-bold text-[#1B45B4] underline cursor-pointer"
              >
                Ubah
              </button>
            </div>
            <div className="font-semibold text-[#141D33]">
              {form.sekolahAsal.nama || 'Sekolah asal boleh menyusul'}
            </div>
            <div className="text-xs text-[#4D5B7C]">
              Status: {form.sekolahAsal.status || '-'} | NPSN: {form.sekolahAsal.npsn || '-'}
            </div>
            <div className="text-xs text-[#4D5B7C]">
              Hafalan: {form.kesehatan.hafalanJuz || '0'} Juz | Bacaan: {form.kesehatan.kemampuanBacaQuran}
            </div>
          </div>

          <div className="rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading font-bold text-sm text-[#0B1E4D]">D. Data Orang Tua / Wali</h3>
              <button
                type="button"
                onClick={() => onJumpToStep(4)}
                className="text-xs font-bold text-[#1B45B4] underline cursor-pointer"
              >
                Ubah
              </button>
            </div>
            <div className="text-xs text-[#141D33]">
              <strong>Ayah:</strong> {form.ayah.nama || 'Menyusul'} {form.ayah.pekerjaan ? `(${form.ayah.pekerjaan})` : ''}
            </div>
            <div className="text-xs text-[#141D33]">
              <strong>Ibu:</strong> {form.ibu.nama || 'Menyusul'} {form.ibu.pekerjaan ? `(${form.ibu.pekerjaan})` : ''}
            </div>
            {form.wali.nama ? (
              <div className="text-xs text-[#141D33]">
                <strong>Wali:</strong> {form.wali.nama} ({form.wali.hubungan || 'Wali'})
              </div>
            ) : null}
          </div>

          <div className="rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading font-bold text-sm text-[#0B1E4D]">E. Gelombang &amp; Pembayaran</h3>
              <button
                type="button"
                onClick={() => onJumpToStep(5)}
                className="text-xs font-bold text-[#1B45B4] underline cursor-pointer"
              >
                Ubah
              </button>
            </div>
            <div className="font-semibold text-[#141D33]">Gelombang: {form.wave_code || '-'}</div>
            <div className="text-xs text-[#4D5B7C]">
              {form.pembayaran.metode === 'BAYAR_TUNAI_SEKOLAH'
                ? 'Metode: Bayar Tunai di Sekolah'
                : paymentProofFile
                  ? `Metode: Transfer Bank (${paymentProofFile.name})`
                  : 'Metode: Transfer Bank (Bukti TF dapat menyusul)'}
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

                  {file ? (
                    <div className="flex items-center gap-2.5 bg-white rounded-lg border border-[#065F46]/25 p-2">
                      <SpmbFileThumbnail
                        key={`${file.name}-${file.size}-${file.lastModified}`}
                        file={file}
                        alt={`Pratinjau ${spec.label}`}
                        sizeClass="w-11 h-11"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[#065F46] truncate">{file.name}</div>
                        <button
                          type="button"
                          onClick={() => onSelectDoc(spec.key, null)}
                          className="text-xs underline text-[#991B1B] font-semibold cursor-pointer"
                        >
                          Batal pilih file
                        </button>
                      </div>
                    </div>
                  ) : null}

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
                    {!file ? (
                      <span className="text-xs text-[#4D5B7C]">Status: Boleh Menyusul</span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-[#0B1E4D]/20 bg-[#F8F7F4] p-4 space-y-5">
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SignaturePadCanvas
              id="spmb-sig-ortu"
              label="Tanda Tangan Orang Tua / Wali di Layar"
              hint="Boleh dikosongkan bila ingin menandatangani formulir kertas F4 secara langsung."
              valueDataUrl={sigOrtuDataUrl}
              onChange={onChangeSigOrtu}
            />
            <SignaturePadCanvas
              id="spmb-sig-siswa"
              label="Tanda Tangan Calon Murid di Layar"
              hint="Boleh dikosongkan bila ananda ingin tanda tangan menggunakan pulpen di kertas."
              valueDataUrl={sigSiswaDataUrl}
              onChange={onChangeSigSiswa}
            />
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

          <button
            type="button"
            onClick={() => void handleDirectPrint()}
            className={SPMB_SECONDARY_BTN_CLASS}
          >
            <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Cetak Langsung F4</span>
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
