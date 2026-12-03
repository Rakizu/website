import { z } from 'zod';
import { normalizeIdPhone } from '@/lib/spmb/constants';

const optionalDigitString = (length: number, label: string) =>
  z
    .string()
    .trim()
    .refine(
      (val) => {
        if (!val) return true;
        const clean = val.replace(/\D/g, '');
        return new RegExp(`^\\d{${length}}$`).test(clean) && val === clean;
      },
      { message: `${label} jika diisi harus tepat ${length} digit angka.` }
    );

export const spmbSubmitSchema = z
  .object({
    idempotency_key: z.string().uuid('Kunci idempotensi tidak valid.'),
    wave_code: z.string().trim().min(1, 'Gelombang pendaftaran wajib dipilih.'),
    siswa: z.object({
      namaLengkap: z.string().trim().min(2, 'Nama lengkap anak minimal 2 karakter.').max(160),
      namaPanggilan: z.string().trim().max(80).optional().default(''),
      jenisKelamin: z.enum(['Laki-laki', 'Perempuan'], {
        message: 'Jenis kelamin calon murid wajib dipilih.',
      }),
      nisn: optionalDigitString(10, 'NISN').optional().default(''),
      nik: optionalDigitString(16, 'NIK Calon Murid').optional().default(''),
      noKk: optionalDigitString(16, 'Nomor Kartu Keluarga').optional().default(''),
      noAktaLahir: z.string().trim().max(80).optional().default(''),
      tempatLahir: z.string().trim().max(120).optional().default(''),
      tanggalLahir: z
        .string()
        .trim()
        .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), {
          message: 'Tanggal lahir anak jika diisi wajib berformat YYYY-MM-DD.',
        })
        .optional()
        .default(''),
      agama: z.string().trim().max(60).optional().default('Islam'),
      anakKe: z.string().trim().max(5).optional().default(''),
      jumlahSaudara: z.string().trim().max(5).optional().default(''),
      statusKeluarga: z.string().trim().max(60).optional().default('Anak Kandung'),
      alamatJalan: z.string().trim().max(240).optional().default(''),
      rt: z.string().trim().max(10).optional().default(''),
      rw: z.string().trim().max(10).optional().default(''),
      desaKelurahan: z.string().trim().max(100).optional().default(''),
      kecamatan: z.string().trim().max(100).optional().default(''),
      kabupaten: z.string().trim().max(100).optional().default(''),
      provinsi: z.string().trim().max(100).optional().default(''),
      kodePos: z.string().trim().max(12).optional().default(''),
      koordinatLat: z.string().trim().max(30).optional().default(''),
      koordinatLng: z.string().trim().max(30).optional().default(''),
      tinggalBersama: z.string().trim().max(60).optional().default('Orang Tua'),
      modaTransportasi: z.string().trim().max(80).optional().default(''),
      noHpWa: z.string().trim().max(30).optional().default(''),
      email: z
        .string()
        .trim()
        .max(120)
        .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
          message: 'Format alamat email tidak valid.',
        })
        .optional()
        .default(''),
      bantuanSosial: z.string().trim().max(100).optional().default('Tidak Ada'),
    }),
    sekolahAsal: z.object({
      nama: z.string().trim().min(2, 'Asal sekolah (SD/MI) wajib diisi minimal 2 karakter.').max(160),
      status: z.string().trim().max(40).optional().default(''),
      npsn: optionalDigitString(8, 'NPSN Sekolah Asal').optional().default(''),
      alamat: z.string().trim().max(240).optional().default(''),
      jenjang: z.string().trim().max(40).optional().default('SD'),
      tahunLulus: z.string().trim().max(10).optional().default('2027'),
      noSeriIjazah: z.string().trim().max(80).optional().default(''),
    }),
    kesehatan: z
      .object({
        tinggiBadan: z.string().trim().max(10).optional().default(''),
        beratBadan: z.string().trim().max(10).optional().default(''),
        lingkarKepala: z.string().trim().max(10).optional().default(''),
        golonganDarah: z.string().trim().max(20).optional().default('Tidak Tahu'),
        jarakKm: z.string().trim().max(12).optional().default(''),
        riwayatPenyakit: z.string().trim().max(200).optional().default('Tidak Ada'),
        alergi: z.string().trim().max(200).optional().default('Tidak Ada'),
        kebutuhanKhusus: z.union([z.array(z.string().trim()), z.string().trim()]).optional().default('Tidak Ada'),
        alatBantu: z.string().trim().max(160).optional().default('Tidak Ada'),
        terapiRutin: z.string().trim().max(160).optional().default('Tidak Ada'),
        catatanGuru: z.string().trim().max(500).optional().default(''),
        hafalanJuz: z.string().trim().max(10).optional().default('0'),
        rincianHafalan: z.string().trim().max(240).optional().default(''),
        kemampuanBacaQuran: z.string().trim().max(80).optional().default('Lancar'),
      })
      .optional()
      .default({
        tinggiBadan: '',
        beratBadan: '',
        lingkarKepala: '',
        golonganDarah: 'Tidak Tahu',
        jarakKm: '',
        riwayatPenyakit: 'Tidak Ada',
        alergi: 'Tidak Ada',
        kebutuhanKhusus: 'Tidak Ada',
        alatBantu: 'Tidak Ada',
        terapiRutin: 'Tidak Ada',
        catatanGuru: '',
        hafalanJuz: '0',
        rincianHafalan: '',
        kemampuanBacaQuran: 'Lancar',
      }),
    ayah: z
      .object({
        nama: z.string().trim().max(160).optional().default(''),
        nik: optionalDigitString(16, 'NIK Ayah').optional().default(''),
        tempatLahir: z.string().trim().max(100).optional().default(''),
        tanggalLahir: z.string().trim().max(20).optional().default(''),
        pendidikan: z.string().trim().max(60).optional().default(''),
        pekerjaan: z.string().trim().max(80).optional().default(''),
        penghasilan: z.string().trim().max(60).optional().default(''),
        noHp: z.string().trim().max(30).optional().default(''),
        status: z.string().trim().max(40).optional().default('Masih Hidup'),
      })
      .optional()
      .default({
        nama: '',
        nik: '',
        tempatLahir: '',
        tanggalLahir: '',
        pendidikan: '',
        pekerjaan: '',
        penghasilan: '',
        noHp: '',
        status: 'Masih Hidup',
      }),
    ibu: z
      .object({
        nama: z.string().trim().max(160).optional().default(''),
        nik: optionalDigitString(16, 'NIK Ibu').optional().default(''),
        tempatLahir: z.string().trim().max(100).optional().default(''),
        tanggalLahir: z.string().trim().max(20).optional().default(''),
        pendidikan: z.string().trim().max(60).optional().default(''),
        pekerjaan: z.string().trim().max(80).optional().default(''),
        penghasilan: z.string().trim().max(60).optional().default(''),
        noHp: z.string().trim().max(30).optional().default(''),
        status: z.string().trim().max(40).optional().default('Masih Hidup'),
      })
      .optional()
      .default({
        nama: '',
        nik: '',
        tempatLahir: '',
        tanggalLahir: '',
        pendidikan: '',
        pekerjaan: '',
        penghasilan: '',
        noHp: '',
        status: 'Masih Hidup',
      }),
    wali: z
      .object({
        nama: z.string().trim().max(160).optional().default(''),
        hubungan: z.string().trim().max(80).optional().default(''),
        pekerjaan: z.string().trim().max(80).optional().default(''),
        noHp: z.string().trim().max(30).optional().default(''),
      })
      .optional()
      .default({
        nama: '',
        hubungan: '',
        pekerjaan: '',
        noHp: '',
      }),
    pembayaran: z.object({
      metode: z.enum(['TRANSFER_BANK', 'BAYAR_TUNAI_SEKOLAH'], {
        message: 'Pilih metode pembayaran pendaftaran.',
      }),
      nominalRp: z.coerce.number().int().min(0).optional().default(0),
      bankPengirim: z.string().trim().max(100).optional().default(''),
      namaPengirim: z.string().trim().max(120).optional().default(''),
      tanggalBayar: z.string().trim().max(20).optional().default(''),
      keteranganTunai: z.string().trim().max(300).optional().default(''),
    }),
    pernyataan: z.object({
      agreed: z.literal(true, {
        message: 'Pernyataan keabsahan data wajib disetujui.',
      }),
      tempat: z.string().trim().max(80).optional().default(''),
    }),
  })
  .superRefine((data, ctx) => {
    const parentName =
      data.ayah?.nama?.trim() || data.ibu?.nama?.trim() || data.wali?.nama?.trim() || '';
    if (parentName.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ayah', 'nama'],
        message: 'Nama orang tua (Ayah/Ibu/Wali) wajib diisi minimal 2 karakter.',
      });
    }

    const rawPhone =
      data.siswa.noHpWa ||
      data.ayah?.noHp ||
      data.ibu?.noHp ||
      data.wali?.noHp ||
      '';
    const normalizedWa = normalizeIdPhone(rawPhone);
    if (normalizedWa.length < 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['siswa', 'noHpWa'],
        message: 'Nomor HP/WA aktif orang tua/wali wajib diisi (minimal 8 digit).',
      });
    }

    if (data.pembayaran.metode === 'BAYAR_TUNAI_SEKOLAH' && !data.pembayaran.keteranganTunai.trim()) {
      data.pembayaran.keteranganTunai = 'Akan dibayar tunai di Kantor TU Sekolah';
    }
  });

export type SpmbSubmitPayload = z.infer<typeof spmbSubmitSchema>;

export const spmbUpdateProfileSchema = z.object({
  registration_no: z.string().trim().min(5),
  verification_code: z.string().trim().optional().default(''),
  qr_verify_token: z.string().trim().optional().default(''),
  updates: z.object({
    nickname: z.string().trim().max(80).optional(),
    gender: z.enum(['Laki-laki', 'Perempuan']).optional(),
    birth_place: z.string().trim().max(120).optional(),
    birth_date: z
      .string()
      .trim()
      .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), {
        message: 'Format tanggal lahir wajib YYYY-MM-DD.',
      })
      .nullable()
      .optional(),
    nisn: optionalDigitString(10, 'NISN').optional(),
    student_nik: optionalDigitString(16, 'NIK Calon Murid').optional(),
    family_card_no: optionalDigitString(16, 'Nomor KK').optional(),
    birth_cert_no: z.string().trim().max(80).optional(),
    child_order: z.union([z.coerce.number().int().min(1).max(30), z.null()]).optional(),
    siblings_count: z.union([z.coerce.number().int().min(0).max(30), z.null()]).optional(),
    family_status: z.string().trim().max(60).optional(),
    address_street: z.string().trim().max(240).optional(),
    address_rt: z.string().trim().max(10).optional(),
    address_rw: z.string().trim().max(10).optional(),
    address_village: z.string().trim().max(100).optional(),
    address_district: z.string().trim().max(100).optional(),
    address_regency: z.string().trim().max(100).optional(),
    address_province: z.string().trim().max(100).optional(),
    postal_code: z.string().trim().max(12).optional(),
    living_with: z.string().trim().max(60).optional(),
    transport_mode: z.string().trim().max(80).optional(),
    applicant_email: z
      .string()
      .trim()
      .max(120)
      .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
        message: 'Format email tidak valid.',
      })
      .optional(),
    social_aid_info: z.string().trim().max(100).optional(),
    prev_school_name: z.string().trim().max(160).optional(),
    prev_school_status: z.string().trim().max(40).optional(),
    prev_school_npsn: optionalDigitString(8, 'NPSN Sekolah Asal').optional(),
    prev_school_address: z.string().trim().max(240).optional(),
    prev_school_level: z.string().trim().max(40).optional(),
    graduation_year: z.string().trim().max(10).optional(),
    diploma_serial_no: z.string().trim().max(80).optional(),
    height_cm: z.union([z.coerce.number().min(30).max(250), z.null()]).optional(),
    weight_kg: z.union([z.coerce.number().min(5).max(250), z.null()]).optional(),
    head_circumference_cm: z.union([z.coerce.number().min(20).max(100), z.null()]).optional(),
    blood_type: z.string().trim().max(20).optional(),
    home_distance_km: z.union([z.coerce.number().min(0).max(500), z.null()]).optional(),
    medical_history: z.string().trim().max(200).optional(),
    allergies: z.string().trim().max(200).optional(),
    special_needs: z.string().trim().max(500).optional(),
    assistive_devices: z.string().trim().max(160).optional(),
    routine_therapy: z.string().trim().max(160).optional(),
    homeroom_notes: z.string().trim().max(500).optional(),
    hafalan_juz: z.union([z.coerce.number().min(0).max(30), z.null()]).optional(),
    hafalan_details: z.string().trim().max(240).optional(),
    quran_reading_level: z.string().trim().max(80).optional(),
    father_name: z.string().trim().max(160).optional(),
    father_nik: optionalDigitString(16, 'NIK Ayah').optional(),
    father_birth_place: z.string().trim().max(100).optional(),
    father_birth_date: z.string().trim().max(20).nullable().optional(),
    father_education: z.string().trim().max(60).optional(),
    father_occupation: z.string().trim().max(80).optional(),
    father_income: z.string().trim().max(60).optional(),
    father_phone: z.string().trim().max(30).optional(),
    father_status: z.string().trim().max(40).optional(),
    mother_name: z.string().trim().max(160).optional(),
    mother_nik: optionalDigitString(16, 'NIK Ibu').optional(),
    mother_birth_place: z.string().trim().max(100).optional(),
    mother_birth_date: z.string().trim().max(20).nullable().optional(),
    mother_education: z.string().trim().max(60).optional(),
    mother_occupation: z.string().trim().max(80).optional(),
    mother_income: z.string().trim().max(60).optional(),
    mother_phone: z.string().trim().max(30).optional(),
    mother_status: z.string().trim().max(40).optional(),
    has_guardian: z.boolean().optional(),
    guardian_name: z.string().trim().max(160).optional(),
    guardian_relation: z.string().trim().max(80).optional(),
    guardian_occupation: z.string().trim().max(80).optional(),
    guardian_phone: z.string().trim().max(30).optional(),
  }),
});
