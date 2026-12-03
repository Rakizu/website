import type { SpmbDocKey } from '@/lib/spmb/storage';
import type { SpmbRole } from '@/lib/spmb/auth';

export type AcademicYearStatus = 'active' | 'upcoming' | 'archived';
export type WaveStatus = 'BUKA' | 'TUTUP' | 'PENUH';
export type RegistrationStatus =
  | 'MENUNGGU_VERIFIKASI'
  | 'PERLU_REVISI'
  | 'TERVERIFIKASI'
  | 'DITERIMA'
  | 'DITOLAK'
  | 'MENGUNDURKAN_DIRI';

export type PaymentStatus =
  | 'MENUNGGU_PEMBAYARAN'
  | 'BAYAR_TUNAI_BELUM_LUNAS'
  | 'MENUNGGU_VERIFIKASI_BAYAR'
  | 'LUNAS'
  | 'DITOLAK';

export type PaymentMethod = 'TRANSFER_BANK' | 'BAYAR_TUNAI_SEKOLAH';
export type PaymentVerificationStatus =
  | 'MENUNGGU_VERIFIKASI'
  | 'BAYAR_TUNAI_BELUM_LUNAS'
  | 'TERVERIFIKASI_LUNAS'
  | 'DITOLAK';

export type FileStatus = 'BELUM_UNGGAH' | 'MENYUSUL' | 'TERUNGGAH' | 'REVISI_DITERIMA';
export type FileRevisionStatus = 'BELUM_ADA' | 'MENUNGGU_CEK' | 'VALID' | 'PERLU_UNGGAH_ULANG';

export interface WaPelayananItem {
  nama: string;
  nomor: string;
  wa_intl: string;
}

export interface SchoolSettings {
  nama_yayasan: string;
  nama_sekolah: string;
  npsn: string;
  alamat: string;
  email: string;
  website: string;
  tempat_ttd: string;
  wa_pelayanan: WaPelayananItem[];
  bank_nama?: string;
  bank_rekening?: string;
  bank_atas_nama?: string;
  nominal_pendaftaran?: number;
  izinkan_bayar_tunai_sekolah?: boolean;
  opsi_tunai_sekolah?: string[];
  mode_persiapan?: boolean;
  pesan_persiapan?: string;
}

export interface AcademicYearRow {
  id: string;
  code: string;
  prefix_year: string;
  label: string;
  status: AcademicYearStatus;
  schema_version: number;
  school_settings: SchoolSettings;
  closed_at: string | null;
  archive_exported_at: string | null;
  archive_drive_url: string;
  storage_pruned_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WaveSummary {
  wave_id: string;
  academic_year_id: string;
  code: string;
  name: string;
  start_date: string;
  end_date: string;
  quota_max: number;
  used_count: number;
  remaining_quota: number;
  status: WaveStatus;
  notes: string;
  sort_order: number;
}

export interface SpmbRefSchool {
  npsn: string;
  school_name: string;
  level: 'SD' | 'MI' | 'PKBM' | 'LAINNYA';
  school_status: 'Negeri' | 'Swasta';
  address: string;
  district: string;
  regency: string;
  province: string;
  source: string;
}

export interface SpmbRegistrantRow {
  id: string;
  academic_year_id: string;
  wave_id: string;
  registration_no: string;
  sequence_no: number;
  idempotency_key: string;
  qr_verify_token: string;
  registration_status: RegistrationStatus;
  payment_status: PaymentStatus;
  registered_at: string;
  full_name: string;
  nickname: string;
  gender: 'Laki-laki' | 'Perempuan';
  nisn: string;
  student_nik: string;
  family_card_no: string;
  birth_cert_no: string;
  birth_place: string;
  birth_date: string;
  religion: string;
  child_order: number | null;
  siblings_count: number | null;
  family_status: string;
  address_street: string;
  address_rt: string;
  address_rw: string;
  address_village: string;
  address_district: string;
  address_regency: string;
  address_province: string;
  postal_code: string;
  coord_lat: number | null;
  coord_lng: number | null;
  living_with: string;
  transport_mode: string;
  parent_wa_phone: string;
  applicant_email: string;
  social_aid_info: string;
  prev_school_name: string;
  prev_school_status: string;
  prev_school_npsn: string;
  prev_school_address: string;
  prev_school_level: string;
  graduation_year: string;
  diploma_serial_no: string;
  height_cm: number | null;
  weight_kg: number | null;
  head_circumference_cm: number | null;
  blood_type: string;
  home_distance_km: number | null;
  medical_history: string;
  allergies: string;
  special_needs: string;
  assistive_devices: string;
  routine_therapy: string;
  homeroom_notes: string;
  hafalan_juz: number | null;
  hafalan_details: string;
  quran_reading_level: string;
  father_name: string;
  father_nik: string;
  father_birth_place: string;
  father_birth_date: string | null;
  father_education: string;
  father_occupation: string;
  father_income: string;
  father_phone: string;
  father_status: string;
  mother_name: string;
  mother_nik: string;
  mother_birth_place: string;
  mother_birth_date: string | null;
  mother_education: string;
  mother_occupation: string;
  mother_income: string;
  mother_phone: string;
  mother_status: string;
  has_guardian: boolean;
  guardian_name: string;
  guardian_relation: string;
  guardian_occupation: string;
  guardian_phone: string;
  declaration_agreed: boolean;
  declaration_place: string;
  declaration_date: string;
  ttd_ortu_object_path: string;
  ttd_siswa_object_path: string;
  ttd_verifikator_object_path: string;
  storage_folder_prefix: string;
  pdf_formulir_object_path: string;
  verifier_name: string;
  verified_by: string | null;
  committee_notes: string;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SpmbRegistrantFileRow {
  id: string;
  academic_year_id: string;
  registrant_id: string;
  doc_key: SpmbDocKey;
  standard_code: string;
  file_status: FileStatus;
  revision_status: FileRevisionStatus;
  storage_provider: string;
  storage_bucket: string;
  object_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  sha256_hash: string;
  version: number;
  notes: string;
  uploaded_at: string | null;
  signedUrl?: string | null;
}

export interface SpmbPaymentRow {
  id: string;
  academic_year_id: string;
  registrant_id: string;
  method: PaymentMethod;
  amount_rp: number;
  sender_bank: string;
  sender_name: string;
  payment_date: string | null;
  cash_payment_note: string;
  verification_status: PaymentVerificationStatus;
  storage_provider: string;
  storage_bucket: string;
  object_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  sha256_hash: string;
  version: number;
  verified_by: string | null;
  verified_by_name: string;
  treasurer_notes: string;
  verified_at: string | null;
  signedUrl?: string | null;
}

export interface SpmbAuditLogRow {
  id: string;
  academic_year_id: string | null;
  registrant_id: string | null;
  correlation_id: string;
  actor_type: 'parent' | 'committee' | 'system';
  actor_id: string;
  action: string;
  old_state: Record<string, unknown> | null;
  new_state: Record<string, unknown> | null;
  ip_hash: string;
  created_at: string;
}

export interface SpmbBootstrapData {
  activeYear: {
    id: string;
    code: string;
    prefix_year: string;
    label: string;
    school_settings: SchoolSettings;
  };
  waves: WaveSummary[];
  initialSchools: SpmbRefSchool[];
  berkasSpec: typeof SPMB_BERKAS_SPEC;
}

export interface SpmbRegistrantBundle {
  registrant: SpmbRegistrantRow;
  academicYear: {
    id: string;
    code: string;
    prefix_year: string;
    label: string;
    school_settings: SchoolSettings;
  };
  wave: {
    id: string;
    code: string;
    name: string;
  };
  files: SpmbRegistrantFileRow[];
  payment: SpmbPaymentRow | null;
  pdfSignedUrl?: string | null;
  auditLogs?: SpmbAuditLogRow[];
}

export const DEFAULT_PREPARATION_MESSAGE =
  'Portal pendaftaran online sedang dalam tahap persiapan akhir oleh panitia. Silakan hubungi tim pelayanan kami melalui WhatsApp untuk informasi jadwal pembukaan gelombang.';

export const SPMB_DEFAULT_SETTINGS: SchoolSettings = {
  nama_yayasan: 'YAYASAN AT THORIQ AL JANNAH',
  nama_sekolah: 'SMP IT Thoriqul Jannah',
  npsn: '70054289',
  alamat: 'Jl. Lamatti, Kel. Bongki, Kec. Sinjai Utara, Kab. Sinjai, Sulawesi Selatan 92615',
  email: 'smpitthoriquljannah@gmail.com',
  website: 'smpit-thoriquljannah.sch.id',
  tempat_ttd: 'Sinjai',
  wa_pelayanan: [
    { nama: 'Kurniati, S.Pd.', nomor: '085326999906', wa_intl: '6285326999906' },
    { nama: 'Muhammad Lutfil Hakim, S.Pd.', nomor: '082243624515', wa_intl: '6282243624515' },
  ],
  bank_nama: '',
  bank_rekening: '',
  bank_atas_nama: 'SMP IT Thoriqul Jannah Sinjai',
  nominal_pendaftaran: 0,
  izinkan_bayar_tunai_sekolah: true,
  opsi_tunai_sekolah: [
    'Akan dibayar tunai di Kantor TU Sekolah saat menyerahkan berkas fisik',
    'Sudah dibayar tunai langsung di sekolah kepada Bendahara/Panitia',
    'Rencana bayar bertahap sesuai kesepakatan dengan Bendahara Sekolah',
    'Mengajukan program keringanan / beasiswa yayasan (lampirkan keterangan)',
  ],
  mode_persiapan: false,
  pesan_persiapan: DEFAULT_PREPARATION_MESSAGE,
};

export const SPMB_BERKAS_SPEC: ReadonlyArray<{
  key: SpmbDocKey;
  standardCode: string;
  label: string;
  guide: string;
  required: boolean;
  allowMenyusul: boolean;
}> = [
  {
    key: 'PAS_FOTO_3X4',
    standardCode: '01_PAS_FOTO_3X4',
    label: 'Pas Foto 3x4 Terbaru (Latar Merah/Biru)',
    guide: 'Foto calon murid berseragam rapi dari dada ke atas, wajah menghadap kamera.',
    required: true,
    allowMenyusul: true,
  },
  {
    key: 'AKTA_KELAHIRAN',
    standardCode: '02_AKTA_KELAHIRAN',
    label: 'Fotokopi / Foto Akta Kelahiran',
    guide: 'Pastikan nama anak, tempat tanggal lahir, dan nomor akta terlihat jelas.',
    required: true,
    allowMenyusul: true,
  },
  {
    key: 'KARTU_KELUARGA',
    standardCode: '03_KARTU_KELUARGA',
    label: 'Fotokopi / Foto Kartu Keluarga (KK)',
    guide: 'Pastikan seluruh kolom nama anak, NIK, Ayah, dan Ibu di Kartu Keluarga terbaca utuh.',
    required: true,
    allowMenyusul: true,
  },
  {
    key: 'KTP_ORTU_WALI',
    standardCode: '04_KTP_ORTU_WALI',
    label: 'Fotokopi / Foto KTP Orang Tua / Wali',
    guide: 'Foto KTP Ayah atau Ibu (boleh sejajar 1 frame) tanpa pantulan cahaya lampu.',
    required: true,
    allowMenyusul: true,
  },
  {
    key: 'SKL_IJAZAH',
    standardCode: '05_SKL_IJAZAH',
    label: 'Fotokopi SKL / Ijazah SD/MI (dapat menyusul)',
    guide: 'Jika belum terbit saat mendaftar, cukup unggah menyusul di menu Cek Status.',
    required: false,
    allowMenyusul: true,
  },
  {
    key: 'SERTIFIKAT_PRESTASI',
    standardCode: '06_SERTIFIKAT_PRESTASI',
    label: 'Sertifikat Prestasi / Piagam Tahfidz (opsional)',
    guide: 'Unggah bila calon siswa memiliki piagam tahfidz, lomba akademik, atau keagamaan.',
    required: false,
    allowMenyusul: true,
  },
];

export const SPMB_DAPODIK_REFS = {
  agama: [
    'Islam',
    'Kristen Protestan',
    'Katolik',
    'Hindu',
    'Buddha',
    'Konghucu',
    'Kepercayaan terhadap Tuhan YME',
  ],
  statusKeluarga: ['Anak Kandung', 'Anak Tiri', 'Anak Angkat'],
  tinggalBersama: [
    { value: 'Orang Tua', label: 'Orang Tua Kandung' },
    { value: 'Wali', label: 'Wali / Keluarga Lain' },
    { value: 'Asrama/Pondok', label: 'Asrama / Pondok Pesantren' },
    { value: 'Lainnya', label: 'Lainnya' },
  ],
  modaTransportasi: [
    'Jalan Kaki',
    'Sepeda',
    'Antar Jemput / Motor',
    'Angkutan Umum / Pete-pete',
    'Kendaraan Pribadi',
    'Lainnya',
  ],
  bantuanSosial: [
    'Tidak Ada',
    'KIP (Kartu Indonesia Pintar)',
    'PKH (Program Keluarga Harapan)',
    'KKS (Kartu Keluarga Sejahtera)',
    'Surat Keterangan Tidak Mampu (SKTM)',
  ],
  golonganDarah: ['Tidak Tahu', 'A', 'B', 'AB', 'O'],
  kebutuhanKhusus: [
    'Tidak Ada',
    'Netra (A): gangguan penglihatan',
    'Rungu (B): gangguan pendengaran',
    'Grahita Ringan (C): hambatan kecerdasan ringan',
    'Grahita Sedang (C1): hambatan kecerdasan sedang',
    'Daksa Ringan (D): hambatan gerak/fisik ringan',
    'Daksa Sedang (D1): hambatan gerak/fisik sedang',
    'Laras (E): hambatan emosi dan perilaku',
    'Wicara (F): hambatan bicara/bahasa',
    'Hiperaktif (H) / ADHD',
    'Cerdas Istimewa (I)',
    'Bakat Istimewa (J)',
    'Kesulitan Belajar Spesifik (K): disleksia/diskalkulia',
    'Autis (Q)',
    'Lainnya',
  ],
  kemampuanBacaQuran: [
    'Belum Lancar (Iqro / Tahsin Dasar)',
    'Lancar',
    'Tartil / Tajwid Baik',
  ],
  pendidikan: [
    'Tidak Sekolah',
    'SD / Sederajat',
    'SMP / Sederajat',
    'SMA / SMK / Sederajat',
    'D1 / D2 / D3',
    'D4 / S1',
    'S2',
    'S3',
  ],
  pekerjaan: [
    'Tidak Bekerja',
    'Ibu Rumah Tangga',
    'Petani',
    'Nelayan',
    'Peternak',
    'PNS / TNI / Polri',
    'Guru / Dosen / Tenaga Pendidik',
    'Karyawan Swasta',
    'Karyawan Honorer / Kontrak',
    'Wiraswasta / Pedagang',
    'Wirausaha / Jasa',
    'Buruh Harian Lepas',
    'Pensiunan',
    'Sudah Meninggal',
    'Lainnya',
  ],
  penghasilan: [
    'Tidak Berpenghasilan',
    '< Rp 1.000.000',
    'Rp 1 - 3 Juta',
    'Rp 3 - 5 Juta',
    '> Rp 5.000.000',
  ],
  statusHidup: ['Masih Hidup', 'Sudah Meninggal'],
  bankPopuler: [
    'Bank Syariah Indonesia (BSI)',
    'Bank Sulselbar',
    'BRI',
    'BNI',
    'Mandiri',
    'BCA',
    'Muamalat',
    'Bank / E-Wallet Lainnya',
  ],
};

export type BadgeTone = 'emerald' | 'amber' | 'rose' | 'navy';

export function getRegistrationStatusMeta(status: RegistrationStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case 'DITERIMA':
      return { label: 'Diterima', tone: 'emerald' };
    case 'TERVERIFIKASI':
      return { label: 'Terverifikasi', tone: 'emerald' };
    case 'PERLU_REVISI':
      return { label: 'Perlu Revisi', tone: 'amber' };
    case 'DITOLAK':
      return { label: 'Ditolak', tone: 'rose' };
    case 'MENGUNDURKAN_DIRI':
      return { label: 'Mengundurkan Diri', tone: 'rose' };
    default:
      return { label: 'Menunggu Verifikasi', tone: 'amber' };
  }
}

export function getPaymentStatusMeta(status: PaymentStatus | PaymentVerificationStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case 'LUNAS':
    case 'TERVERIFIKASI_LUNAS':
      return { label: 'Lunas Terverifikasi', tone: 'emerald' };
    case 'BAYAR_TUNAI_BELUM_LUNAS':
      return { label: 'Bayar Tunai di Sekolah', tone: 'amber' };
    case 'MENUNGGU_VERIFIKASI_BAYAR':
    case 'MENUNGGU_VERIFIKASI':
      return { label: 'Menunggu Cek Bendahara', tone: 'amber' };
    case 'DITOLAK':
      return { label: 'Pembayaran Ditolak', tone: 'rose' };
    default:
      return { label: 'Menunggu Pembayaran', tone: 'amber' };
  }
}

export function getFileStatusMeta(
  fileStatus: FileStatus,
  revisionStatus: FileRevisionStatus
): { label: string; tone: BadgeTone } {
  if (revisionStatus === 'VALID') return { label: 'Valid', tone: 'emerald' };
  if (revisionStatus === 'PERLU_UNGGAH_ULANG') {
    return { label: 'Perlu Unggah Ulang', tone: 'rose' };
  }
  if (revisionStatus === 'MENUNGGU_CEK' || fileStatus === 'TERUNGGAH' || fileStatus === 'REVISI_DITERIMA') {
    return { label: 'Menunggu Cek Panitia', tone: 'amber' };
  }
  if (fileStatus === 'MENYUSUL') return { label: 'Menyusul', tone: 'navy' };
  return { label: 'Belum Diunggah', tone: 'navy' };
}

export const BADGE_TONE_CLASSES: Record<BadgeTone, string> = {
  emerald: 'bg-[#ECFDF5] text-[#065F46] border-[#065F46]/25',
  amber: 'bg-[#FEF3C7] text-[#78350F] border-[#78350F]/25',
  rose: 'bg-[#FEF2F2] text-[#991B1B] border-[#991B1B]/25',
  navy: 'bg-[#E6EAF2] text-[#0B1E4D] border-[#0B1E4D]/25',
};

export function normalizeIdPhone(raw: string): string {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('628') && digits.length >= 10) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

export function toIntlWaPhone(raw: string): string {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return `62${digits}`;
}

export function mergeSchoolSettings(raw: Partial<SchoolSettings> | null | undefined): SchoolSettings {
  const s = raw || {};
  const namaSekolah =
    typeof s.nama_sekolah === 'string' && s.nama_sekolah.trim()
      ? s.nama_sekolah.trim().replace(/^SMPIT\s+/i, 'SMP IT ')
      : SPMB_DEFAULT_SETTINGS.nama_sekolah;

  return {
    nama_yayasan: s.nama_yayasan?.trim() || SPMB_DEFAULT_SETTINGS.nama_yayasan,
    nama_sekolah: namaSekolah,
    npsn: s.npsn?.trim() || SPMB_DEFAULT_SETTINGS.npsn,
    alamat: s.alamat?.trim() || SPMB_DEFAULT_SETTINGS.alamat,
    email: s.email?.trim() || SPMB_DEFAULT_SETTINGS.email,
    website: s.website?.trim() || SPMB_DEFAULT_SETTINGS.website,
    tempat_ttd: s.tempat_ttd?.trim() || SPMB_DEFAULT_SETTINGS.tempat_ttd,
    wa_pelayanan:
      Array.isArray(s.wa_pelayanan) && s.wa_pelayanan.length > 0
        ? s.wa_pelayanan.map((w) => ({
            nama: w.nama || 'Panitia SPMB',
            nomor: w.nomor || '085326999906',
            wa_intl: w.wa_intl || toIntlWaPhone(w.nomor || '085326999906'),
          }))
        : SPMB_DEFAULT_SETTINGS.wa_pelayanan,
    bank_nama: typeof s.bank_nama === 'string' ? s.bank_nama.trim() : SPMB_DEFAULT_SETTINGS.bank_nama,
    bank_rekening:
      typeof s.bank_rekening === 'string' ? s.bank_rekening.trim() : SPMB_DEFAULT_SETTINGS.bank_rekening,
    bank_atas_nama:
      typeof s.bank_atas_nama === 'string' && s.bank_atas_nama.trim()
        ? s.bank_atas_nama.trim()
        : SPMB_DEFAULT_SETTINGS.bank_atas_nama,
    nominal_pendaftaran:
      typeof s.nominal_pendaftaran === 'number' && Number.isFinite(s.nominal_pendaftaran)
        ? Math.max(0, s.nominal_pendaftaran)
        : Number(s.nominal_pendaftaran || 0) || 0,
    izinkan_bayar_tunai_sekolah:
      typeof s.izinkan_bayar_tunai_sekolah === 'boolean'
        ? s.izinkan_bayar_tunai_sekolah
        : SPMB_DEFAULT_SETTINGS.izinkan_bayar_tunai_sekolah,
    opsi_tunai_sekolah:
      Array.isArray(s.opsi_tunai_sekolah) && s.opsi_tunai_sekolah.length > 0
        ? s.opsi_tunai_sekolah
        : SPMB_DEFAULT_SETTINGS.opsi_tunai_sekolah,
    mode_persiapan: typeof s.mode_persiapan === 'boolean' ? s.mode_persiapan : false,
    pesan_persiapan:
      typeof s.pesan_persiapan === 'string' && s.pesan_persiapan.trim()
        ? s.pesan_persiapan.trim()
        : DEFAULT_PREPARATION_MESSAGE,
  };
}

export function verifyParentCodeMatch(
  registrant: Pick<SpmbRegistrantRow, 'parent_wa_phone' | 'student_nik'>,
  rawCode: string
): boolean {
  const digits = String(rawCode || '').replace(/[^0-9]/g, '');
  if (digits.length < 4) return false;
  const last4Input = digits.slice(-4);
  const waDigits = String(registrant.parent_wa_phone || '').replace(/[^0-9]/g, '');
  const nikDigits = String(registrant.student_nik || '').replace(/[^0-9]/g, '');
  const waMatches = waDigits.length >= 4 && waDigits.slice(-4) === last4Input;
  const nikMatches = nikDigits.length >= 4 && nikDigits.slice(-4) === last4Input;
  return waMatches || nikMatches;
}

export function maskFullNameForPublic(fullName: string): string {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P***';
  return parts
    .map((part) => {
      if (part.length <= 1) return `${part}***`;
      return `${part.charAt(0).toUpperCase()}${'*'.repeat(Math.min(part.length - 1, 4))}`;
    })
    .join(' ');
}

export const ROLE_LABELS: Record<SpmbRole, string> = {
  ADMIN: 'Admin Utama',
  PELAYANAN: 'Panitia Pelayanan',
  BENDAHARA: 'Bendahara',
};
