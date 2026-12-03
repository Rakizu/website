'use client';

import React, { useState } from 'react';
import { ChevronDown, FastForward, MapPin } from 'lucide-react';
import {
  SPMB_DAPODIK_REFS,
  evaluateWaveRealtime,
  type SchoolSettings,
  type WaveSummary,
} from '@/lib/spmb/constants';
import {
  SPMB_GOLD_BTN_CLASS,
  SPMB_INPUT_CLASS,
  SPMB_SECONDARY_BTN_CLASS,
  SPMB_SELECT_CLASS,
  SpmbFieldShell,
} from '@/components/spmb/SpmbUi';
import type { SpmbWizardFormState } from '@/components/spmb/wizard/types';

// Approximate coordinates of SMP IT Thoriqul Jannah (Sinjai Utara) used only for optional distance estimate
const SCHOOL_DEFAULT_LAT = -5.1243;
const SCHOOL_DEFAULT_LNG = 120.2536;

function calculateHaversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(r * c * 10) / 10;
}

interface Props {
  form: SpmbWizardFormState;
  waves: WaveSummary[];
  settings: SchoolSettings;
  errors: Record<string, string>;
  onChangeSiswa: (patch: Partial<SpmbWizardFormState['siswa']>) => void;
  onChangeDistanceKm?: (km: string) => void;
  onSelectWave: (code: string) => void;
  onQuickJumpToPayment: () => void;
}

export function StepBasicAndExtended({
  form,
  waves,
  settings,
  errors,
  onChangeSiswa,
  onChangeDistanceKm,
  onSelectWave,
  onQuickJumpToPayment,
}: Props) {
  const s = form.siswa;
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [gpsBusy, setGpsBusy] = useState(false);

  const yearUsed = waves.reduce((sum, item) => sum + Math.max(0, Number(item.used_count || 0)), 0);
  const capTotal = settings.kuota_total_spmb || 0;

  const nisnLen = s.nisn.replace(/\D/g, '').length;
  const nikLen = s.nik.replace(/\D/g, '').length;
  const kkLen = s.noKk.replace(/\D/g, '').length;

  const handleCaptureGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('Peramban tidak mendukung GPS. Jarak rumah dapat diisi manual di Langkah 3.');
      return;
    }
    setGpsBusy(true);
    setGpsStatus(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        const km = String(
          calculateHaversineKm(
            pos.coords.latitude,
            pos.coords.longitude,
            SCHOOL_DEFAULT_LAT,
            SCHOOL_DEFAULT_LNG
          )
        );
        onChangeSiswa({ koordinatLat: lat, koordinatLng: lng });
        onChangeDistanceKm?.(km);
        setGpsStatus(`Titik rumah tercatat (${lat}, ${lng}). Perkiraan jarak ke sekolah: ${km} km.`);
        setGpsBusy(false);
      },
      () => {
        setGpsStatus('Izin lokasi tidak aktif atau ditolak. Anda tetap dapat melanjutkan tanpa koordinat.');
        setGpsBusy(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border-2 border-[#0B1E4D]/20 bg-[#FDFCFA] p-5 sm:p-7 shadow-[0_14px_40px_-24px_rgba(11,30,77,0.22)] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#0B1E4D]/10 pb-4">
          <div>
            <p className="text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
              Bagian Wajib (Cukup 2 Menit)
            </p>
            <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#0B1E4D] mt-0.5">
              5 Data Pokok Pendaftaran Anak
            </h2>
          </div>
          <button
            type="button"
            onClick={onQuickJumpToPayment}
            className={`${SPMB_GOLD_BTN_CLASS} text-xs sm:text-sm shrink-0`}
          >
            <FastForward className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Data Pokok Cukup, Lanjut ke Pembayaran</span>
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-sm font-semibold text-[#0B1E4D]">
            Pilih Gelombang Pendaftaran <span className="text-[#991B1B]">*</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {waves.map((w) => {
              const rt = evaluateWaveRealtime(w, capTotal, yearUsed);
              const selected = rt.canSelect && form.wave_code === w.code;
              const badgeCls = selected
                ? 'bg-white/20 text-[#e3c179]'
                : rt.effectiveStatus === 'BELUM_BUKA'
                  ? 'bg-[#FEF3C7] text-[#78350F]'
                  : rt.effectiveStatus === 'PENUH'
                    ? 'bg-[#FEF2F2] text-[#991B1B]'
                    : rt.effectiveStatus === 'TUTUP'
                      ? 'bg-[#E6EAF2] text-[#4D5B7C]'
                      : 'bg-[#ECFDF5] text-[#065F46]';

              return (
                <button
                  key={w.wave_id}
                  type="button"
                  disabled={!rt.canSelect}
                  aria-pressed={selected}
                  onClick={() => {
                    if (rt.canSelect) onSelectWave(w.code);
                  }}
                  className={`min-h-12 p-3.5 rounded-xl border text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2 ${
                    !rt.canSelect
                      ? 'border-[#7B89A6]/40 bg-[#E6EAF2]/45 text-[#4D5B7C] opacity-80 cursor-not-allowed'
                      : selected
                        ? 'border-[#0B1E4D] bg-[#0B1E4D] text-white cursor-pointer'
                        : 'border-[#7B89A6] bg-[#F8F7F4] text-[#141D33] hover:bg-[#E6EAF2] cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading font-bold text-sm">{w.name}</span>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${badgeCls}`}>
                      {rt.canSelect ? w.code : rt.statusLabel}
                    </span>
                  </div>
                  <div className={`text-xs mt-1 tabular-nums ${selected ? 'text-white/85' : 'text-[#4D5B7C]'}`}>
                    {w.start_date} s.d. {w.end_date}
                  </div>
                  {rt.effectiveStatus === 'BELUM_BUKA' ? (
                    <div className="text-xs font-medium text-[#78350F] mt-1.5">
                      Terbuka otomatis sesuai jadwal WITA
                    </div>
                  ) : rt.remainingQuota >= 0 ? (
                    <div
                      className={`text-xs font-semibold mt-1.5 ${
                        selected
                          ? 'text-[#e3c179]'
                          : rt.remainingQuota === 0
                            ? 'text-[#991B1B]'
                            : 'text-[#8c6419]'
                      }`}
                    >
                      {rt.remainingQuota === 0
                        ? 'Kuota Penuh'
                        : `Sisa Kuota: ${rt.remainingQuota} dari ${capTotal > 0 ? Math.min(capTotal, w.quota_max || capTotal) : w.quota_max}`}
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>
          {errors.wave_code ? (
            <p role="alert" className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] rounded-lg px-2.5 py-1.5">
              {errors.wave_code}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <SpmbFieldShell
              id="spmb-nama-lengkap"
              label="Nama Lengkap Anak (Sesuai Akta Kelahiran)"
              required
              error={errors.namaLengkap}
            >
              <input
                id="spmb-nama-lengkap"
                type="text"
                autoComplete="name"
                value={s.namaLengkap}
                onChange={(e) => onChangeSiswa({ namaLengkap: e.target.value })}
                placeholder="Contoh: Ahmad Fadhil Ramadhan"
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-semibold text-[#0B1E4D]">
              Jenis Kelamin <span className="text-[#991B1B]">*</span>
            </span>
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Jenis Kelamin Anak">
              {(['Laki-laki', 'Perempuan'] as const).map((jk) => {
                const active = s.jenisKelamin === jk;
                return (
                  <label
                    key={jk}
                    className={`min-h-12 px-3.5 rounded-xl border flex items-center gap-2.5 cursor-pointer text-sm font-semibold transition-colors focus-within:outline-2 focus-within:outline-[#1B45B4] ${
                      active
                        ? 'border-[#0B1E4D] bg-[#0B1E4D] text-white'
                        : 'border-[#7B89A6] bg-[#FDFCFA] text-[#141D33] hover:bg-[#E6EAF2]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="spmb-gender"
                      value={jk}
                      checked={active}
                      onChange={() => onChangeSiswa({ jenisKelamin: jk })}
                      className="w-4 h-4 accent-[#1B45B4]"
                    />
                    <span>{jk}</span>
                  </label>
                );
              })}
            </div>
            {errors.jenisKelamin ? (
              <p role="alert" className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] rounded-lg px-2.5 py-1.5">
                {errors.jenisKelamin}
              </p>
            ) : null}
          </div>

          <SpmbFieldShell
            id="spmb-no-wa"
            label="No. HP / WhatsApp Aktif Orang Tua/Wali"
            required
            hint="Digunakan panitia mengirim informasi verifikasi & membuka akses Cek Status."
            error={errors.noHpWa}
          >
            <input
              id="spmb-no-wa"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={s.noHpWa}
              onChange={(e) => onChangeSiswa({ noHpWa: e.target.value })}
              placeholder="0853xxxxxxxx"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell
            id="spmb-tempat-lahir"
            label="Tempat Lahir Anak"
            required
            error={errors.tempatLahir}
          >
            <input
              id="spmb-tempat-lahir"
              type="text"
              value={s.tempatLahir}
              onChange={(e) => onChangeSiswa({ tempatLahir: e.target.value })}
              placeholder="Contoh: Sinjai"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-tanggal-lahir" label="Tanggal Lahir Anak" required error={errors.tanggalLahir}>
            <input
              id="spmb-tanggal-lahir"
              type="date"
              value={s.tanggalLahir}
              onChange={(e) => onChangeSiswa({ tanggalLahir: e.target.value })}
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>
        </div>

        <div className="pt-3 border-t border-[#0B1E4D]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#4D5B7C] leading-relaxed">
            Jika Kartu Keluarga atau rapor SD belum ada di dekat Anda, Anda boleh melewati bagian pelengkap di bawah dan langsung memilih metode pembayaran.
          </p>
          <button
            type="button"
            onClick={onQuickJumpToPayment}
            className={`${SPMB_SECONDARY_BTN_CLASS} text-xs sm:text-sm shrink-0`}
          >
            <FastForward className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Langsung ke Pembayaran</span>
          </button>
        </div>
      </div>

      <details className="group rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-6">
        <summary className="min-h-12 flex items-center justify-between gap-3 cursor-pointer list-none font-heading font-bold text-base sm:text-lg text-[#0B1E4D] focus-visible:outline-2 focus-visible:outline-[#1B45B4] rounded-lg px-1">
          <span>Data Pelengkap Identitas &amp; Alamat (Boleh Menyusul)</span>
          <ChevronDown
            className="w-5 h-5 text-[#4D5B7C] transition-transform duration-200 group-open:rotate-180 shrink-0"
            aria-hidden="true"
          />
        </summary>

        <div className="pt-5 mt-4 border-t border-[#0B1E4D]/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <SpmbFieldShell id="spmb-panggilan" label="Nama Panggilan">
            <input
              id="spmb-panggilan"
              type="text"
              value={s.namaPanggilan}
              onChange={(e) => onChangeSiswa({ namaPanggilan: e.target.value })}
              placeholder="Nama panggilan anak"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell
            id="spmb-nisn"
            label="NISN (10 Digit)"
            hint={`Terisi ${nisnLen}/10 angka (opsional saat daftar awal)`}
            error={errors.nisn}
          >
            <div className="relative">
              <input
                id="spmb-nisn"
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={s.nisn}
                onChange={(e) => onChangeSiswa({ nisn: e.target.value.replace(/\D/g, '') })}
                placeholder="10 digit angka"
                className={`${SPMB_INPUT_CLASS} pr-16 tabular-nums`}
              />
              <span
                className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold px-2 py-0.5 rounded-full tabular-nums ${
                  nisnLen === 10
                    ? 'bg-[#ECFDF5] text-[#065F46]'
                    : 'bg-[#E6EAF2] text-[#4D5B7C]'
                }`}
              >
                {nisnLen}/10
              </span>
            </div>
          </SpmbFieldShell>

          <SpmbFieldShell
            id="spmb-nik"
            label="NIK Anak (16 Digit)"
            hint={`Terisi ${nikLen}/16 angka (boleh menyusul)`}
            error={errors.nik}
          >
            <div className="relative">
              <input
                id="spmb-nik"
                type="text"
                inputMode="numeric"
                maxLength={16}
                value={s.nik}
                onChange={(e) => onChangeSiswa({ nik: e.target.value.replace(/\D/g, '') })}
                placeholder="16 digit angka"
                className={`${SPMB_INPUT_CLASS} pr-16 tabular-nums`}
              />
              <span
                className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold px-2 py-0.5 rounded-full tabular-nums ${
                  nikLen === 16
                    ? 'bg-[#ECFDF5] text-[#065F46]'
                    : 'bg-[#E6EAF2] text-[#4D5B7C]'
                }`}
              >
                {nikLen}/16
              </span>
            </div>
          </SpmbFieldShell>

          <SpmbFieldShell
            id="spmb-kk"
            label="No. Kartu Keluarga (16 Digit)"
            hint={`Terisi ${kkLen}/16 angka (boleh menyusul)`}
            error={errors.noKk}
          >
            <div className="relative">
              <input
                id="spmb-kk"
                type="text"
                inputMode="numeric"
                maxLength={16}
                value={s.noKk}
                onChange={(e) => onChangeSiswa({ noKk: e.target.value.replace(/\D/g, '') })}
                placeholder="16 digit angka"
                className={`${SPMB_INPUT_CLASS} pr-16 tabular-nums`}
              />
              <span
                className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold px-2 py-0.5 rounded-full tabular-nums ${
                  kkLen === 16
                    ? 'bg-[#ECFDF5] text-[#065F46]'
                    : 'bg-[#E6EAF2] text-[#4D5B7C]'
                }`}
              >
                {kkLen}/16
              </span>
            </div>
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-akta" label="No. Registrasi Akta Lahir">
            <input
              id="spmb-akta"
              type="text"
              value={s.noAktaLahir}
              onChange={(e) => onChangeSiswa({ noAktaLahir: e.target.value })}
              placeholder="Nomor akta kelahiran"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-agama" label="Agama">
            <select
              id="spmb-agama"
              value={s.agama}
              onChange={(e) => onChangeSiswa({ agama: e.target.value })}
              className={SPMB_SELECT_CLASS}
            >
              {SPMB_DAPODIK_REFS.agama.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-anak-ke" label="Anak ke-">
            <input
              id="spmb-anak-ke"
              type="text"
              inputMode="numeric"
              value={s.anakKe}
              onChange={(e) => onChangeSiswa({ anakKe: e.target.value.replace(/\D/g, '') })}
              placeholder="Contoh: 1"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-saudara" label="Jumlah Saudara Kandung">
            <input
              id="spmb-saudara"
              type="text"
              inputMode="numeric"
              value={s.jumlahSaudara}
              onChange={(e) => onChangeSiswa({ jumlahSaudara: e.target.value.replace(/\D/g, '') })}
              placeholder="Contoh: 2"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-status-kel" label="Status dalam Keluarga">
            <select
              id="spmb-status-kel"
              value={s.statusKeluarga}
              onChange={(e) => onChangeSiswa({ statusKeluarga: e.target.value })}
              className={SPMB_SELECT_CLASS}
            >
              {SPMB_DAPODIK_REFS.statusKeluarga.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </SpmbFieldShell>

          <div className="sm:col-span-2 lg:col-span-3">
            <SpmbFieldShell id="spmb-alamat-jalan" label="Alamat Jalan / Dusun">
              <input
                id="spmb-alamat-jalan"
                type="text"
                value={s.alamatJalan}
                onChange={(e) => onChangeSiswa({ alamatJalan: e.target.value })}
                placeholder="Nama jalan, perumahan, atau dusun"
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
          </div>

          <SpmbFieldShell id="spmb-rt" label="RT">
            <input
              id="spmb-rt"
              type="text"
              inputMode="numeric"
              value={s.rt}
              onChange={(e) => onChangeSiswa({ rt: e.target.value })}
              placeholder="001"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-rw" label="RW">
            <input
              id="spmb-rw"
              type="text"
              inputMode="numeric"
              value={s.rw}
              onChange={(e) => onChangeSiswa({ rw: e.target.value })}
              placeholder="002"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-desa" label="Desa / Kelurahan">
            <input
              id="spmb-desa"
              type="text"
              value={s.desaKelurahan}
              onChange={(e) => onChangeSiswa({ desaKelurahan: e.target.value })}
              placeholder="Nama kelurahan/desa"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-kec" label="Kecamatan">
            <input
              id="spmb-kec"
              type="text"
              value={s.kecamatan}
              onChange={(e) => onChangeSiswa({ kecamatan: e.target.value })}
              placeholder="Contoh: Sinjai Utara"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-kab" label="Kabupaten / Kota">
            <input
              id="spmb-kab"
              type="text"
              value={s.kabupaten}
              onChange={(e) => onChangeSiswa({ kabupaten: e.target.value })}
              placeholder="Contoh: Kab. Sinjai"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-prov" label="Provinsi">
            <input
              id="spmb-prov"
              type="text"
              value={s.provinsi}
              onChange={(e) => onChangeSiswa({ provinsi: e.target.value })}
              placeholder="Contoh: Sulawesi Selatan"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-kodepos" label="Kode Pos">
            <input
              id="spmb-kodepos"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={s.kodePos}
              onChange={(e) => onChangeSiswa({ kodePos: e.target.value.replace(/\D/g, '') })}
              placeholder="92615"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-tinggal" label="Tempat Tinggal Bersama">
            <select
              id="spmb-tinggal"
              value={s.tinggalBersama}
              onChange={(e) => onChangeSiswa({ tinggalBersama: e.target.value })}
              className={SPMB_SELECT_CLASS}
            >
              {SPMB_DAPODIK_REFS.tinggalBersama.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-transport" label="Moda Transportasi ke Sekolah">
            <select
              id="spmb-transport"
              value={s.modaTransportasi}
              onChange={(e) => onChangeSiswa({ modaTransportasi: e.target.value })}
              className={SPMB_SELECT_CLASS}
            >
              <option value="">Pilih moda transportasi</option>
              {SPMB_DAPODIK_REFS.modaTransportasi.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-email" label="Email Aktif (Opsional)" error={errors.email}>
            <input
              id="spmb-email"
              type="email"
              autoComplete="email"
              value={s.email}
              onChange={(e) => onChangeSiswa({ email: e.target.value })}
              placeholder="nama@email.com"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell id="spmb-bansos" label="Program Bantuan Sosial">
            <select
              id="spmb-bansos"
              value={s.bantuanSosial}
              onChange={(e) => onChangeSiswa({ bantuanSosial: e.target.value })}
              className={SPMB_SELECT_CLASS}
            >
              {SPMB_DAPODIK_REFS.bantuanSosial.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </SpmbFieldShell>

          <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-[#0B1E4D]">
                Hitung Perkiraan Jarak Rumah ke Sekolah (Opsional)
              </div>
              <p className="text-xs text-[#4D5B7C]">
                {gpsStatus ||
                  (s.koordinatLat && s.koordinatLng
                    ? `Koordinat tersimpan: ${s.koordinatLat}, ${s.koordinatLng}`
                    : 'Tekan tombol di samping jika sedang berada di rumah untuk mengisi jarak Dapodik otomatis.')}
              </p>
            </div>
            <button
              type="button"
              disabled={gpsBusy}
              onClick={handleCaptureGps}
              className={`${SPMB_SECONDARY_BTN_CLASS} text-xs sm:text-sm shrink-0`}
            >
              <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{gpsBusy ? 'Membaca GPS...' : 'Hitung Jarak dari HP'}</span>
            </button>
          </div>
        </div>
      </details>
    </div>
  );
}
