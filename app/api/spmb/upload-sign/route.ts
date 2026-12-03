import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { requireCommitteeSession } from '@/lib/spmb/auth';
import { resolveVerifiedParentRegistrant } from '@/lib/spmb/bundle-server';
import {
  SPMB_BUCKET,
  SPMB_MAX_FILE_BYTES,
  buildFolderPrefix,
  buildVersionedObjectPath,
  resolveAllowedMime,
  type SpmbUploadKind,
} from '@/lib/spmb/storage';

const uploadSignSchema = z.object({
  registrant_id: z.string().uuid().optional(),
  qr_verify_token: z.string().trim().optional(),
  registration_no: z.string().trim().optional(),
  verification_code: z.string().trim().optional(),
  upload_kind: z.enum([
    'PAS_FOTO_3X4',
    'AKTA_KELAHIRAN',
    'KARTU_KELUARGA',
    'KTP_ORTU_WALI',
    'SKL_IJAZAH',
    'SERTIFIKAT_PRESTASI',
    'BUKTI_TRANSFER',
    'TTD_ORTU',
    'TTD_SISWA',
    'FORMULIR_F4',
  ]),
  mime_type: z.string().trim().min(1),
  size_bytes: z.number().int().positive().max(SPMB_MAX_FILE_BYTES, 'Ukuran file maksimal 4 MB.'),
  sha256_hash: z.string().trim().optional().default(''),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = uploadSignSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          message: parsed.error.issues[0]?.message || 'Permintaan tanda tangan unggahan tidak valid.',
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const allowedMime = resolveAllowedMime(input.mime_type);
    if (!allowedMime) {
      return NextResponse.json(
        { ok: false, message: 'Tipe file hanya mendukung JPG, PNG, WebP, atau PDF.' },
        { status: 400 }
      );
    }

    if (input.upload_kind === 'FORMULIR_F4' && allowedMime !== 'application/pdf') {
      return NextResponse.json(
        { ok: false, message: 'Arsip formulir F4 harus berformat PDF.' },
        { status: 400 }
      );
    }

    if (
      (input.upload_kind === 'TTD_ORTU' || input.upload_kind === 'TTD_SISWA') &&
      (allowedMime !== 'image/png' || input.size_bytes > 524_288)
    ) {
      return NextResponse.json(
        { ok: false, message: 'Tanda tangan digital harus berformat PNG maksimal 512 KB.' },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    let registrant = await resolveVerifiedParentRegistrant(admin, {
      registrant_id: input.registrant_id,
      qr_verify_token: input.qr_verify_token,
      registration_no: input.registration_no,
      verification_code: input.verification_code,
    });

    if (!registrant && input.registrant_id) {
      const auth = await requireCommitteeSession(['ADMIN', 'PELAYANAN', 'BENDAHARA']);
      if (auth.ok) {
        const { data } = await admin
          .from('spmb_registrants')
          .select('*')
          .eq('id', input.registrant_id)
          .maybeSingle();
        if (data) registrant = data;
      }
    }

    if (!registrant) {
      return NextResponse.json(
        { ok: false, message: 'Otorisasi unggahan berkas ditolak atau data pendaftar tidak cocok.' },
        { status: 403 }
      );
    }

    if (input.upload_kind === 'BUKTI_TRANSFER' && input.sha256_hash) {
      const { data: dupPay } = await admin
        .from('spmb_payments')
        .select('registrant_id')
        .eq('academic_year_id', registrant.academic_year_id)
        .eq('method', 'TRANSFER_BANK')
        .eq('sha256_hash', input.sha256_hash)
        .neq('registrant_id', registrant.id)
        .limit(1)
        .maybeSingle();

      if (dupPay) {
        return NextResponse.json(
          {
            ok: false,
            message:
              'Bukti transfer ini sudah pernah dipakai pendaftar lain pada tahun ajaran berjalan.',
          },
          { status: 409 }
        );
      }
    }

    let nextVersion = 1;
    if (input.upload_kind === 'BUKTI_TRANSFER') {
      const { data: payRow } = await admin
        .from('spmb_payments')
        .select('version')
        .eq('registrant_id', registrant.id)
        .maybeSingle();
      nextVersion = (payRow?.version || 0) + 1;
    } else if (input.upload_kind === 'FORMULIR_F4') {
      const m = /__v(\d+)\./.exec(registrant.pdf_formulir_object_path || '');
      nextVersion = m ? Number(m[1]) + 1 : registrant.pdf_formulir_object_path ? 2 : 1;
    } else if (input.upload_kind === 'TTD_ORTU') {
      const m = /__v(\d+)\./.exec(registrant.ttd_ortu_object_path || '');
      nextVersion = m ? Number(m[1]) + 1 : registrant.ttd_ortu_object_path ? 2 : 1;
    } else if (input.upload_kind === 'TTD_SISWA') {
      const m = /__v(\d+)\./.exec(registrant.ttd_siswa_object_path || '');
      nextVersion = m ? Number(m[1]) + 1 : registrant.ttd_siswa_object_path ? 2 : 1;
    } else {
      const { data: fileRow } = await admin
        .from('spmb_registrant_files')
        .select('version')
        .eq('registrant_id', registrant.id)
        .eq('doc_key', input.upload_kind)
        .maybeSingle();
      nextVersion = (fileRow?.version || 0) + 1;
    }

    let folderPrefix = registrant.storage_folder_prefix;
    if (!folderPrefix) {
      const { data: yearRow } = await admin
        .from('spmb_academic_years')
        .select('code')
        .eq('id', registrant.academic_year_id)
        .maybeSingle();
      folderPrefix = buildFolderPrefix(
        yearRow?.code || '2027/2028',
        registrant.registration_no,
        registrant.full_name
      );
    }

    const { objectPath, fileName, standardCode } = buildVersionedObjectPath(
      folderPrefix,
      input.upload_kind as SpmbUploadKind,
      nextVersion,
      allowedMime
    );

    const { data: signedData, error: signedErr } = await admin.storage
      .from(SPMB_BUCKET)
      .createSignedUploadUrl(objectPath, { upsert: false });

    if (signedErr || !signedData) {
      console.error('[spmb/upload-sign] createSignedUploadUrl error:', signedErr);
      return NextResponse.json(
        { ok: false, message: 'Gagal membuat tautan unggahan privat ke Storage.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      registrant_id: registrant.id,
      object_path: signedData.path || objectPath,
      token: signedData.token,
      signed_url: signedData.signedUrl,
      file_name: fileName,
      standard_code: standardCode,
      version: nextVersion,
      mime_type: allowedMime,
    });
  } catch (err) {
    console.error('[spmb/upload-sign] fatal error:', err);
    return NextResponse.json(
      { ok: false, message: 'Terjadi gangguan saat menyiapkan unggahan berkas.' },
      { status: 500 }
    );
  }
}
