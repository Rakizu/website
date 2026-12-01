'use client';

import React, { useEffect, useState } from 'react';
import { Search, School } from 'lucide-react';
import { SPMB_DAPODIK_REFS, type SpmbRefSchool } from '@/lib/spmb/constants';
import {
  SPMB_INPUT_CLASS,
  SPMB_SELECT_CLASS,
  SPMB_TEXTAREA_CLASS,
  SpmbFieldShell,
} from '@/components/spmb/SpmbUi';
import type { SpmbWizardFormState } from '@/components/spmb/wizard/types';

export function StepPreviousSchool({
  form,
  initialSchools,
  errors,
  onChangeSchool,
}: {
  form: SpmbWizardFormState;
  initialSchools: SpmbRefSchool[];
  errors: Record<string, string>;
  onChangeSchool: (patch: Partial<SpmbWizardFormState['sekolahAsal']>) => void;
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [schools, setSchools] = useState<SpmbRefSchool[]>(initialSchools);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    const clean = searchTerm.trim();
    if (!clean) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setFetchError(null);
      try {
        const res = await fetch(`/api/spmb/schools?q=${encodeURIComponent(clean)}`, {
          signal: controller.signal,
        });
        const json = (await res.json()) as { ok?: boolean; schools?: SpmbRefSchool[]; message?: string };
        if (!res.ok || !json.ok) {
          throw new Error(json.message || 'Gagal mencari sekolah.');
        }
        setSchools(json.schools || []);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setFetchError((err as Error).message || 'Gagal memuat daftar sekolah.');
        }
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm]);

  const cleanSearch = searchTerm.trim();
  const displayedSchools = cleanSearch ? schools : initialSchools;
  const displayedError = cleanSearch ? fetchError : null;
  const isSearching = Boolean(cleanSearch && loading);
  const s = form.sekolahAsal;

  return (
    <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-7 space-y-6">
      <div>
        <p className="text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
          Langkah 2 (Boleh Menyusul)
        </p>
        <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#0B1E4D] mt-0.5">
          Data Sekolah Asal (SD / MI Sederajat)
        </h2>
        <p className="text-sm text-[#4D5B7C] mt-1">
          Cari nama atau NPSN SD/MI asal pada daftar referensi, atau isi manual apabila belum tercantum.
        </p>
      </div>

      <div className="space-y-3 rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-4">
        <SpmbFieldShell
          id="spmb-search-school"
          label="Cari Sekolah Asal dari Daftar Referensi"
          hint="Ketik nama SD/MI, kecamatan, atau 8 digit NPSN."
        >
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#4D5B7C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="spmb-search-school"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Contoh: SD IT Thoriqul Jannah, MIN 1, Sinjai Utara"
              className={`${SPMB_INPUT_CLASS} pl-10`}
            />
          </div>
        </SpmbFieldShell>

        {isSearching ? (
          <p className="text-sm text-[#4D5B7C]">Mencari data referensi sekolah asal...</p>
        ) : displayedError ? (
          <p role="alert" className="text-sm text-[#991B1B] bg-[#FEF2F2] rounded-lg px-3 py-2">
            {displayedError}
          </p>
        ) : displayedSchools.length === 0 ? (
          <p className="text-sm text-[#4D5B7C]">
            Belum ada entri cocok di daftar referensi. Silakan isi langsung kolom manual di bawah ini.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
            {displayedSchools.map((item) => (
              <button
                key={item.npsn}
                type="button"
                onClick={() =>
                  onChangeSchool({
                    nama: item.school_name,
                    npsn: item.npsn,
                    status: item.school_status,
                    jenjang: item.level,
                    alamat: [item.address, item.district, item.regency].filter(Boolean).join(', '),
                  })
                }
                className="min-h-12 p-3 rounded-xl border border-[#7B89A6]/70 bg-[#FDFCFA] hover:bg-[#E6EAF2] text-left flex items-start gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
              >
                <School className="w-4 h-4 text-[#0B1E4D] mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="font-heading font-bold text-sm text-[#0B1E4D] truncate">
                    {item.school_name}
                  </div>
                  <div className="text-xs text-[#4D5B7C]">
                    NPSN {item.npsn} · {item.level} {item.school_status}
                    {item.district ? ` · ${item.district}` : ''}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <SpmbFieldShell id="spmb-prev-nama" label="Nama Sekolah Asal">
          <input
            id="spmb-prev-nama"
            type="text"
            value={s.nama}
            onChange={(e) => onChangeSchool({ nama: e.target.value })}
            placeholder="Contoh: SD Negeri 2 Kab. Sinjai"
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <SpmbFieldShell id="spmb-prev-npsn" label="NPSN Sekolah Asal (8 Digit)" error={errors.prevNpsn}>
          <input
            id="spmb-prev-npsn"
            type="text"
            inputMode="numeric"
            maxLength={8}
            value={s.npsn}
            onChange={(e) => onChangeSchool({ npsn: e.target.value.replace(/\D/g, '') })}
            placeholder="8 digit angka"
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <SpmbFieldShell id="spmb-prev-jenjang" label="Jenjang">
          <select
            id="spmb-prev-jenjang"
            value={s.jenjang}
            onChange={(e) => onChangeSchool({ jenjang: e.target.value })}
            className={SPMB_SELECT_CLASS}
          >
            <option value="SD">SD</option>
            <option value="MI">MI</option>
            <option value="PKBM">PKBM / Paket A</option>
            <option value="LAINNYA">Lainnya</option>
          </select>
        </SpmbFieldShell>

        <SpmbFieldShell id="spmb-prev-status" label="Status Sekolah Asal">
          <select
            id="spmb-prev-status"
            value={s.status}
            onChange={(e) => onChangeSchool({ status: e.target.value })}
            className={SPMB_SELECT_CLASS}
          >
            <option value="">Pilih status sekolah</option>
            <option value="Negeri">Negeri</option>
            <option value="Swasta">Swasta</option>
          </select>
        </SpmbFieldShell>

        <SpmbFieldShell id="spmb-prev-lulus" label="Tahun Lulus">
          <input
            id="spmb-prev-lulus"
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={s.tahunLulus}
            onChange={(e) => onChangeSchool({ tahunLulus: e.target.value.replace(/\D/g, '') })}
            placeholder="2027"
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <SpmbFieldShell id="spmb-prev-ijazah" label="Nomor Seri Ijazah / SKL (Bila Sudah Ada)">
          <input
            id="spmb-prev-ijazah"
            type="text"
            value={s.noSeriIjazah}
            onChange={(e) => onChangeSchool({ noSeriIjazah: e.target.value })}
            placeholder="Boleh dikosongkan jika belum terbit"
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <div className="sm:col-span-2">
          <SpmbFieldShell id="spmb-prev-alamat" label="Alamat Sekolah Asal">
            <input
              id="spmb-prev-alamat"
              type="text"
              value={s.alamat}
              onChange={(e) => onChangeSchool({ alamat: e.target.value })}
              placeholder="Alamat jalan, kelurahan/kecamatan sekolah asal"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>
        </div>
      </div>
    </div>
  );
}

export function StepHealthAndTahfidz({
  form,
  onChangeKesehatan,
}: {
  form: SpmbWizardFormState;
  onChangeKesehatan: (patch: Partial<SpmbWizardFormState['kesehatan']>) => void;
}) {
  const k = form.kesehatan;

  const toggleNeed = (item: string) => {
    if (item === 'Tidak Ada') {
      onChangeKesehatan({ kebutuhanKhusus: ['Tidak Ada'] });
      return;
    }
    const withoutNone = k.kebutuhanKhusus.filter((x) => x !== 'Tidak Ada');
    const exists = withoutNone.includes(item);
    const next = exists ? withoutNone.filter((x) => x !== item) : [...withoutNone, item];
    onChangeKesehatan({ kebutuhanKhusus: next.length > 0 ? next : ['Tidak Ada'] });
  };

  return (
    <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-7 space-y-6">
      <div>
        <p className="text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
          Langkah 3 (Boleh Menyusul)
        </p>
        <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#0B1E4D] mt-0.5">
          Data Periodik, Kesehatan &amp; Tahfidz
        </h2>
        <p className="text-sm text-[#4D5B7C] mt-1">
          Membantu kebutuhan Dapodik serta pemetaan pembinaan tahfidz dan kesehatan calon murid.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <SpmbFieldShell id="spmb-tinggi" label="Tinggi Badan (cm)">
          <input
            id="spmb-tinggi"
            type="text"
            inputMode="decimal"
            value={k.tinggiBadan}
            onChange={(e) => onChangeKesehatan({ tinggiBadan: e.target.value })}
            placeholder="Contoh: 145"
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <SpmbFieldShell id="spmb-berat" label="Berat Badan (kg)">
          <input
            id="spmb-berat"
            type="text"
            inputMode="decimal"
            value={k.beratBadan}
            onChange={(e) => onChangeKesehatan({ beratBadan: e.target.value })}
            placeholder="Contoh: 38"
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <SpmbFieldShell id="spmb-kepala" label="Lingkar Kepala (cm)">
          <input
            id="spmb-kepala"
            type="text"
            inputMode="decimal"
            value={k.lingkarKepala}
            onChange={(e) => onChangeKesehatan({ lingkarKepala: e.target.value })}
            placeholder="Contoh: 53"
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <SpmbFieldShell id="spmb-goldar" label="Golongan Darah">
          <select
            id="spmb-goldar"
            value={k.golonganDarah}
            onChange={(e) => onChangeKesehatan({ golonganDarah: e.target.value })}
            className={SPMB_SELECT_CLASS}
          >
            {SPMB_DAPODIK_REFS.golonganDarah.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </SpmbFieldShell>

        <SpmbFieldShell id="spmb-jarak" label="Jarak Rumah ke Sekolah (km)">
          <input
            id="spmb-jarak"
            type="text"
            inputMode="decimal"
            value={k.jarakKm}
            onChange={(e) => onChangeKesehatan({ jarakKm: e.target.value })}
            placeholder="Contoh: 2.5"
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <SpmbFieldShell id="spmb-hafalan-juz" label="Jumlah Hafalan Al-Quran (Juz)">
          <input
            id="spmb-hafalan-juz"
            type="text"
            inputMode="decimal"
            value={k.hafalanJuz}
            onChange={(e) => onChangeKesehatan({ hafalanJuz: e.target.value })}
            placeholder="0"
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <SpmbFieldShell id="spmb-baca-quran" label="Kemampuan Membaca Al-Quran">
          <select
            id="spmb-baca-quran"
            value={k.kemampuanBacaQuran}
            onChange={(e) => onChangeKesehatan({ kemampuanBacaQuran: e.target.value })}
            className={SPMB_SELECT_CLASS}
          >
            {SPMB_DAPODIK_REFS.kemampuanBacaQuran.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </SpmbFieldShell>

        <div className="sm:col-span-2">
          <SpmbFieldShell id="spmb-rincian-hafalan" label="Rincian Juz / Surah yang Dihafal">
            <input
              id="spmb-rincian-hafalan"
              type="text"
              value={k.rincianHafalan}
              onChange={(e) => onChangeKesehatan({ rincianHafalan: e.target.value })}
              placeholder="Contoh: Juz 30, Al-Mulk"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>
        </div>

        <SpmbFieldShell id="spmb-penyakit" label="Riwayat Penyakit Berat">
          <input
            id="spmb-penyakit"
            type="text"
            value={k.riwayatPenyakit}
            onChange={(e) => onChangeKesehatan({ riwayatPenyakit: e.target.value })}
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <SpmbFieldShell id="spmb-alergi" label="Alergi Khusus">
          <input
            id="spmb-alergi"
            type="text"
            value={k.alergi}
            onChange={(e) => onChangeKesehatan({ alergi: e.target.value })}
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>

        <SpmbFieldShell id="spmb-alat-bantu" label="Alat Bantu / Kacamata">
          <input
            id="spmb-alat-bantu"
            type="text"
            value={k.alatBantu}
            onChange={(e) => onChangeKesehatan({ alatBantu: e.target.value })}
            className={SPMB_INPUT_CLASS}
          />
        </SpmbFieldShell>
      </div>

      <div className="space-y-2.5">
        <div className="text-sm font-semibold text-[#0B1E4D]">Kebutuhan Khusus Calon Murid</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {SPMB_DAPODIK_REFS.kebutuhanKhusus.map((item) => {
            const checked = k.kebutuhanKhusus.includes(item);
            return (
              <label
                key={item}
                className={`min-h-12 px-3.5 py-2.5 rounded-xl border flex items-center gap-3 cursor-pointer text-sm transition-colors ${
                  checked
                    ? 'border-[#0B1E4D] bg-[#E6EAF2]/80 text-[#0B1E4D] font-semibold'
                    : 'border-[#7B89A6]/70 bg-[#FDFCFA] text-[#141D33] hover:bg-[#F8F7F4]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleNeed(item)}
                  className="w-4 h-4 accent-[#1B45B4] shrink-0"
                />
                <span>{item}</span>
              </label>
            );
          })}
        </div>
      </div>

      <SpmbFieldShell id="spmb-catatan-guru" label="Catatan Khusus Untuk Wali Kelas (Opsional)">
        <textarea
          id="spmb-catatan-guru"
          value={k.catatanGuru}
          onChange={(e) => onChangeKesehatan({ catatanGuru: e.target.value })}
          placeholder="Sampaikan hal penting mengenai karakter belajar atau kesehatan anak."
          className={SPMB_TEXTAREA_CLASS}
        />
      </SpmbFieldShell>
    </div>
  );
}
