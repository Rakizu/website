'use client';

import React, { useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  MessageCircle,
  Printer,
  Save,
  X,
} from 'lucide-react';
import {
  SPMB_BERKAS_SPEC,
  getFileStatusMeta,
  getPaymentStatusMeta,
  getRegistrationStatusMeta,
  toIntlWaPhone,
  type FileRevisionStatus,
  type PaymentVerificationStatus,
  type RegistrationStatus,
  type SpmbRegistrantBundle,
} from '@/lib/spmb/constants';
import type { SpmbRole } from '@/lib/spmb/auth';
import { generateSpmbF4Pdf } from '@/lib/spmb/pdf-f4';
import { openSpmbF4PrintWindow } from '@/lib/spmb/print-f4-html';
import {
  SPMB_INPUT_CLASS,
  SPMB_PRIMARY_BTN_CLASS,
  SPMB_SECONDARY_BTN_CLASS,
  SPMB_SELECT_CLASS,
  SPMB_TEXTAREA_CLASS,
  SpmbFieldShell,
  SpmbStatusBadge,
  triggerBlobDownload,
} from '@/components/spmb/SpmbUi';

export function RegistrantDetailDrawer({
  registrantId,
  actorRole,
  onClose,
  onUpdated,
}: {
  registrantId: string | null;
  actorRole: SpmbRole;
  onClose: () => void;
  onUpdated: () => Promise<void>;
}) {
  const [loading, setLoading] = useState(Boolean(registrantId));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bundle, setBundle] = useState<SpmbRegistrantBundle | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [regStatus, setRegStatus] = useState<RegistrationStatus>('MENUNGGU_VERIFIKASI');
  const [committeeNotes, setCommitteeNotes] = useState('');
  const [savingReg, setSavingReg] = useState(false);

  const [payVerifStatus, setPayVerifStatus] =
    useState<PaymentVerificationStatus>('MENUNGGU_VERIFIKASI');
  const [payAmount, setPayAmount] = useState('0');
  const [treasurerNotes, setTreasurerNotes] = useState('');
  const [savingPay, setSavingPay] = useState(false);

  const [fileNotesDraft, setFileNotesDraft] = useState<Record<string, string>>({});
  const [savingFileKey, setSavingFileKey] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const canVerifyFilesAndReg = actorRole === 'ADMIN' || actorRole === 'PELAYANAN';
  const canVerifyPayment = actorRole === 'ADMIN' || actorRole === 'BENDAHARA';

  useEffect(() => {
    if (!registrantId) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [registrantId, onClose]);

  useEffect(() => {
    if (!registrantId) return;
    let active = true;
    const controller = new AbortController();

    fetch(`/api/spmb/panitia/detail?id=${encodeURIComponent(registrantId)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = (await res.json()) as {
          ok?: boolean;
          message?: string;
          bundle?: SpmbRegistrantBundle;
        };
        if (!active) return;
        if (!res.ok || !json.ok || !json.bundle) {
          throw new Error(json.message || 'Gagal memuat detail pendaftar.');
        }
        setBundle(json.bundle);
        setRegStatus(json.bundle.registrant.registration_status);
        setCommitteeNotes(json.bundle.registrant.committee_notes || '');
        if (json.bundle.payment) {
          setPayVerifStatus(json.bundle.payment.verification_status);
          setPayAmount(String(json.bundle.payment.amount_rp || 0));
          setTreasurerNotes(json.bundle.payment.treasurer_notes || '');
        }
        const fNotes: Record<string, string> = {};
        json.bundle.files.forEach((f) => {
          fNotes[f.doc_key] = f.notes || '';
        });
        setFileNotesDraft(fNotes);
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
  }, [registrantId]);

  if (!registrantId) return null;

  const syncAfterMutation = async (nextBundle: SpmbRegistrantBundle | undefined) => {
    if (nextBundle) setBundle(nextBundle);
    await onUpdated();
  };

  const handleSaveRegistrantDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundle) return;
    setSavingReg(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/spmb/panitia/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'registrant',
          registrant_id: bundle.registrant.id,
          new_status: regStatus,
          committee_notes: committeeNotes,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        bundle?: SpmbRegistrantBundle;
      };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal menyimpan status.');
      await syncAfterMutation(json.bundle);
      setFeedback({ type: 'ok', text: 'Status pendaftaran dan catatan panitia disimpan.' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSavingReg(false);
    }
  };

  const handleSaveFileDecision = async (
    docKey: string,
    revisionStatus: FileRevisionStatus
  ) => {
    if (!bundle) return;
    setSavingFileKey(docKey);
    setFeedback(null);
    try {
      const res = await fetch('/api/spmb/panitia/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'file',
          registrant_id: bundle.registrant.id,
          doc_key: docKey,
          revision_status: revisionStatus,
          notes: fileNotesDraft[docKey] || '',
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        bundle?: SpmbRegistrantBundle;
      };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal memperbarui berkas.');
      await syncAfterMutation(json.bundle);
      setFeedback({ type: 'ok', text: `Status berkas ${docKey.replace(/_/g, ' ')} diperbarui.` });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSavingFileKey(null);
    }
  };

  const handleSavePaymentDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundle) return;
    setSavingPay(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/spmb/panitia/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'payment',
          registrant_id: bundle.registrant.id,
          verification_status: payVerifStatus,
          amount_rp: Number(payAmount || 0),
          treasurer_notes: treasurerNotes,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        bundle?: SpmbRegistrantBundle;
      };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal memperbarui pembayaran.');
      await syncAfterMutation(json.bundle);
      setFeedback({ type: 'ok', text: 'Keputusan pembayaran oleh Bendahara disimpan.' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSavingPay(false);
    }
  };

  const handleDownloadF4 = async () => {
    if (!bundle) return;
    setDownloadingPdf(true);
    try {
      const { blob, fileName } = await generateSpmbF4Pdf(bundle);
      triggerBlobDownload(blob, fileName);
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message || 'Gagal mencetak PDF F4.' });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePrintF4 = async () => {
    if (!bundle) return;
    try {
      const opened = await openSpmbF4PrintWindow(bundle);
      if (!opened) {
        setFeedback({
          type: 'err',
          text: 'Izinkan popup peramban agar pratinjau cetak F4 terbuka.',
        });
      }
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message || 'Gagal membuka cetak langsung F4.' });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Detail dan Verifikasi Pendaftar"
      className="fixed inset-0 z-50 flex justify-end bg-[#091229]/55"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl h-full bg-[#F8F7F4] border-l border-[#0B1E4D]/20 overflow-y-auto p-5 sm:p-7 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#0B1E4D]/15 pb-4">
          <div>
            <div className="text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
              Detail Lengkap Pendaftar
            </div>
            <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#0B1E4D]">
              {bundle ? `${bundle.registrant.registration_no} · ${bundle.registrant.full_name}` : 'Memuat Pendaftar'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel detail"
            className="min-h-12 min-w-12 px-3 rounded-xl border border-[#7B89A6] bg-[#FDFCFA] text-[#0B1E4D] hover:bg-[#E6EAF2] inline-flex items-center gap-1.5 font-semibold text-sm"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Tutup</span>
          </button>
        </div>

        {loading ? (
          <div className="p-8 rounded-2xl bg-[#FDFCFA] border border-[#7B89A6]/50 text-sm text-[#4D5B7C]">
            Memuat berkas dan riwayat audit pendaftar...
          </div>
        ) : errorMsg ? (
          <div role="alert" className="p-5 rounded-2xl bg-[#FEF2F2] border border-[#991B1B]/30 text-sm text-[#991B1B]">
            {errorMsg}
          </div>
        ) : bundle ? (
          <div className="space-y-6 pb-8">
            {feedback ? (
              <div
                role={feedback.type === 'err' ? 'alert' : 'status'}
                className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
                  feedback.type === 'err'
                    ? 'bg-[#FEF2F2] border-[#991B1B]/30 text-[#991B1B]'
                    : 'bg-[#ECFDF5] border-[#065F46]/30 text-[#065F46]'
                }`}
              >
                {feedback.text}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FDFCFA] border border-[#0B1E4D]/15 rounded-2xl p-4">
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

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={downloadingPdf}
                  onClick={handleDownloadF4}
                  className={`${SPMB_SECONDARY_BTN_CLASS} text-xs`}
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{downloadingPdf ? 'Mencetak...' : 'Cetak F4 PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handlePrintF4()}
                  className={`${SPMB_SECONDARY_BTN_CLASS} text-xs`}
                >
                  <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Cetak Langsung</span>
                </button>
                <a
                  href={`https://wa.me/${toIntlWaPhone(bundle.registrant.parent_wa_phone)}?text=${encodeURIComponent(
                    `Assalamu'alaikum Bapak/Ibu wali dari ${bundle.registrant.full_name} (${bundle.registrant.registration_no}). Informasi SPMB ${bundle.academicYear.school_settings.nama_sekolah}: status saat ini ${bundle.registrant.registration_status.replace(/_/g, ' ')}.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${SPMB_PRIMARY_BTN_CLASS} text-xs`}
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Balas WA ({bundle.registrant.parent_wa_phone})</span>
                </a>
              </div>
            </div>

            <div className="rounded-2xl border border-[#7B89A6]/50 bg-[#FDFCFA] p-5 space-y-3 text-sm">
              <h3 className="font-heading font-bold text-base text-[#0B1E4D]">Ringkasan Biodata A sampai D</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><strong>TTL / Gender:</strong> {[bundle.registrant.birth_place, bundle.registrant.birth_date].filter(Boolean).join(', ') || 'Menyusul'} ({bundle.registrant.gender})</div>
                <div><strong>NIK / NISN / KK:</strong> {bundle.registrant.student_nik || '-'} / {bundle.registrant.nisn || '-'} / {bundle.registrant.family_card_no || '-'}</div>
                <div><strong>Sekolah Asal:</strong> {bundle.registrant.prev_school_name || '-'} ({bundle.registrant.prev_school_npsn || 'NPSN belum ada'})</div>
                <div><strong>Alamat:</strong> {[bundle.registrant.address_street, bundle.registrant.address_village, bundle.registrant.address_district, bundle.registrant.address_regency].filter(Boolean).join(', ') || '-'}</div>
                <div><strong>Tahfidz / Quran:</strong> {bundle.registrant.hafalan_juz ?? 0} Juz ({bundle.registrant.quran_reading_level})</div>
                <div><strong>Ayah / Ibu:</strong> {bundle.registrant.father_name || '-'} / {bundle.registrant.mother_name || '-'}</div>
              </div>
            </div>

            {canVerifyFilesAndReg ? (
              <form
                onSubmit={handleSaveRegistrantDecision}
                className="rounded-2xl border border-[#0B1E4D]/25 bg-[#FDFCFA] p-5 space-y-4"
              >
                <h3 className="font-heading font-bold text-base text-[#0B1E4D]">
                  Keputusan Verifikasi Pendaftar (Pelayanan / Admin)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <SpmbFieldShell id="drawer-reg-status" label="Status Pendaftaran">
                    <select
                      id="drawer-reg-status"
                      value={regStatus}
                      onChange={(e) => setRegStatus(e.target.value as RegistrationStatus)}
                      className={SPMB_SELECT_CLASS}
                    >
                      <option value="MENUNGGU_VERIFIKASI">Menunggu Verifikasi</option>
                      <option value="PERLU_REVISI">Perlu Revisi</option>
                      <option value="TERVERIFIKASI">Terverifikasi</option>
                      <option value="DITERIMA">Diterima</option>
                      <option value="DITOLAK">Ditolak</option>
                      <option value="MENGUNDURKAN_DIRI">Mengundurkan Diri</option>
                    </select>
                  </SpmbFieldShell>

                  <SpmbFieldShell id="drawer-reg-notes" label="Catatan untuk Orang Tua">
                    <input
                      id="drawer-reg-notes"
                      type="text"
                      value={committeeNotes}
                      onChange={(e) => setCommitteeNotes(e.target.value)}
                      placeholder="Tampil pada menu Cek Status orang tua"
                      className={SPMB_INPUT_CLASS}
                    />
                  </SpmbFieldShell>
                </div>

                <button type="submit" disabled={savingReg} className={SPMB_PRIMARY_BTN_CLASS}>
                  <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{savingReg ? 'Menyimpan...' : 'Simpan Keputusan Pendaftar'}</span>
                </button>
              </form>
            ) : null}

            <div className="rounded-2xl border border-[#7B89A6]/50 bg-[#FDFCFA] p-5 space-y-4">
              <h3 className="font-heading font-bold text-base text-[#0B1E4D]">
                Verifikasi Berkas Privat (`spmb-private`)
              </h3>
              <div className="space-y-3">
                {SPMB_BERKAS_SPEC.map((spec) => {
                  const f = bundle.files.find((x) => x.doc_key === spec.key);
                  const badge = f
                    ? getFileStatusMeta(f.file_status, f.revision_status)
                    : { label: 'Belum Ada', tone: 'navy' as const };
                  return (
                    <div
                      key={spec.key}
                      className="rounded-xl border border-[#7B89A6]/60 bg-[#F8F7F4] p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-heading font-bold text-sm text-[#0B1E4D]">
                            {spec.label}
                          </div>
                          {f?.file_name ? (
                            <div className="text-xs text-[#4D5B7C]">
                              {f.file_name} (v{f.version} · {Math.round(f.size_bytes / 1024)} KB)
                            </div>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-2">
                          <SpmbStatusBadge label={badge.label} tone={badge.tone} />
                          {f?.signedUrl ? (
                            <a
                              href={f.signedUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-11 px-3 rounded-xl border border-[#1B45B4] text-[#1B45B4] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#E6EAF2]"
                            >
                              <span>Buka Berkas</span>
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            </a>
                          ) : null}
                        </div>
                      </div>

                      {canVerifyFilesAndReg && f ? (
                        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                          <input
                            type="text"
                            aria-label={`Catatan untuk ${spec.label}`}
                            value={fileNotesDraft[spec.key] || ''}
                            onChange={(e) =>
                              setFileNotesDraft((prev) => ({ ...prev, [spec.key]: e.target.value }))
                            }
                            placeholder="Catatan revisi (opsional)"
                            className={`${SPMB_INPUT_CLASS} flex-1`}
                          />
                          <div className="flex gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={savingFileKey === spec.key}
                              onClick={() => handleSaveFileDecision(spec.key, 'VALID')}
                              className="min-h-12 px-3.5 rounded-xl bg-[#065F46] text-white text-xs font-semibold hover:opacity-90"
                            >
                              Tandai Valid
                            </button>
                            <button
                              type="button"
                              disabled={savingFileKey === spec.key}
                              onClick={() => handleSaveFileDecision(spec.key, 'PERLU_UNGGAH_ULANG')}
                              className="min-h-12 px-3.5 rounded-xl bg-[#991B1B] text-white text-xs font-semibold hover:opacity-90"
                            >
                              Minta Ulang
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            {bundle.payment ? (
              <form
                onSubmit={handleSavePaymentDecision}
                className="rounded-2xl border border-[#7B89A6]/50 bg-[#FDFCFA] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-heading font-bold text-base text-[#0B1E4D]">
                    Loket Bendahara &amp; Bukti Pembayaran
                  </h3>
                  {bundle.payment.signedUrl ? (
                    <a
                      href={bundle.payment.signedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-11 px-3 rounded-xl border border-[#1B45B4] text-[#1B45B4] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#E6EAF2]"
                    >
                      <span>Buka Struk Transfer</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  ) : null}
                </div>

                <div className="rounded-xl bg-[#F8F7F4] p-3.5 text-sm space-y-1">
                  <div>
                    <strong>Metode:</strong>{' '}
                    {bundle.payment.method === 'TRANSFER_BANK'
                      ? `Transfer Bank (${bundle.payment.sender_bank || '-'} a.n. ${bundle.payment.sender_name || '-'})`
                      : `Bayar Tunai (${bundle.payment.cash_payment_note || '-'})`}
                  </div>
                  {bundle.payment.sha256_hash ? (
                    <div className="text-xs text-[#4D5B7C] break-all">
                      SHA-256 Bukti: {bundle.payment.sha256_hash}
                    </div>
                  ) : null}
                </div>

                {canVerifyPayment ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <SpmbFieldShell id="drawer-pay-status" label="Status Verifikasi Pembayaran">
                        <select
                          id="drawer-pay-status"
                          value={payVerifStatus}
                          onChange={(e) =>
                            setPayVerifStatus(e.target.value as PaymentVerificationStatus)
                          }
                          className={SPMB_SELECT_CLASS}
                        >
                          <option value="MENUNGGU_VERIFIKASI">Menunggu Verifikasi</option>
                          <option value="BAYAR_TUNAI_BELUM_LUNAS">Bayar Tunai Belum Lunas</option>
                          <option value="TERVERIFIKASI_LUNAS">Terverifikasi Lunas</option>
                          <option value="DITOLAK">Ditolak</option>
                        </select>
                      </SpmbFieldShell>

                      <SpmbFieldShell id="drawer-pay-amount" label="Nominal Tercatat (Rp)">
                        <input
                          id="drawer-pay-amount"
                          type="number"
                          min={0}
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          className={SPMB_INPUT_CLASS}
                        />
                      </SpmbFieldShell>
                    </div>

                    <SpmbFieldShell id="drawer-pay-notes" label="Catatan / No. Kwitansi Bendahara">
                      <textarea
                        id="drawer-pay-notes"
                        value={treasurerNotes}
                        onChange={(e) => setTreasurerNotes(e.target.value)}
                        className={SPMB_TEXTAREA_CLASS}
                      />
                    </SpmbFieldShell>

                    <button type="submit" disabled={savingPay} className={SPMB_PRIMARY_BTN_CLASS}>
                      <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{savingPay ? 'Menyimpan...' : 'Sahkan Status Pembayaran'}</span>
                    </button>
                  </>
                ) : null}
              </form>
            ) : null}

            {bundle.auditLogs && bundle.auditLogs.length > 0 ? (
              <div className="rounded-2xl border border-[#7B89A6]/50 bg-[#FDFCFA] p-5 space-y-3">
                <h3 className="font-heading font-bold text-base text-[#0B1E4D]">
                  Riwayat Jejak Audit (`spmb_audit_logs`)
                </h3>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {bundle.auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-[#0B1E4D]/10 bg-[#F8F7F4] p-3 text-xs space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2 font-semibold text-[#0B1E4D]">
                        <span>{log.action}</span>
                        <span className="text-[#4D5B7C]">
                          {new Date(log.created_at).toLocaleString('id-ID')}
                        </span>
                      </div>
                      <div className="text-[#4D5B7C]">
                        Oleh: {log.actor_id} ({log.actor_type})
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
