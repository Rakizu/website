import type { PaymentMethod } from '@/lib/spmb/constants';
import type { SpmbDocKey } from '@/lib/spmb/storage';

export interface SpmbWizardFormState {
  wave_code: string;
  siswa: {
    namaLengkap: string;
    namaPanggilan: string;
    jenisKelamin: '' | 'Laki-laki' | 'Perempuan';
    nisn: string;
    nik: string;
    noKk: string;
    noAktaLahir: string;
    tempatLahir: string;
    tanggalLahir: string;
    agama: string;
    anakKe: string;
    jumlahSaudara: string;
    statusKeluarga: string;
    alamatJalan: string;
    rt: string;
    rw: string;
    desaKelurahan: string;
    kecamatan: string;
    kabupaten: string;
    provinsi: string;
    kodePos: string;
    koordinatLat: string;
    koordinatLng: string;
    tinggalBersama: string;
    modaTransportasi: string;
    noHpWa: string;
    email: string;
    bantuanSosial: string;
  };
  sekolahAsal: {
    nama: string;
    status: string;
    npsn: string;
    alamat: string;
    jenjang: string;
    tahunLulus: string;
    noSeriIjazah: string;
  };
  kesehatan: {
    tinggiBadan: string;
    beratBadan: string;
    lingkarKepala: string;
    golonganDarah: string;
    jarakKm: string;
    riwayatPenyakit: string;
    alergi: string;
    kebutuhanKhusus: string[];
    alatBantu: string;
    terapiRutin: string;
    catatanGuru: string;
    hafalanJuz: string;
    rincianHafalan: string;
    kemampuanBacaQuran: string;
  };
  ayah: {
    nama: string;
    nik: string;
    tempatLahir: string;
    tanggalLahir: string;
    pendidikan: string;
    pekerjaan: string;
    penghasilan: string;
    noHp: string;
    status: string;
  };
  ibu: {
    nama: string;
    nik: string;
    tempatLahir: string;
    tanggalLahir: string;
    pendidikan: string;
    pekerjaan: string;
    penghasilan: string;
    noHp: string;
    status: string;
  };
  wali: {
    nama: string;
    hubungan: string;
    pekerjaan: string;
    noHp: string;
  };
  pembayaran: {
    metode: PaymentMethod;
    nominalRp: number;
    bankPengirim: string;
    namaPengirim: string;
    tanggalBayar: string;
    opsiTunai: string;
    keteranganTunaiCustom: string;
  };
  pernyataan: {
    agreed: boolean;
    tempat: string;
  };
}

export interface QueuedDocUpload {
  docKey: SpmbDocKey;
  file: File;
  previewName: string;
}

export function createInitialWizardState(params: {
  defaultWaveCode: string;
  defaultNominalRp: number;
  defaultTempatTtd: string;
  defaultOpsiTunai: string;
  defaultGraduationYear: string;
  prefillNama?: string;
  prefillOrtu?: string;
  prefillWa?: string;
}): SpmbWizardFormState {
  const todayIso = new Date().toISOString().slice(0, 10);
  return {
    wave_code: params.defaultWaveCode,
    siswa: {
      namaLengkap: (params.prefillNama || '').trim(),
      namaPanggilan: '',
      jenisKelamin: '',
      nisn: '',
      nik: '',
      noKk: '',
      noAktaLahir: '',
      tempatLahir: '',
      tanggalLahir: '',
      agama: 'Islam',
      anakKe: '',
      jumlahSaudara: '',
      statusKeluarga: 'Anak Kandung',
      alamatJalan: '',
      rt: '',
      rw: '',
      desaKelurahan: '',
      kecamatan: '',
      kabupaten: '',
      provinsi: '',
      kodePos: '',
      koordinatLat: '',
      koordinatLng: '',
      tinggalBersama: 'Orang Tua',
      modaTransportasi: '',
      noHpWa: (params.prefillWa || '').trim(),
      email: '',
      bantuanSosial: 'Tidak Ada',
    },
    sekolahAsal: {
      nama: '',
      status: '',
      npsn: '',
      alamat: '',
      jenjang: 'SD',
      tahunLulus: params.defaultGraduationYear || '2027',
      noSeriIjazah: '',
    },
    kesehatan: {
      tinggiBadan: '',
      beratBadan: '',
      lingkarKepala: '',
      golonganDarah: 'Tidak Tahu',
      jarakKm: '',
      riwayatPenyakit: 'Tidak Ada',
      alergi: 'Tidak Ada',
      kebutuhanKhusus: ['Tidak Ada'],
      alatBantu: 'Tidak Ada',
      terapiRutin: 'Tidak Ada',
      catatanGuru: '',
      hafalanJuz: '0',
      rincianHafalan: '',
      kemampuanBacaQuran: 'Lancar',
    },
    ayah: {
      nama: (params.prefillOrtu || '').trim(),
      nik: '',
      tempatLahir: '',
      tanggalLahir: '',
      pendidikan: '',
      pekerjaan: '',
      penghasilan: '',
      noHp: '',
      status: 'Masih Hidup',
    },
    ibu: {
      nama: '',
      nik: '',
      tempatLahir: '',
      tanggalLahir: '',
      pendidikan: '',
      pekerjaan: '',
      penghasilan: '',
      noHp: '',
      status: 'Masih Hidup',
    },
    wali: {
      nama: '',
      hubungan: '',
      pekerjaan: '',
      noHp: '',
    },
    pembayaran: {
      metode: 'TRANSFER_BANK',
      nominalRp: params.defaultNominalRp,
      bankPengirim: '',
      namaPengirim: (params.prefillOrtu || '').trim(),
      tanggalBayar: todayIso,
      opsiTunai: params.defaultOpsiTunai,
      keteranganTunaiCustom: '',
    },
    pernyataan: {
      agreed: false,
      tempat: params.defaultTempatTtd || 'Sinjai',
    },
  };
}

export function buildCombinedCashNote(state: SpmbWizardFormState['pembayaran']): string {
  const opsi = state.opsiTunai.trim();
  const detail = state.keteranganTunaiCustom.trim();
  if (opsi && detail) return `${opsi} | Catatan: ${detail}`;
  return detail || opsi;
}
