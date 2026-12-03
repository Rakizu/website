'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  MessageCircle,
  Printer,
  Search,
  Upload,
} from 'lucide-react';
import {
  SPMB_BERKAS_SPEC,
  SPMB_DAPODIK_REFS,
  buildParentPaymentProofWaUrl,
  getFileStatusMeta,
  getPaymentStatusMeta,
  getRegistrationStatusMeta,
  type SpmbRegistrantBundle,
} from '@/lib/spmb/constants';
import type { SpmbDocKey } from '@/lib/spmb/storage';
import { generateSpmbF4Pdf } from '@/lib/spmb/pdf-f4';
import { openSpmbF4PrintWindow } from '@/lib/spmb/print-f4-html';
import {
  SPMB_INPUT_CLASS,
  SPMB_PRIMARY_BTN_CLASS,
  SPMB_SECONDARY_BTN_CLASS,
  SPMB_SELECT_CLASS,
  SpmbFieldShell,
  SpmbStatusBadge,
  archiveGeneratedF4PdfBlob,
  executeSignedSpmbUpload,
  triggerBlobDownload,
} from '@/components/spmb/SpmbUi';

export function SpmbCheckStatusClient({ initialRegNo = '' }: { initialRegNo?: string }) {
  const [regNo, setRegNo] = useState(initialRegNo);
  const [verifCode, setVerifCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bundle, setBundle] = useState<SpmbRegistrantBundle | null>(null);

  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Payment switch & proof form states
  const [switchMethod, setSwitchMethod] = useState<'TRANSFER_BANK' | 'BAYAR_TUNAI_SEKOLAH'>(
    'TRANSFER_BANK'
  );
  const [switchCashNote, setSwitchCashNote] = useState('');
  const [senderBank, setSenderBank] = useState('');
  const [senderName, setSenderName] = useState('');
  const [switchingPay, setSwitchingPay] = useState(false);

  // Extended biodata A-D editable fields
  const [profileDraft, setProfileDraft] = useState<Record<string, string>>({});
  const [savingProfile, setSavingProfile] = useState(false);

  const hydrateDraftFromBundle = (b: SpmbRegistrantBundle) => {
    const r = b.registrant;
    setProfileDraft({
      birth_place: r.birth_place || '',
      birth_date: r.birth_date || '',
      nisn: r.nisn || '',
      student_nik: r.student_nik || '',
      family_card_no: r.family_card_no || '',
      birth_cert_no: r.birth_cert_no || '',
      address_street: r.address_street || '',
      address_rt: r.address_rt || '',
      address_rw: r.address_rw || '',
      address_village: r.address_village || '',
      address_district: r.address_district || '',
      address_regency: r.address_regency || '',
      address_province: r.address_province || '',
      postal_code: r.postal_code || '',
      prev_school_name: r.prev_school_name || '',
      prev_school_npsn: r.prev_school_npsn || '',
      prev_school_status: r.prev_school_status || '',
      prev_school_address: r.prev_school_address || '',
      hafalan_juz: r.hafalan_juz !== null && r.hafalan_juz !== undefined ? String(r.hafalan_juz) : '0',
      quran_reading_level: r.quran_reading_level || 'Lancar',
      father_name: r.father_name || '',
      father_nik: r.father_nik || '',
      father_occupation: r.father_occupation || '',
      father_income: r.father_income || '',
      father_phone: r.father_phone || '',
      mother_name: r.mother_name || '',
      mother_nik: r.mother_nik || '',
      mother_occupation: r.mother_occupation || '',
      mother_income: r.mother_income || '',
      mother_phone: r.mother_phone || '',
      guardian_name: r.guardian_name || '',
      guardian_relation: r.guardian_relation || '',
      guardian_phone: r.guardian_phone || '',
    });
    if (b.payment) {
      setSwitchMethod(b.payment.method);
      setSwitchCashNote(b.payment.cash_payment_note || '');
      setSenderBank(b.payment.sender_bank || '');
      setSenderName(b.payment.sender_name || '');
    }
  };

  const fetchStatusBundle = async (noToCheck: string, codeToCheck: string) => {
    setLoading(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const res = await fetch('/api/spmb/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registration_no: noToCheck.trim(),
          verification_code: codeToCheck.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        bundle?: SpmbRegistrantBundle;
      };
      if (!res.ok || !json.ok || !json.bundle) {
        throw new Error(json.message || 'Data pendaftaran tidak ditemukan.');
      }
      setBundle(json.bundle);
      hydrateDraftFromBundle(json.bundle);
    } catch (err) {
      setBundle(null);
      setErrorMsg((err as Error).message || 'Gagal memeriksa status pendaftaran.');
    } finally {
      setLoading(false);
    }
  };

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regNo.trim() || verifCode.trim().length < 4) {
      setErrorMsg('Isi Nomor Pendaftaran dan minimal 4 digit akhir nomor WA atau NIK anak.');
      return;
    }
    await fetchStatusBundle(regNo, verifCode);
  };

  const handleDocUpload = async (docKey: SpmbDocKey, file: File | null) => {
    if (!file || !bundle) return;
    setUploadingKey(docKey);
    setActionMsg(null);
    try {
      await executeSignedSpmbUpload({
        file,
        uploadKind: docKey,
        registrantId: bundle.registrant.id,
        registrationNo: bundle.registrant.registration_no,
        verificationCode: verifCode,
      });
      await fetchStatusBundle(bundle.registrant.registration_no, verifCode);
      setActionMsg({
        type: 'ok',
        text: `Berkas ${docKey.replace(/_/g, ' ')} berhasil diunggah ke penyimpanan privat.`,
      });
    } catch (err) {
      setActionMsg({
        type: 'err',
        text: (err as Error).message || 'Gagal mengunggah berkas.',
      });
    } finally {
      setUploadingKey(null);
    }
  };

  const handlePaymentProofUpload = async (file: File | null) => {
    if (!file || !bundle) return;
    setUploadingKey('BUKTI_TRANSFER');
    setActionMsg(null);
    try {
      await executeSignedSpmbUpload({
        file,
        uploadKind: 'BUKTI_TRANSFER',
        registrantId: bundle.registrant.id,
        registrationNo: bundle.registrant.registration_no,
        verificationCode: verifCode,
        paymentMeta: {
          sender_bank: senderBank,
          sender_name: senderName,
          payment_date: new Date().toISOString().slice(0, 10),
          amount_rp: bundle.payment?.amount_rp || 0,
        },
      });
      await fetchStatusBundle(bundle.registrant.registration_no, verifCode);
      setActionMsg({
        type: 'ok',
        text: 'Bukti transfer berhasil diunggah dan menunggu pengecekan Bendahara.',
      });
    } catch (err) {
      setActionMsg({
        type: 'err',
        text: (err as Error).message || 'Gagal mengunggah bukti transfer.',
      });
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSwitchPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundle) return;
    setSwitchingPay(true);
    setActionMsg(null);
    try {
      const res = await fetch('/api/spmb/switch-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registration_no: bundle.registrant.registration_no,
          verification_code: verifCode,
          method: switchMethod,
          cash_note: switchCashNote,
          sender_bank: senderBank,
          sender_name: senderName,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        bundle?: SpmbRegistrantBundle;
      };
      if (!res.ok || !json.ok || !json.bundle) {
        throw new Error(json.message || 'Gagal mengubah metode pembayaran.');
      }
      setBundle(json.bundle);
      hydrateDraftFromBundle(json.bundle);
      setActionMsg({ type: 'ok', text: 'Metode pembayaran berhasil diperbarui.' });
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setSwitchingPay(false);
    }
  };

  const handleSaveProfileUpdates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundle) return;
    setSavingProfile(true);
    setActionMsg(null);
    try {
      const { hafalan_juz, ...rest } = profileDraft;
      const res = await fetch('/api/spmb/update-profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registration_no: bundle.registrant.registration_no,
          verification_code: verifCode,
          updates: {
            ...rest,
            hafalan_juz: hafalan_juz === '' ? null : Number(hafalan_juz),
          },
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        bundle?: SpmbRegistrantBundle;
      };
      if (!res.ok || !json.ok || !json.bundle) {
        throw new Error(json.message || 'Gagal memperbarui biodata pelengkap.');
      }
      setBundle(json.bundle);
      hydrateDraftFromBundle(json.bundle);
      setActionMsg({ type: 'ok', text: 'Pembaruan biodata pelengkap berhasil disimpan.' });
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDownloadF4 = async () => {
    if (!bundle) return;
    setDownloadingPdf(true);
    try {
      const { blob, fileName } = await generateSpmbF4Pdf(bundle);
      triggerBlobDownload(blob, fileName);
      void archiveGeneratedF4PdfBlob(blob, fileName, bundle, { verificationCode: verifCode });
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message || 'Gagal mencetak F4 PDF.' });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePrintF4 = async () => {
    if (!bundle) return;
    try {
      const opened = await openSpmbF4PrintWindow(bundle);
      if (!opened) {
        setActionMsg({
          type: 'err',
          text: 'Izinkan popup peramban agar jendela cetak langsung F4 terbuka.',
        });
      }
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message || 'Gagal membuka pratinjau cetak F4.' });
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-7 space-y-5">
        <div>
          <p className="text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
            Layanan Orang Tua &amp; Wali
          </p>
          <h1 className="font-heading font-bold text-2xl sm:text-3xl text-[#0B1E4D] mt-0.5">
            Cek Status, Unggah Berkas &amp; Cetak Formulir F4
          </h1>
          <p className="text-sm text-[#4D5B7C] mt-1">
            Masukkan Nomor Pendaftaran dan 4 angka terakhir Nomor WhatsApp terdaftar (atau 4 angka
            terakhir NIK anak).
          </p>
        </div>

        <form onSubmit={handleLookupSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <SpmbFieldShell id="cek-no-daftar" label="Nomor Pendaftaran" required>
            <input
              id="cek-no-daftar"
              type="text"
              value={regNo}
              onChange={(e) => setRegNo(e.target.value)}
              placeholder="2027/SPMB/0001"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell id="cek-kode-verif" label="4 Digit Terakhir WA / NIK" required>
            <input
              id="cek-kode-verif"
              type="text"
              inputMode="numeric"
              value={verifCode}
              onChange={(e) => setVerifCode(e.target.value.replace(/\D/g, '').slice(0, 16))}
              placeholder="Contoh: 9906"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <button type="submit" disabled={loading} className={SPMB_PRIMARY_BTN_CLASS}>
            <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{loading ? 'Memeriksa...' : 'Periksa Status'}</span>
          </button>
        </form>

        {errorMsg ? (
          <div role="alert" className="rounded-xl border border-[#991B1B]/30 bg-[#FEF2F2] text-[#991B1B] px-4 py-3 text-sm font-medium">
            {errorMsg}
          </div>
        ) : null}
      </div>

      {bundle ? (
        <div className="space-y-6">
          {actionMsg ? (
            <div
              role={actionMsg.type === 'err' ? 'alert' : 'status'}
              className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
                actionMsg.type === 'err'
                  ? 'border-[#991B1B]/30 bg-[#FEF2F2] text-[#991B1B]'
                  : 'border-[#065F46]/30 bg-[#ECFDF5] text-[#065F46]'
              }`}
            >
              {actionMsg.text}
            </div>
          ) : null}

          <div className="rounded-2xl border-2 border-[#0B1E4D]/25 bg-[#FDFCFA] p-5 sm:p-7 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="font-heading font-bold text-2xl text-[#0B1E4D] tabular-nums">
                  {bundle.registrant.registration_no}
                </div>
                <div className="text-lg font-bold text-[#141D33]">{bundle.registrant.full_name}</div>
                <div className="text-sm text-[#4D5B7C]">
                  {bundle.academicYear.label} · {bundle.wave.name} ·{' '}
                  {bundle.registrant.prev_school_name || 'Sekolah asal menyusul'}
                </div>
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
            </div>

            {bundle.registrant.committee_notes ? (
              <div className="rounded-xl border border-[#78350F]/30 bg-[#FEF3C7] p-4 text-sm text-[#78350F]">
                <strong>Catatan Panitia:</strong> {bundle.registrant.committee_notes}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={downloadingPdf}
                onClick={handleDownloadF4}
                className={SPMB_PRIMARY_BTN_CLASS}
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{downloadingPdf ? 'Menyusun PDF F4...' : 'Unduh Formulir F4 (PDF)'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handlePrintF4()}
                className={SPMB_SECONDARY_BTN_CLASS}
              >
                <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Cetak Langsung F4</span>
              </button>
              {bundle.pdfSignedUrl ? (
                <a
                  href={bundle.pdfSignedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={SPMB_SECONDARY_BTN_CLASS}
                >
                  <span>Buka Arsip PDF Tersimpan</span>
                  <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </div>

          <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-7 space-y-5">
            <h2 className="font-heading font-bold text-xl text-[#0B1E4D]">
              Status Pembayaran &amp; Bukti Transfer
            </h2>
            {bundle.payment ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-4 space-y-1.5 text-sm">
                  <div>
                    Metode Terdaftar:{' '}
                    <strong>
                      {bundle.payment.method === 'TRANSFER_BANK'
                        ? 'Transfer Bank'
                        : 'Bayar Tunai di Sekolah'}
                    </strong>
                  </div>
                  {bundle.payment.cash_payment_note ? (
                    <div>Keterangan Tunai: {bundle.payment.cash_payment_note}</div>
                  ) : null}
                  {bundle.payment.treasurer_notes ? (
                    <div className="text-[#78350F] font-medium">
                      Catatan Bendahara: {bundle.payment.treasurer_notes}
                    </div>
                  ) : null}
                  {bundle.payment.signedUrl ? (
                    <div className="pt-1 flex flex-wrap items-center gap-3">
                      <a
                        href={bundle.payment.signedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B45B4] underline"
                      >
                        <span>Lihat Bukti Transfer Terunggah ({bundle.payment.file_name})</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                      {bundle.payment.verification_status !== 'TERVERIFIKASI_LUNAS' ? (
                        <a
                          href={
                            buildParentPaymentProofWaUrl(
                              bundle,
                              typeof window !== 'undefined' ? window.location.origin : ''
                            ).url
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-11 px-3.5 py-2 rounded-xl bg-[#065F46] text-white text-xs font-heading font-semibold inline-flex items-center gap-1.5 hover:bg-[#054d39]"
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Kabari WA Panitia</span>
                        </a>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {bundle.payment.verification_status !== 'TERVERIFIKASI_LUNAS' ? (
                  <form onSubmit={handleSwitchPayment} className="space-y-4 border-t border-[#0B1E4D]/10 pt-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <SpmbFieldShell id="status-switch-metode" label="Ganti Metode / Perbarui Info">
                        <select
                          id="status-switch-metode"
                          value={switchMethod}
                          onChange={(e) =>
                            setSwitchMethod(
                              e.target.value as 'TRANSFER_BANK' | 'BAYAR_TUNAI_SEKOLAH'
                            )
                          }
                          className={SPMB_SELECT_CLASS}
                        >
                          <option value="TRANSFER_BANK">Transfer Bank</option>
                          {bundle.academicYear.school_settings.izinkan_bayar_tunai_sekolah !== false ? (
                            <option value="BAYAR_TUNAI_SEKOLAH">Bayar Tunai di Sekolah</option>
                          ) : null}
                        </select>
                      </SpmbFieldShell>

                      {switchMethod === 'BAYAR_TUNAI_SEKOLAH' ? (
                        <SpmbFieldShell id="status-cash-note" label="Keterangan Bayar Tunai">
                          <input
                            id="status-cash-note"
                            type="text"
                            value={switchCashNote}
                            onChange={(e) => setSwitchCashNote(e.target.value)}
                            placeholder="Rencana pembayaran di kantor TU"
                            className={SPMB_INPUT_CLASS}
                          />
                        </SpmbFieldShell>
                      ) : (
                        <SpmbFieldShell id="status-sender-bank" label="Bank Pengirim">
                          <input
                            id="status-sender-bank"
                            type="text"
                            value={senderBank}
                            onChange={(e) => setSenderBank(e.target.value)}
                            placeholder="Nama bank / e-wallet"
                            className={SPMB_INPUT_CLASS}
                          />
                        </SpmbFieldShell>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-3 items-center">
                      <button type="submit" disabled={switchingPay} className={SPMB_SECONDARY_BTN_CLASS}>
                        {switchingPay ? 'Menyimpan...' : 'Simpan Metode Bayar'}
                      </button>

                      {switchMethod === 'TRANSFER_BANK' ? (
                        <label className={`${SPMB_PRIMARY_BTN_CLASS} cursor-pointer`}>
                          <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>
                            {uploadingKey === 'BUKTI_TRANSFER'
                              ? 'Mengunggah Bukti...'
                              : bundle.payment.object_path
                                ? 'Unggah Revisi Bukti Transfer'
                                : 'Unggah Bukti Transfer'}
                          </span>
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            className="sr-only"
                            disabled={uploadingKey === 'BUKTI_TRANSFER'}
                            onChange={(e) => handlePaymentProofUpload(e.target.files?.[0] || null)}
                          />
                        </label>
                      ) : null}
                    </div>
                  </form>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-7 space-y-4">
            <h2 className="font-heading font-bold text-xl text-[#0B1E4D]">
              Unggah &amp; Kelengkapan Berkas Persyaratan (Privat)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {SPMB_BERKAS_SPEC.map((spec) => {
                const fileRow = bundle.files.find((f) => f.doc_key === spec.key);
                const meta = fileRow
                  ? getFileStatusMeta(fileRow.file_status, fileRow.revision_status)
                  : { label: 'Belum Diunggah', tone: 'navy' as const };
                return (
                  <div
                    key={spec.key}
                    className="rounded-xl border border-[#7B89A6]/70 bg-[#F8F7F4] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-heading font-bold text-sm text-[#0B1E4D]">
                          {spec.label}
                        </div>
                        <SpmbStatusBadge label={meta.label} tone={meta.tone} />
                      </div>
                      {fileRow?.notes ? (
                        <p className="text-xs font-medium text-[#78350F] bg-[#FEF3C7] rounded-lg px-2.5 py-1.5">
                          Catatan Panitia: {fileRow.notes}
                        </p>
                      ) : (
                        <p className="text-xs text-[#4D5B7C]">{spec.guide}</p>
                      )}
                      {fileRow?.signedUrl ? (
                        <a
                          href={fileRow.signedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B45B4] underline"
                        >
                          <span>Lihat File Terunggah (v{fileRow.version})</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>

                    <label className={`${SPMB_SECONDARY_BTN_CLASS} text-xs min-h-12 cursor-pointer w-full sm:w-auto self-start`}>
                      <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {uploadingKey === spec.key
                          ? 'Mengunggah...'
                          : fileRow?.object_path
                            ? 'Ganti / Kirim Revisi'
                            : 'Unggah Berkas'}
                      </span>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        className="sr-only"
                        disabled={uploadingKey === spec.key}
                        onChange={(e) => handleDocUpload(spec.key, e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleSaveProfileUpdates}
            className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-7 space-y-5"
          >
            <div>
              <h2 className="font-heading font-bold text-xl text-[#0B1E4D]">
                Lengkapi Data Pelengkap &amp; Dapodik (Susulan)
              </h2>
              <p className="text-sm text-[#4D5B7C] mt-1">
                Isi NIK, NISN, KK, alamat, sekolah asal, serta data Ayah/Ibu untuk pencatatan Dapodik.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <SpmbFieldShell id="upd-tempat-lahir" label="Tempat Lahir Anak">
                <input
                  id="upd-tempat-lahir"
                  type="text"
                  value={profileDraft.birth_place || ''}
                  onChange={(e) =>
                    setProfileDraft((p) => ({ ...p, birth_place: e.target.value }))
                  }
                  placeholder="Contoh: Sinjai"
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>

              <SpmbFieldShell id="upd-tgl-lahir" label="Tanggal Lahir Anak">
                <input
                  id="upd-tgl-lahir"
                  type="date"
                  value={profileDraft.birth_date || ''}
                  onChange={(e) =>
                    setProfileDraft((p) => ({ ...p, birth_date: e.target.value }))
                  }
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>

              <SpmbFieldShell id="upd-nisn" label="NISN (10 Digit)">
                <input
                  id="upd-nisn"
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={profileDraft.nisn || ''}
                  onChange={(e) =>
                    setProfileDraft((p) => ({ ...p, nisn: e.target.value.replace(/\D/g, '') }))
                  }
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>

              <SpmbFieldShell id="upd-nik" label="NIK Anak (16 Digit)">
                <input
                  id="upd-nik"
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  value={profileDraft.student_nik || ''}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      student_nik: e.target.value.replace(/\D/g, ''),
                    }))
                  }
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>

              <SpmbFieldShell id="upd-kk" label="Nomor KK (16 Digit)">
                <input
                  id="upd-kk"
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  value={profileDraft.family_card_no || ''}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      family_card_no: e.target.value.replace(/\D/g, ''),
                    }))
                  }
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>

              <SpmbFieldShell id="upd-alamat" label="Alamat Jalan / Dusun">
                <input
                  id="upd-alamat"
                  type="text"
                  value={profileDraft.address_street || ''}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, address_street: e.target.value }))}
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>

              <SpmbFieldShell id="upd-desa" label="Desa / Kelurahan">
                <input
                  id="upd-desa"
                  type="text"
                  value={profileDraft.address_village || ''}
                  onChange={(e) =>
                    setProfileDraft((p) => ({ ...p, address_village: e.target.value }))
                  }
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>

              <SpmbFieldShell id="upd-kec" label="Kecamatan">
                <input
                  id="upd-kec"
                  type="text"
                  value={profileDraft.address_district || ''}
                  onChange={(e) =>
                    setProfileDraft((p) => ({ ...p, address_district: e.target.value }))
                  }
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>

              <SpmbFieldShell id="upd-sek-nama" label="Nama Sekolah Asal">
                <input
                  id="upd-sek-nama"
                  type="text"
                  value={profileDraft.prev_school_name || ''}
                  onChange={(e) =>
                    setProfileDraft((p) => ({ ...p, prev_school_name: e.target.value }))
                  }
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>

              <SpmbFieldShell id="upd-sek-npsn" label="NPSN Sekolah Asal (8 Digit)">
                <input
                  id="upd-sek-npsn"
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  value={profileDraft.prev_school_npsn || ''}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      prev_school_npsn: e.target.value.replace(/\D/g, ''),
                    }))
                  }
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>

              <SpmbFieldShell id="upd-quran" label="Kemampuan Baca Al-Quran">
                <select
                  id="upd-quran"
                  value={profileDraft.quran_reading_level || 'Lancar'}
                  onChange={(e) =>
                    setProfileDraft((p) => ({ ...p, quran_reading_level: e.target.value }))
                  }
                  className={SPMB_SELECT_CLASS}
                >
                  {SPMB_DAPODIK_REFS.kemampuanBacaQuran.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </SpmbFieldShell>

              <SpmbFieldShell id="upd-ayah" label="Nama Ayah Kandung">
                <input
                  id="upd-ayah"
                  type="text"
                  value={profileDraft.father_name || ''}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, father_name: e.target.value }))}
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>

              <SpmbFieldShell id="upd-ayah-nik" label="NIK Ayah (16 Digit)">
                <input
                  id="upd-ayah-nik"
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  value={profileDraft.father_nik || ''}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      father_nik: e.target.value.replace(/\D/g, ''),
                    }))
                  }
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>

              <SpmbFieldShell id="upd-ibu" label="Nama Ibu Kandung">
                <input
                  id="upd-ibu"
                  type="text"
                  value={profileDraft.mother_name || ''}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, mother_name: e.target.value }))}
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>
            </div>

            <button type="submit" disabled={savingProfile} className={SPMB_PRIMARY_BTN_CLASS}>
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{savingProfile ? 'Menyimpan Pembaruan...' : 'Simpan Pembaruan Biodata'}</span>
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
