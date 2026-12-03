import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  mergeSchoolSettings,
  normalizeWavesWithWita,
  verifyParentCodeMatch,
  type AcademicYearRow,
  type SpmbAuditLogRow,
  type SpmbPaymentRow,
  type SpmbRegistrantBundle,
  type SpmbRegistrantFileRow,
  type SpmbRegistrantRow,
  type WaveStatus,
  type WaveSummary,
} from '@/lib/spmb/constants';
import { SPMB_BUCKET, SPMB_SIGNED_URL_TTL_SEC } from '@/lib/spmb/storage';

const RPC_ERROR_MAP: Record<string, { status: number; message: string }> = {
  TAHUN_AJARAN_AKTIF_TIDAK_DITEMUKAN: {
    status: 400,
    message: 'Tahun ajaran aktif belum tersedia di sistem.',
  },
  GELOMBANG_WAJIB_DIPILIH: {
    status: 400,
    message: 'Pilih gelombang pendaftaran terlebih dahulu.',
  },
  GELOMBANG_TIDAK_AKTIF_ATAU_DITUTUP: {
    status: 400,
    message: 'Gelombang pendaftaran yang dipilih sudah ditutup atau belum dibuka.',
  },
  GELOMBANG_BELUM_DIBUKA: {
    status: 400,
    message: 'Gelombang pendaftaran yang dipilih belum memasuki tanggal pembukaan (waktu WITA).',
  },
  GELOMBANG_SUDAH_BERAKHIR: {
    status: 400,
    message: 'Masa pendaftaran gelombang yang dipilih sudah berakhir (waktu WITA).',
  },
  KUOTA_TAHUNAN_PENUH: {
    status: 409,
    message: 'Kuota total penerimaan murid baru tahun ajaran ini telah penuh. Hubungi panitia via WhatsApp.',
  },
  KUOTA_GELOMBANG_PENUH: {
    status: 409,
    message: 'Kuota gelombang pendaftaran ini sudah penuh. Hubungi panitia pelayanan melalui WhatsApp.',
  },
  NAMA_LENGKAP_ANAK_WAJIB: {
    status: 400,
    message: 'Nama lengkap anak wajib diisi minimal 2 karakter.',
  },
  JENIS_KELAMIN_WAJIB: {
    status: 400,
    message: 'Jenis kelamin calon murid wajib dipilih.',
  },
  NAMA_ORTU_WAJIB: {
    status: 400,
    message: 'Nama orang tua (Ayah/Ibu/Wali) wajib diisi minimal 2 karakter.',
  },
  ASAL_SEKOLAH_WAJIB: {
    status: 400,
    message: 'Asal sekolah (SD/MI) wajib diisi minimal 2 karakter.',
  },
  NOMOR_WA_AKTIF_WAJIB: {
    status: 400,
    message: 'Nomor HP/WA aktif orang tua/wali minimal 8 digit angka.',
  },
  NIK_SUDAH_TERDAFTAR_TAHUN_INI: {
    status: 409,
    message: 'NIK calon murid tersebut sudah terdaftar pada tahun ajaran berjalan.',
  },
  PERNYATAAN_WAJIB_DISETUJUI: {
    status: 400,
    message: 'Persetujuan pernyataan keabsahan data wajib dicentang.',
  },
  OPSI_BAYAR_TUNAI_DINONAKTIFKAN: {
    status: 400,
    message: 'Pembayaran tunai di sekolah sedang dinonaktifkan oleh panitia.',
  },
  KETERANGAN_BAYAR_TUNAI_WAJIB: {
    status: 400,
    message: 'Rencana atau keterangan bayar tunai di sekolah wajib diisi minimal 5 karakter.',
  },
  BUKTI_TRANSFER_DUPLIKAT: {
    status: 409,
    message:
      'File bukti transfer ini sudah pernah digunakan oleh pendaftar lain. Unggah bukti transaksi asli milik Anda.',
  },
  PEMBAYARAN_SUDAH_LUNAS: {
    status: 409,
    message: 'Pembayaran sudah berstatus lunas sehingga metode bayar tidak dapat diubah.',
  },
  TAHUN_AJARAN_SUDAH_ADA: {
    status: 409,
    message: 'Kode tahun ajaran baru sudah terdaftar sebelumnya.',
  },
};

export function mapRpcError(error: { message?: string } | null | undefined): {
  status: number;
  message: string;
} {
  const raw = String(error?.message || '').trim();
  for (const [code, mapped] of Object.entries(RPC_ERROR_MAP)) {
    if (raw.includes(code)) return mapped;
  }
  return {
    status: 500,
    message: raw || 'Terjadi kesalahan saat memproses data SPMB.',
  };
}

export async function fetchNormalizedWavesForYear(
  admin: SupabaseClient,
  academicYearId: string | null,
  kuotaTotalSpmb?: number
): Promise<{ waves: WaveSummary[]; errorMessage: string | null }> {
  let targetYearId = academicYearId;
  let quotaCap = kuotaTotalSpmb ?? 0;

  if (!targetYearId) {
    const active = await fetchActiveAcademicYear(admin);
    if (!active) return { waves: [], errorMessage: null };
    targetYearId = active.id;
    quotaCap = active.school_settings.kuota_total_spmb || 0;
  } else if (kuotaTotalSpmb === undefined) {
    const { data: yearRow } = await admin
      .from('spmb_academic_years')
      .select('school_settings')
      .eq('id', targetYearId)
      .maybeSingle();
    if (yearRow?.school_settings) {
      quotaCap = mergeSchoolSettings(yearRow.school_settings).kuota_total_spmb || 0;
    }
  }

  const [{ data: wavesRaw, error: wavesErr }, { data: rawRows }] = await Promise.all([
    admin.rpc('spmb_rpc_waves_summary', { p_academic_year_id: targetYearId }),
    admin
      .from('spmb_admission_waves')
      .select('id, status')
      .eq('academic_year_id', targetYearId),
  ]);

  if (wavesErr) {
    return { waves: [], errorMessage: wavesErr.message };
  }

  const rawStatusMap = new Map<string, WaveStatus>();
  ((rawRows || []) as Array<{ id: string; status: WaveStatus }>).forEach((row) => {
    if (row?.id && row?.status) {
      rawStatusMap.set(row.id, row.status);
    }
  });

  const normalized = normalizeWavesWithWita(
    ((wavesRaw || []) as WaveSummary[]).filter(Boolean),
    quotaCap,
    rawStatusMap
  );

  return { waves: normalized, errorMessage: null };
}

export async function fetchActiveAcademicYear(admin: SupabaseClient): Promise<AcademicYearRow | null> {
  const { data, error } = await admin
    .from('spmb_academic_years')
    .select('*')
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  const row = data as AcademicYearRow;
  return {
    ...row,
    school_settings: mergeSchoolSettings(row.school_settings),
  };
}

async function createSafeSignedUrl(admin: SupabaseClient, objectPath: string): Promise<string | null> {
  if (!objectPath) return null;
  const { data, error } = await admin.storage
    .from(SPMB_BUCKET)
    .createSignedUrl(objectPath, SPMB_SIGNED_URL_TTL_SEC);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function buildRegistrantBundle(
  admin: SupabaseClient,
  registrantId: string,
  options: { includeAuditLogs?: boolean; includeSignedUrls?: boolean } = {}
): Promise<SpmbRegistrantBundle | null> {
  const includeSignedUrls = options.includeSignedUrls !== false;

  const { data: regRaw, error: regErr } = await admin
    .from('spmb_registrants')
    .select('*')
    .eq('id', registrantId)
    .maybeSingle();

  if (regErr || !regRaw) return null;
  const registrant = regRaw as SpmbRegistrantRow;

  const [{ data: yearRaw }, { data: waveRaw }, { data: filesRaw }, { data: payRaw }, logsResult] =
    await Promise.all([
      admin.from('spmb_academic_years').select('*').eq('id', registrant.academic_year_id).maybeSingle(),
      admin.from('spmb_admission_waves').select('id, code, name').eq('id', registrant.wave_id).maybeSingle(),
      admin
        .from('spmb_registrant_files')
        .select('*')
        .eq('registrant_id', registrant.id)
        .order('standard_code', { ascending: true }),
      admin.from('spmb_payments').select('*').eq('registrant_id', registrant.id).maybeSingle(),
      options.includeAuditLogs
        ? admin
            .from('spmb_audit_logs')
            .select('*')
            .eq('registrant_id', registrant.id)
            .order('created_at', { ascending: false })
            .limit(100)
        : Promise.resolve({ data: null }),
    ]);

  const files = ((filesRaw || []) as SpmbRegistrantFileRow[]);
  const payment = (payRaw as SpmbPaymentRow | null) || null;

  const signedFiles = includeSignedUrls
    ? await Promise.all(
        files.map(async (f) => ({
          ...f,
          signedUrl: f.object_path ? await createSafeSignedUrl(admin, f.object_path) : null,
        }))
      )
    : files;

  const signedPayment =
    payment && includeSignedUrls && payment.object_path
      ? { ...payment, signedUrl: await createSafeSignedUrl(admin, payment.object_path) }
      : payment;

  const [pdfSignedUrl, ttdOrtuSignedUrl, ttdSiswaSignedUrl, ttdVerifikatorSignedUrl] =
    includeSignedUrls
      ? await Promise.all([
          registrant.pdf_formulir_object_path
            ? createSafeSignedUrl(admin, registrant.pdf_formulir_object_path)
            : Promise.resolve(null),
          registrant.ttd_ortu_object_path
            ? createSafeSignedUrl(admin, registrant.ttd_ortu_object_path)
            : Promise.resolve(null),
          registrant.ttd_siswa_object_path
            ? createSafeSignedUrl(admin, registrant.ttd_siswa_object_path)
            : Promise.resolve(null),
          registrant.ttd_verifikator_object_path
            ? createSafeSignedUrl(admin, registrant.ttd_verifikator_object_path)
            : Promise.resolve(null),
        ])
      : [null, null, null, null];

  const yr = (yearRaw as AcademicYearRow | null) || null;

  return {
    registrant,
    academicYear: {
      id: yr?.id || registrant.academic_year_id,
      code: yr?.code || '2027/2028',
      prefix_year: yr?.prefix_year || '2027',
      label: yr?.label || 'Tahun Ajaran 2027/2028',
      school_settings: mergeSchoolSettings(yr?.school_settings),
    },
    wave: {
      id: waveRaw?.id || registrant.wave_id,
      code: waveRaw?.code || '-',
      name: waveRaw?.name || '-',
    },
    files: signedFiles,
    payment: signedPayment,
    pdfSignedUrl,
    signedSignatures: {
      ortuUrl: ttdOrtuSignedUrl,
      siswaUrl: ttdSiswaSignedUrl,
      verifikatorUrl: ttdVerifikatorSignedUrl,
    },
    auditLogs: options.includeAuditLogs ? ((logsResult.data || []) as SpmbAuditLogRow[]) : undefined,
  };
}

/**
 * Verifies parent ownership of a registration before signing Storage uploads or updating profiles.
 */
export async function resolveVerifiedParentRegistrant(
  admin: SupabaseClient,
  auth: {
    registrant_id?: string;
    qr_verify_token?: string;
    registration_no?: string;
    verification_code?: string;
  }
): Promise<SpmbRegistrantRow | null> {
  if (auth.qr_verify_token) {
    let query = admin
      .from('spmb_registrants')
      .select('*')
      .eq('qr_verify_token', auth.qr_verify_token.trim());
    if (auth.registrant_id) {
      query = query.eq('id', auth.registrant_id.trim());
    }
    const { data } = await query.maybeSingle();
    if (data) return data as SpmbRegistrantRow;
  }

  if (auth.registration_no && auth.verification_code) {
    const cleanNo = auth.registration_no.trim().toUpperCase();
    const { data } = await admin
      .from('spmb_registrants')
      .select('*')
      .eq('registration_no', cleanNo)
      .maybeSingle();

    if (data && (!auth.registrant_id || data.id === auth.registrant_id)) {
      const reg = data as SpmbRegistrantRow;
      if (verifyParentCodeMatch(reg, auth.verification_code)) {
        return reg;
      }
    }
  }

  return null;
}
