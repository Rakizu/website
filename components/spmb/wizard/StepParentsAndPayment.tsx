'use client';

import React, { useState } from 'react';
import { Banknote, Building2, Check, CheckCircle2, Copy, Upload } from 'lucide-react';
import {
  SPMB_DAPODIK_REFS,
  type SchoolSettings,
} from '@/lib/spmb/constants';
import {
  SPMB_INPUT_CLASS,
  SPMB_SECONDARY_BTN_CLASS,
  SPMB_SELECT_CLASS,
  SPMB_TEXTAREA_CLASS,
  SpmbFieldShell,
  SpmbFileThumbnail,
} from '@/components/spmb/SpmbUi';
import type { SpmbWizardFormState } from '@/components/spmb/wizard/types';

function ParentSubForm({
  prefix,
  title,
  data,
  nikError,
  onChange,
}: {
  prefix: 'ayah' | 'ibu';
  title: string;
  data: SpmbWizardFormState['ayah'];
  nikError?: string;
  onChange: (patch: Partial<SpmbWizardFormState['ayah']>) => void;
}) {
  return (
    <div className="rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-4 sm:p-5 space-y-4">
      <h3 className="font-heading font-bold text-base text-[#0B1E4D]">{title}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <SpmbFieldShell id={`spmb-${prefix}-nama`} label="Nama Lengkap">
          <input
            id={`spmb-${prefix}-nama`}
            type="text"
            value={data.nama}
            onChange={(e) => onChange({ nama: e.target.value })}
            placeholder={`Nama lengkap ${prefix}`}
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <SpmbFieldShell id={`spmb-${prefix}-nik`} label="NIK (16 Digit)" error={nikError}>
          <input
            id={`spmb-${prefix}-nik`}
            type="text"
            inputMode="numeric"
            maxLength={16}
            value={data.nik}
            onChange={(e) => onChange({ nik: e.target.value.replace(/\D/g, '') })}
            placeholder="16 digit angka"
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <SpmbFieldShell id={`spmb-${prefix}-hp`} label="No. HP / WhatsApp">
          <input
            id={`spmb-${prefix}-hp`}
            type="tel"
            inputMode="tel"
            value={data.noHp}
            onChange={(e) => onChange({ noHp: e.target.value })}
            placeholder="08..."
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <SpmbFieldShell id={`spmb-${prefix}-tp`} label="Tempat Lahir">
          <input
            id={`spmb-${prefix}-tp`}
            type="text"
            value={data.tempatLahir}
            onChange={(e) => onChange({ tempatLahir: e.target.value })}
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <SpmbFieldShell id={`spmb-${prefix}-tgl`} label="Tanggal Lahir">
          <input
            id={`spmb-${prefix}-tgl`}
            type="date"
            value={data.tanggalLahir}
            onChange={(e) => onChange({ tanggalLahir: e.target.value })}
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <SpmbFieldShell id={`spmb-${prefix}-pend`} label="Pendidikan Terakhir">
          <select
            id={`spmb-${prefix}-pend`}
            value={data.pendidikan}
            onChange={(e) => onChange({ pendidikan: e.target.value })}
            className={SPMB_SELECT_CLASS}
          >
            <option value="">Pilih pendidikan</option>
            {SPMB_DAPODIK_REFS.pendidikan.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </SpmbFieldShell>

        <SpmbFieldShell id={`spmb-${prefix}-kerja`} label="Pekerjaan Utama">
          <select
            id={`spmb-${prefix}-kerja`}
            value={data.pekerjaan}
            onChange={(e) => onChange({ pekerjaan: e.target.value })}
            className={SPMB_SELECT_CLASS}
          >
            <option value="">Pilih pekerjaan</option>
            {SPMB_DAPODIK_REFS.pekerjaan.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </SpmbFieldShell>

        <SpmbFieldShell id={`spmb-${prefix}-hasil`} label="Penghasilan per Bulan">
          <select
            id={`spmb-${prefix}-hasil`}
            value={data.penghasilan}
            onChange={(e) => onChange({ penghasilan: e.target.value })}
            className={SPMB_SELECT_CLASS}
          >
            <option value="">Pilih rentang penghasilan</option>
            {SPMB_DAPODIK_REFS.penghasilan.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </SpmbFieldShell>

        <SpmbFieldShell id={`spmb-${prefix}-status`} label="Status Saat Ini">
          <select
            id={`spmb-${prefix}-status`}
            value={data.status}
            onChange={(e) => onChange({ status: e.target.value })}
            className={SPMB_SELECT_CLASS}
          >
            {SPMB_DAPODIK_REFS.statusHidup.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </SpmbFieldShell>
      </div>
    </div>
  );
}

export function StepParents({
  form,
  errors,
  onChangeAyah,
  onChangeIbu,
  onChangeWali,
}: {
  form: SpmbWizardFormState;
  errors: Record<string, string>;
  onChangeAyah: (patch: Partial<SpmbWizardFormState['ayah']>) => void;
  onChangeIbu: (patch: Partial<SpmbWizardFormState['ibu']>) => void;
  onChangeWali: (patch: Partial<SpmbWizardFormState['wali']>) => void;
}) {
  return (
    <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-7 space-y-6">
      <div>
        <p className="text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
          Langkah 4 (Boleh Menyusul)
        </p>
        <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#0B1E4D] mt-0.5">
          Data Orang Tua / Wali Murid
        </h2>
        <p className="text-sm text-[#4D5B7C] mt-1">
          Lengkapi sebisanya saat mendaftar. Kekurangan NIK atau data orang tua dapat dilengkapi kemudian di Cek Status.
        </p>
      </div>

      <ParentSubForm
        prefix="ayah"
        title="I. Data Ayah Kandung"
        data={form.ayah}
        nikError={errors.ayahNik}
        onChange={onChangeAyah}
      />

      <ParentSubForm
        prefix="ibu"
        title="II. Data Ibu Kandung"
        data={form.ibu}
        nikError={errors.ibuNik}
        onChange={onChangeIbu}
      />

      <div className="rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-4 sm:p-5 space-y-4">
        <h3 className="font-heading font-bold text-base text-[#0B1E4D]">
          III. Data Wali (Isi Hanya Apabila Tinggal Bersama Wali)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SpmbFieldShell id="spmb-wali-nama" label="Nama Lengkap Wali">
            <input
              id="spmb-wali-nama"
              type="text"
              value={form.wali.nama}
              onChange={(e) => onChangeWali({ nama: e.target.value })}
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>
          <SpmbFieldShell id="spmb-wali-hub" label="Hubungan Keluarga">
            <input
              id="spmb-wali-hub"
              type="text"
              value={form.wali.hubungan}
              onChange={(e) => onChangeWali({ hubungan: e.target.value })}
              placeholder="Contoh: Paman / Nenek"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>
          <SpmbFieldShell id="spmb-wali-kerja" label="Pekerjaan Wali">
            <input
              id="spmb-wali-kerja"
              type="text"
              value={form.wali.pekerjaan}
              onChange={(e) => onChangeWali({ pekerjaan: e.target.value })}
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>
          <SpmbFieldShell id="spmb-wali-hp" label="No. HP / WhatsApp Wali">
            <input
              id="spmb-wali-hp"
              type="tel"
              inputMode="tel"
              value={form.wali.noHp}
              onChange={(e) => onChangeWali({ noHp: e.target.value })}
              placeholder="08..."
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>
        </div>
      </div>
    </div>
  );
}

export function StepPayment({
  form,
  settings,
  paymentProofFile,
  errors,
  onChangePayment,
  onSelectProofFile,
}: {
  form: SpmbWizardFormState;
  settings: SchoolSettings;
  paymentProofFile: File | null;
  errors: Record<string, string>;
  onChangePayment: (patch: Partial<SpmbWizardFormState['pembayaran']>) => void;
  onSelectProofFile: (file: File | null) => void;
}) {
  const p = form.pembayaran;
  const [copiedRek, setCopiedRek] = useState(false);
  const allowCash = settings.izinkan_bayar_tunai_sekolah !== false;
  const opsiList =
    settings.opsi_tunai_sekolah && settings.opsi_tunai_sekolah.length > 0
      ? settings.opsi_tunai_sekolah
      : SPMB_DAPODIK_REFS.bankPopuler;

  const handleCopyRekening = async () => {
    if (!settings.bank_rekening || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(settings.bank_rekening);
      setCopiedRek(true);
      window.setTimeout(() => setCopiedRek(false), 2500);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  const nominalFormatted =
    settings.nominal_pendaftaran && settings.nominal_pendaftaran > 0
      ? `Rp ${settings.nominal_pendaftaran.toLocaleString('id-ID')}`
      : 'Konfirmasi Panitia Pelayanan / sesuai gelombang';

  return (
    <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-7 space-y-6">
      <div>
        <p className="text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
          Langkah 5 (Wajib Pilih Salah Satu)
        </p>
        <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#0B1E4D] mt-0.5">
          Metode Pembayaran Pendaftaran
        </h2>
        <p className="text-sm text-[#4D5B7C] mt-1">
          Pilih Transfer Bank atau Bayar Tunai di Sekolah sesuai kesiapan orang tua.
        </p>
      </div>

      <div className={`grid grid-cols-1 ${allowCash ? 'md:grid-cols-2' : ''} gap-4`}>
        <button
          type="button"
          onClick={() => onChangePayment({ metode: 'TRANSFER_BANK' })}
          aria-pressed={p.metode === 'TRANSFER_BANK'}
          className={`min-h-12 p-5 rounded-xl border-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
            p.metode === 'TRANSFER_BANK'
              ? 'border-[#0B1E4D] bg-[#0B1E4D] text-white'
              : 'border-[#7B89A6] bg-[#F8F7F4] text-[#141D33] hover:bg-[#E6EAF2]'
          }`}
        >
          <div className="flex items-center gap-3">
            <Building2 className="w-6 h-6 shrink-0" aria-hidden="true" />
            <div>
              <div className="font-heading font-bold text-base">Transfer Bank</div>
              <div className={`text-xs mt-0.5 ${p.metode === 'TRANSFER_BANK' ? 'text-white/85' : 'text-[#4D5B7C]'}`}>
                Transfer ke rekening resmi sekolah &amp; unggah foto struk sekarang atau nanti.
              </div>
            </div>
          </div>
        </button>

        {allowCash ? (
          <button
            type="button"
            onClick={() => onChangePayment({ metode: 'BAYAR_TUNAI_SEKOLAH' })}
            aria-pressed={p.metode === 'BAYAR_TUNAI_SEKOLAH'}
            className={`min-h-12 p-5 rounded-xl border-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
              p.metode === 'BAYAR_TUNAI_SEKOLAH'
                ? 'border-[#0B1E4D] bg-[#0B1E4D] text-white'
                : 'border-[#7B89A6] bg-[#F8F7F4] text-[#141D33] hover:bg-[#E6EAF2]'
            }`}
          >
            <div className="flex items-center gap-3">
              <Banknote className="w-6 h-6 shrink-0" aria-hidden="true" />
              <div>
                <div className="font-heading font-bold text-base">Bayar Tunai di Sekolah</div>
                <div className={`text-xs mt-0.5 ${p.metode === 'BAYAR_TUNAI_SEKOLAH' ? 'text-white/85' : 'text-[#4D5B7C]'}`}>
                  Bayar langsung di kantor TU / Bendahara sekolah saat penyerahan berkas.
                </div>
              </div>
            </div>
          </button>
        ) : null}
      </div>

      {p.metode === 'TRANSFER_BANK' ? (
        <div className="space-y-5 rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-4 sm:p-5">
          <div className="rounded-xl bg-[#FDFCFA] border border-[#0B1E4D]/15 p-4 space-y-1.5">
            <div className="text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
              Rekening Resmi Sekolah
            </div>
            {settings.bank_rekening ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 text-sm text-[#141D33]">
                  <div>
                    Bank: <strong className="text-[#0B1E4D]">{settings.bank_nama || '-'}</strong>
                  </div>
                  <div>
                    No. Rekening:{' '}
                    <strong className="text-[#0B1E4D] text-base tabular-nums">{settings.bank_rekening}</strong>
                  </div>
                  <div>
                    Atas Nama: <strong>{settings.bank_atas_nama}</strong>
                  </div>
                  <div>
                    Nominal: <strong>{nominalFormatted}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyRekening()}
                  className={`${SPMB_SECONDARY_BTN_CLASS} text-xs sm:text-sm shrink-0`}
                >
                  {copiedRek ? (
                    <>
                      <Check className="w-4 h-4 text-[#065F46] shrink-0" aria-hidden="true" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Salin Rekening</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <p className="text-sm text-[#78350F] bg-[#FEF3C7] border border-[#78350F]/20 rounded-lg p-3">
                Nomor rekening belum diatur oleh Bendahara pada panel pengaturan. Hubungi Panitia
                Pelayanan melalui WhatsApp sebelum transfer, atau pilih Bayar Tunai di Sekolah.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <SpmbFieldShell id="spmb-bank-pengirim" label="Bank Pengirim">
              <select
                id="spmb-bank-pengirim"
                value={p.bankPengirim}
                onChange={(e) => onChangePayment({ bankPengirim: e.target.value })}
                className={SPMB_SELECT_CLASS}
              >
                <option value="">Pilih bank / e-wallet</option>
                {SPMB_DAPODIK_REFS.bankPopuler.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </SpmbFieldShell>

            <SpmbFieldShell id="spmb-nama-pengirim" label="Nama Pemilik Rekening Pengirim">
              <input
                id="spmb-nama-pengirim"
                type="text"
                value={p.namaPengirim}
                onChange={(e) => onChangePayment({ namaPengirim: e.target.value })}
                placeholder="Nama sesuai buku tabungan"
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>

            <SpmbFieldShell id="spmb-tgl-bayar" label="Tanggal Transfer">
              <input
                id="spmb-tgl-bayar"
                type="date"
                value={p.tanggalBayar}
                onChange={(e) => onChangePayment({ tanggalBayar: e.target.value })}
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
          </div>

          <div className="space-y-2">
            <label htmlFor="spmb-proof-upload" className="block text-sm font-semibold text-[#0B1E4D]">
              Unggah Foto / Screenshot Bukti Transfer (Boleh Menyusul di Cek Status)
            </label>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <label
                htmlFor="spmb-proof-upload"
                className="min-h-12 px-4 py-2.5 rounded-xl border border-[#7B89A6] bg-[#FDFCFA] hover:bg-[#E6EAF2] text-sm font-semibold text-[#0B1E4D] inline-flex items-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{paymentProofFile ? 'Ganti File Bukti Transfer' : 'Pilih Gambar / PDF Bukti Transfer'}</span>
                <input
                  id="spmb-proof-upload"
                  type="file"
                  accept="image/*,application/pdf"
                  className="sr-only"
                  onChange={(e) => onSelectProofFile(e.target.files?.[0] || null)}
                />
              </label>

              {paymentProofFile ? (
                <div className="flex items-center gap-3 text-xs font-medium text-[#065F46] bg-[#ECFDF5] border border-[#065F46]/25 rounded-lg px-3 py-2">
                  <SpmbFileThumbnail
                    key={`${paymentProofFile.name}-${paymentProofFile.size}-${paymentProofFile.lastModified}`}
                    file={paymentProofFile}
                    alt="Pratinjau bukti transfer"
                    sizeClass="w-12 h-12"
                  />
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate max-w-[200px]">{paymentProofFile.name}</span>
                  <button
                    type="button"
                    onClick={() => onSelectProofFile(null)}
                    className="underline text-[#991B1B] font-semibold ml-1 cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              ) : null}
            </div>
            <p className="text-xs text-[#4D5B7C]">
              Gambar otomatis dikompresi oleh sistem dan diverifikasi sidik jari SHA-256 untuk mencegah pemakaian ganda.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4 rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-4 sm:p-5">
          <div className="space-y-2">
            <div className="text-sm font-semibold text-[#0B1E4D]">
              Pilih Rencana Bayar Tunai di Sekolah <span className="text-[#991B1B]">*</span>
            </div>
            <div className="space-y-2">
              {opsiList.map((opt) => {
                const selected = p.opsiTunai === opt;
                return (
                  <label
                    key={opt}
                    className={`min-h-12 p-3.5 rounded-xl border flex items-start gap-3 cursor-pointer text-sm transition-colors ${
                      selected
                        ? 'border-[#0B1E4D] bg-[#FDFCFA] text-[#0B1E4D] font-semibold'
                        : 'border-[#7B89A6]/70 bg-[#FDFCFA] text-[#141D33] hover:bg-[#E6EAF2]/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="spmb-opsi-tunai"
                      value={opt}
                      checked={selected}
                      onChange={() => onChangePayment({ opsiTunai: opt })}
                      className="mt-1 w-4 h-4 accent-[#1B45B4] shrink-0"
                    />
                    <span>{opt}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <SpmbFieldShell
            id="spmb-cash-note"
            label="Catatan Tambahan Rencana Pembayaran (Opsional / Spesifik)"
            error={errors.keteranganTunai}
          >
            <textarea
              id="spmb-cash-note"
              value={p.keteranganTunaiCustom}
              onChange={(e) => onChangePayment({ keteranganTunaiCustom: e.target.value })}
              placeholder="Contoh: Insya Allah dibayar hari Senin pagi bersama penyerahan berkas."
              className={SPMB_TEXTAREA_CLASS}
            />
          </SpmbFieldShell>
        </div>
      )}
    </div>
  );
}
