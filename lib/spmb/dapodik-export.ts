import type { SpmbPaymentRow, SpmbRegistrantRow } from '@/lib/spmb/constants';

export const DAPODIK_HEADERS = [
  'No_Pendaftaran',
  'Gelombang',
  'Nama_Lengkap',
  'Jenis_Kelamin',
  'NISN',
  'NIK',
  'No_KK',
  'Tempat_Lahir',
  'Tanggal_Lahir',
  'No_Reg_Akta_Lahir',
  'Agama',
  'Kewarganegaraan',
  'Berkebutuhan_Khusus',
  'Alamat_Jalan',
  'RT',
  'RW',
  'Desa_Kelurahan',
  'Kecamatan',
  'Kabupaten',
  'Provinsi',
  'Kode_Pos',
  'Lintang',
  'Bujur',
  'Tempat_Tinggal',
  'Moda_Transportasi',
  'Anak_Ke',
  'Penerima_KPS_PKH_KIP',
  'No_HP',
  'Email',
  'Sekolah_Asal',
  'NPSN_Sekolah_Asal',
  'No_Seri_Ijazah',
  'Tinggi_Badan_cm',
  'Berat_Badan_kg',
  'Lingkar_Kepala_cm',
  'Jarak_Ke_Sekolah_km',
  'Jumlah_Saudara_Kandung',
  'Ayah_Nama',
  'Ayah_NIK',
  'Ayah_Tahun_Lahir',
  'Ayah_Pendidikan',
  'Ayah_Pekerjaan',
  'Ayah_Penghasilan',
  'Ibu_Nama',
  'Ibu_NIK',
  'Ibu_Tahun_Lahir',
  'Ibu_Pendidikan',
  'Ibu_Pekerjaan',
  'Ibu_Penghasilan',
  'Wali_Nama',
  'Wali_Hubungan',
  'Wali_Pekerjaan',
  'Wali_HP',
] as const;

/**
 * Neutralizes CSV/Excel formula injection triggers (`=`, `+`, `-`, `@`, `\t`, `\r`).
 */
export function sanitizeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  const raw = String(value);
  let safe = raw;

  if (/^[=+\t\r@]/.test(safe) || (/^-/.test(safe) && !/^-?\d+(\.\d+)?$/.test(safe))) {
    safe = `'${safe}`;
  }

  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function extractBirthYear(isoDate: string | null | undefined): string {
  const clean = String(isoDate || '').trim();
  return /^\d{4}/.test(clean) ? clean.slice(0, 4) : '';
}

export interface DapodikExportItem {
  registrant: SpmbRegistrantRow;
  waveName: string;
}

export function mapRegistrantToDapodikValues(item: DapodikExportItem): string[] {
  const r = item.registrant;
  return [
    r.registration_no,
    item.waveName || '',
    r.full_name,
    r.gender === 'Laki-laki' ? 'L' : 'P',
    r.nisn,
    r.student_nik,
    r.family_card_no,
    r.birth_place || '',
    r.birth_date || '',
    r.birth_cert_no,
    r.religion,
    'Indonesia',
    r.special_needs,
    r.address_street,
    r.address_rt,
    r.address_rw,
    r.address_village,
    r.address_district,
    r.address_regency,
    r.address_province,
    r.postal_code,
    r.coord_lat !== null && r.coord_lat !== undefined ? String(r.coord_lat) : '',
    r.coord_lng !== null && r.coord_lng !== undefined ? String(r.coord_lng) : '',
    r.living_with,
    r.transport_mode,
    r.child_order !== null && r.child_order !== undefined ? String(r.child_order) : '',
    r.social_aid_info,
    r.parent_wa_phone,
    r.applicant_email,
    r.prev_school_name,
    r.prev_school_npsn,
    r.diploma_serial_no,
    r.height_cm !== null && r.height_cm !== undefined ? String(r.height_cm) : '',
    r.weight_kg !== null && r.weight_kg !== undefined ? String(r.weight_kg) : '',
    r.head_circumference_cm !== null && r.head_circumference_cm !== undefined
      ? String(r.head_circumference_cm)
      : '',
    r.home_distance_km !== null && r.home_distance_km !== undefined
      ? String(r.home_distance_km)
      : '',
    r.siblings_count !== null && r.siblings_count !== undefined ? String(r.siblings_count) : '',
    r.father_name,
    r.father_nik,
    extractBirthYear(r.father_birth_date),
    r.father_education,
    r.father_occupation,
    r.father_income,
    r.mother_name,
    r.mother_nik,
    extractBirthYear(r.mother_birth_date),
    r.mother_education,
    r.mother_occupation,
    r.mother_income,
    r.guardian_name,
    r.guardian_relation,
    r.guardian_occupation,
    r.guardian_phone,
  ];
}

export function buildSiapDapodikCsv(items: DapodikExportItem[]): string {
  const headerLine = DAPODIK_HEADERS.map((h) => sanitizeCsvCell(h)).join(',');
  const dataLines = items.map((item) =>
    mapRegistrantToDapodikValues(item)
      .map((val) => sanitizeCsvCell(val))
      .join(',')
  );
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}

export function buildPaymentRecapCsv(
  rows: Array<{
    registrant: SpmbRegistrantRow;
    waveName: string;
    payment: SpmbPaymentRow | null;
  }>
): string {
  const headers = [
    'No_Pendaftaran',
    'Tanggal_Daftar',
    'Gelombang',
    'Nama_Lengkap',
    'No_WA_Ortu',
    'Metode_Bayar',
    'Nominal_Rp',
    'Bank_Pengirim',
    'Nama_Pengirim',
    'Tanggal_Bayar',
    'Keterangan_Tunai',
    'Status_Verifikasi_Bayar',
    'Diverifikasi_Oleh',
    'Catatan_Bendahara',
    'SHA256_Bukti',
  ];

  const lines = rows.map(({ registrant, waveName, payment }) =>
    [
      registrant.registration_no,
      registrant.registered_at.slice(0, 10),
      waveName,
      registrant.full_name,
      registrant.parent_wa_phone,
      payment?.method || '-',
      payment?.amount_rp ?? 0,
      payment?.sender_bank || '',
      payment?.sender_name || '',
      payment?.payment_date || '',
      payment?.cash_payment_note || '',
      payment?.verification_status || registrant.payment_status,
      payment?.verified_by_name || '',
      payment?.treasurer_notes || '',
      payment?.sha256_hash || '',
    ]
      .map((v) => sanitizeCsvCell(v))
      .join(',')
  );

  return `\uFEFF${[headers.join(','), ...lines].join('\r\n')}`;
}
