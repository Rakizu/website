'use client';

import React, { useMemo, useState } from 'react';
import { Banknote, Building2, Download, Eye, Printer, Search } from 'lucide-react';
import {
  getPaymentStatusMeta,
  getRegistrationStatusMeta,
  type AcademicYearRow,
  type WaveSummary,
} from '@/lib/spmb/constants';
import { generateBlankSpmbF4Pdf } from '@/lib/spmb/pdf-f4';
import { openBlankSpmbF4PrintWindow } from '@/lib/spmb/print-f4-html';
import type { SpmbRole } from '@/lib/spmb/auth';
import {
  SPMB_INPUT_CLASS,
  SPMB_PRIMARY_BTN_CLASS,
  SPMB_SECONDARY_BTN_CLASS,
  SPMB_SELECT_CLASS,
  SpmbFieldShell,
  SpmbStatusBadge,
  triggerBlobDownload,
} from '@/components/spmb/SpmbUi';
import type { PanitiaListItem } from '@/components/spmb/panitia/types';

export function RegistrantsTab({
  selectedYear,
  items,
  waves,
  searchTerm,
  waveFilter,
  regFilter,
  payFilter,
  onChangeSearch,
  onChangeWave,
  onChangeRegFilter,
  onChangePayFilter,
  onOpenDetail,
}: {
  selectedYear: AcademicYearRow | null;
  items: PanitiaListItem[];
  waves: WaveSummary[];
  searchTerm: string;
  waveFilter: string;
  regFilter: string;
  payFilter: string;
  onChangeSearch: (v: string) => void;
  onChangeWave: (v: string) => void;
  onChangeRegFilter: (v: string) => void;
  onChangePayFilter: (v: string) => void;
  onOpenDetail: (registrantId: string) => void;
}) {
  const [blankBusy, setBlankBusy] = useState(false);

  const handleDownloadBlankF4 = async () => {
    setBlankBusy(true);
    try {
      const { blob, fileName } = await generateBlankSpmbF4Pdf(selectedYear || undefined);
      triggerBlobDownload(blob, fileName);
    } finally {
      setBlankBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#7B89A6]/50 bg-[#FDFCFA] px-4 py-3">
        <div className="text-xs sm:text-sm text-[#4D5B7C]">
          Butuh formulir cetak fisik untuk pelayanan tatap muka di sekolah? Unduh atau cetak blangko kosong F4 4-lembar.
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            disabled={blankBusy}
            onClick={() => void handleDownloadBlankF4()}
            className={`${SPMB_SECONDARY_BTN_CLASS} text-xs min-h-11 px-3.5 py-2`}
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{blankBusy ? 'Menyusun...' : 'Unduh Blangko F4 (PDF)'}</span>
          </button>
          <button
            type="button"
            onClick={() => void openBlankSpmbF4PrintWindow(selectedYear || undefined)}
            className={`${SPMB_SECONDARY_BTN_CLASS} text-xs min-h-11 px-3.5 py-2`}
          >
            <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Cetak Blangko F4</span>
          </button>
        </div>
      </div>
      <div className="rounded-2xl border border-[#7B89A6]/50 bg-[#FDFCFA] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <SpmbFieldShell id="panitia-search" label="Cari Nama / No. Daftar / NIK / WA">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#4D5B7C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="panitia-search"
              type="search"
              value={searchTerm}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder="Ketik kata kunci..."
              className={`${SPMB_INPUT_CLASS} pl-10`}
            />
          </div>
        </SpmbFieldShell>

        <SpmbFieldShell id="panitia-filter-wave" label="Filter Gelombang">
          <select
            id="panitia-filter-wave"
            value={waveFilter}
            onChange={(e) => onChangeWave(e.target.value)}
            className={SPMB_SELECT_CLASS}
          >
            <option value="ALL">Semua Gelombang</option>
            {waves.map((w) => (
              <option key={w.wave_id} value={w.wave_id}>
                {w.name} ({w.code})
              </option>
            ))}
          </select>
        </SpmbFieldShell>

        <SpmbFieldShell id="panitia-filter-reg" label="Filter Status Pendaftaran">
          <select
            id="panitia-filter-reg"
            value={regFilter}
            onChange={(e) => onChangeRegFilter(e.target.value)}
            className={SPMB_SELECT_CLASS}
          >
            <option value="ALL">Semua Status</option>
            <option value="MENUNGGU_VERIFIKASI">Menunggu Verifikasi</option>
            <option value="PERLU_REVISI">Perlu Revisi</option>
            <option value="TERVERIFIKASI">Terverifikasi</option>
            <option value="DITERIMA">Diterima</option>
            <option value="DITOLAK">Ditolak</option>
            <option value="MENGUNDURKAN_DIRI">Mengundurkan Diri</option>
          </select>
        </SpmbFieldShell>

        <SpmbFieldShell id="panitia-filter-pay" label="Filter Status Pembayaran">
          <select
            id="panitia-filter-pay"
            value={payFilter}
            onChange={(e) => onChangePayFilter(e.target.value)}
            className={SPMB_SELECT_CLASS}
          >
            <option value="ALL">Semua Pembayaran</option>
            <option value="MENUNGGU_PEMBAYARAN">Menunggu Pembayaran</option>
            <option value="MENUNGGU_VERIFIKASI_BAYAR">Menunggu Cek Bendahara</option>
            <option value="BAYAR_TUNAI_BELUM_LUNAS">Bayar Tunai Belum Lunas</option>
            <option value="LUNAS">Lunas</option>
            <option value="DITOLAK">Ditolak</option>
          </select>
        </SpmbFieldShell>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#7B89A6]/50 bg-[#FDFCFA] p-8 text-center space-y-1.5">
          <div className="font-heading font-bold text-base text-[#0B1E4D]">
            Tidak Ada Pendaftar Sesuai Filter
          </div>
          <p className="text-sm text-[#4D5B7C]">
            Belum ada data pendaftar pada tahun ajaran atau filter yang dipilih.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile stacked cards preventing horizontal scroll */}
          <div className="space-y-3 lg:hidden">
            {items.map((item) => {
              const regMeta = getRegistrationStatusMeta(item.registration_status);
              const payMeta = getPaymentStatusMeta(item.payment_status);
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-heading font-bold text-sm text-[#0B1E4D] tabular-nums">
                        {item.registration_no}
                      </div>
                      <div className="font-bold text-base text-[#141D33]">{item.full_name}</div>
                      <div className="text-xs text-[#4D5B7C]">
                        {item.wave_name} · WA: {item.parent_wa_phone}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <SpmbStatusBadge label={regMeta.label} tone={regMeta.tone} />
                    <SpmbStatusBadge label={payMeta.label} tone={payMeta.tone} />
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenDetail(item.id)}
                    className={`${SPMB_PRIMARY_BTN_CLASS} w-full text-sm`}
                  >
                    <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Periksa Berkas &amp; Verifikasi</span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Desktop operational table */}
          <div className="hidden lg:block rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0B1E4D] text-white text-xs font-heading uppercase tracking-wider">
                  <th className="py-3.5 px-4">No. Daftar &amp; Tgl</th>
                  <th className="py-3.5 px-4">Nama &amp; Sekolah Asal</th>
                  <th className="py-3.5 px-4">Kontak WA</th>
                  <th className="py-3.5 px-4">Status Daftar</th>
                  <th className="py-3.5 px-4">Status Bayar</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0B1E4D]/10 text-sm">
                {items.map((item) => {
                  const regMeta = getRegistrationStatusMeta(item.registration_status);
                  const payMeta = getPaymentStatusMeta(item.payment_status);
                  return (
                    <tr key={item.id} className="hover:bg-[#F8F7F4] transition-colors">
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-heading font-bold text-[#0B1E4D] tabular-nums">
                          {item.registration_no}
                        </div>
                        <div className="text-xs text-[#4D5B7C]">
                          {item.registered_at.slice(0, 10)} · {item.wave_code}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-bold text-[#141D33]">{item.full_name}</div>
                        <div className="text-xs text-[#4D5B7C]">
                          {item.prev_school_name || 'Sekolah asal menyusul'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top tabular-nums text-[#141D33]">
                        {item.parent_wa_phone}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <SpmbStatusBadge label={regMeta.label} tone={regMeta.tone} />
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <SpmbStatusBadge label={payMeta.label} tone={payMeta.tone} />
                      </td>
                      <td className="py-3.5 px-4 align-top text-right">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(item.id)}
                          className={`${SPMB_SECONDARY_BTN_CLASS} min-h-11 px-3.5 py-1.5 text-xs`}
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Detail &amp; Cek</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export function TreasurerTab({
  items,
  actorRole,
  onOpenDetail,
  onQuickVerifyPaid,
}: {
  items: PanitiaListItem[];
  actorRole: SpmbRole;
  onOpenDetail: (registrantId: string) => void;
  onQuickVerifyPaid: (item: PanitiaListItem) => Promise<void>;
}) {
  const [queueTab, setQueueTab] = useState<'TRANSFER' | 'CASH'>('TRANSFER');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const canApprove = actorRole === 'ADMIN' || actorRole === 'BENDAHARA';

  const transferQueue = useMemo(
    () => items.filter((i) => i.payment_method === 'TRANSFER_BANK'),
    [items]
  );
  const cashQueue = useMemo(
    () => items.filter((i) => i.payment_method === 'BAYAR_TUNAI_SEKOLAH'),
    [items]
  );

  const activeList = queueTab === 'TRANSFER' ? transferQueue : cashQueue;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setQueueTab('TRANSFER')}
          aria-pressed={queueTab === 'TRANSFER'}
          className={queueTab === 'TRANSFER' ? SPMB_PRIMARY_BTN_CLASS : SPMB_SECONDARY_BTN_CLASS}
        >
          <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Transfer Bank ({transferQueue.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setQueueTab('CASH')}
          aria-pressed={queueTab === 'CASH'}
          className={queueTab === 'CASH' ? SPMB_PRIMARY_BTN_CLASS : SPMB_SECONDARY_BTN_CLASS}
        >
          <Banknote className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Bayar Tunai di Sekolah ({cashQueue.length})</span>
        </button>
      </div>

      {activeList.length === 0 ? (
        <div className="rounded-2xl border border-[#7B89A6]/50 bg-[#FDFCFA] p-8 text-center text-sm text-[#4D5B7C]">
          Tidak ada antrean pembayaran pada kategori ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeList.map((item) => {
            const payMeta = getPaymentStatusMeta(item.payment_verification_status);
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-heading font-bold text-sm text-[#0B1E4D] tabular-nums">
                        {item.registration_no}
                      </div>
                      <div className="font-bold text-base text-[#141D33]">{item.full_name}</div>
                    </div>
                    <SpmbStatusBadge label={payMeta.label} tone={payMeta.tone} />
                  </div>

                  {queueTab === 'TRANSFER' ? (
                    <div className="text-xs text-[#4D5B7C] space-y-1 bg-[#F8F7F4] rounded-xl p-3">
                      <div>
                        Bank Pengirim: <strong>{item.sender_bank || '-'}</strong> a.n.{' '}
                        <strong>{item.sender_name || '-'}</strong>
                      </div>
                      <div>
                        Nominal Tercatat:{' '}
                        <strong>Rp {item.payment_amount_rp.toLocaleString('id-ID')}</strong>
                      </div>
                      <div>
                        Bukti Struk: {item.has_payment_proof ? 'Tersedia (Klik Cek Struk)' : 'Belum diunggah'}
                      </div>
                      {item.payment_sha256 ? (
                        <div className="truncate">SHA-256: {item.payment_sha256}</div>
                      ) : null}
                    </div>
                  ) : (
                    <div className="text-xs text-[#78350F] bg-[#FEF3C7] rounded-xl p-3 space-y-1">
                      <div className="font-bold">Rencana Bayar Tunai di TU:</div>
                      <div>{item.cash_payment_note || '-'}</div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(item.id)}
                    className={`${SPMB_SECONDARY_BTN_CLASS} text-xs flex-1`}
                  >
                    Cek Struk &amp; Detail
                  </button>
                  {canApprove && item.payment_verification_status !== 'TERVERIFIKASI_LUNAS' ? (
                    <button
                      type="button"
                      disabled={processingId === item.id}
                      onClick={async () => {
                        setProcessingId(item.id);
                        try {
                          await onQuickVerifyPaid(item);
                        } finally {
                          setProcessingId(null);
                        }
                      }}
                      className="min-h-12 px-4 rounded-xl bg-[#065F46] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-55"
                    >
                      {processingId === item.id ? 'Menyimpan...' : 'Sahkan Lunas'}
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
