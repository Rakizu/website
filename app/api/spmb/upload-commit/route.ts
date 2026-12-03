import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { requireCommitteeSession } from '@/lib/spmb/auth';
import { computeRequestIpHash } from '@/lib/spmb/ip-hash';
import { mapRpcError, resolveVerifiedParentRegistrant } from '@/lib/spmb/bundle-server';
import {
  SPMB_BUCKET,
  SPMB_MAX_FILE_BYTES,
  resolveAllowedMime,
  verifyFileMagicBytes,
} from '@/lib/spmb/storage';

const uploadCommitSchema = z.object({
  registrant_id: z.string().uuid(),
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
  object_path: z.string().trim().min(5),
  file_name: z.string().trim().min(3),
  mime_type: z.string().trim().min(3),
  size_bytes: z.number().int().positive().max(SPMB_MAX_FILE_BYTES),
  sha256_hash: z.string().trim().min(16),
  payment_meta: z
    .object({
      sender_bank: z.string().trim().max(100).optional().default(''),
      sender_name: z.string().trim().max(120).optional().default(''),
      payment_date: z.string().trim().max(20).optional().default(''),
      amount_rp: z.coerce.number().int().min(0).optional().default(0),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = uploadCommitSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message || 'Payload konfirmasi unggahan tidak valid.' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const allowedMime = resolveAllowedMime(input.mime_type);
    if (!allowedMime) {
      return NextResponse.json({ ok: false, message: 'Tipe berkas tidak diizinkan.' }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    let actorType: 'parent' | 'committee' = 'parent';
    let actorId = '';

    let registrant = await resolveVerifiedParentRegistrant(admin, {
      registrant_id: input.registrant_id,
      qr_verify_token: input.qr_verify_token,
      registration_no: input.registration_no,
      verification_code: input.verification_code,
    });
    if (registrant) {
      actorId = registrant.registration_no;
    } else {
      const auth = await requireCommitteeSession(['ADMIN', 'PELAYANAN', 'BENDAHARA']);
      if (auth.ok) {
        const { data } = await admin
          .from('spmb_registrants')
          .select('*')
          .eq('id', input.registrant_id)
          .maybeSingle();
        if (data) {
          registrant = data;
          actorType = 'committee';
          actorId = auth.profile.full_name || auth.email || auth.userId;
        }
      }
    }

    if (!registrant) {
      return NextResponse.json(
        { ok: false, message: 'Otorisasi konfirmasi unggahan ditolak.' },
        { status: 403 }
      );
    }

    if (
      registrant.storage_folder_prefix &&
      !input.object_path.startsWith(`${registrant.storage_folder_prefix}/`)
    ) {
      return NextResponse.json(
        { ok: false, message: 'Path objek Storage tidak sesuai dengan folder pendaftar.' },
        { status: 400 }
      );
    }

    // Verify stored object genuinely exists inside spmb-private and matches magic bytes + size limit.
    const { data: blobData, error: dlErr } = await admin.storage
      .from(SPMB_BUCKET)
      .download(input.object_path);

    if (dlErr || !blobData) {
      return NextResponse.json(
        { ok: false, message: 'Objek file belum ditemukan di bucket privat Storage.' },
        { status: 400 }
      );
    }

    const arrayBuf = await blobData.arrayBuffer();
    const bytes = new Uint8Array(arrayBuf);
    if (bytes.byteLength === 0 || bytes.byteLength > SPMB_MAX_FILE_BYTES) {
      return NextResponse.json(
        { ok: false, message: 'Ukuran objek di Storage kosong atau melebihi 4 MB.' },
        { status: 400 }
      );
    }

    if (!verifyFileMagicBytes(bytes, allowedMime)) {
      await admin.storage.from(SPMB_BUCKET).remove([input.object_path]);
      return NextResponse.json(
        { ok: false, message: 'Header file biner tidak sesuai dengan tipe MIME yang diizinkan.' },
        { status: 400 }
      );
    }

    const serverSha256 = crypto.createHash('sha256').update(bytes).digest('hex');
    const correlationId = crypto.randomUUID();
    const ipHash = computeRequestIpHash(request);

    if (input.upload_kind === 'FORMULIR_F4') {
      await admin
        .from('spmb_registrants')
        .update({ pdf_formulir_object_path: input.object_path })
        .eq('id', registrant.id);

      await admin.from('spmb_audit_logs').insert({
        academic_year_id: registrant.academic_year_id,
        registrant_id: registrant.id,
        correlation_id: correlationId,
        actor_type: actorType,
        actor_id: actorId,
        action: 'PDF_F4_ARCHIVED',
        new_state: { object_path: input.object_path, size_bytes: bytes.byteLength, sha256_hash: serverSha256 },
        ip_hash: ipHash,
      });

      return NextResponse.json({ ok: true, object_path: input.object_path });
    }

    if (input.upload_kind === 'TTD_ORTU' || input.upload_kind === 'TTD_SISWA') {
      if (allowedMime !== 'image/png' || bytes.byteLength > 524_288) {
        await admin.storage.from(SPMB_BUCKET).remove([input.object_path]);
        return NextResponse.json(
          { ok: false, message: 'Tanda tangan digital harus berformat PNG maksimal 512 KB.' },
          { status: 400 }
        );
      }

      const updatePatch =
        input.upload_kind === 'TTD_ORTU'
          ? { ttd_ortu_object_path: input.object_path }
          : { ttd_siswa_object_path: input.object_path };

      const { error: sigErr } = await admin
        .from('spmb_registrants')
        .update(updatePatch)
        .eq('id', registrant.id);

      if (sigErr) {
        await admin.storage.from(SPMB_BUCKET).remove([input.object_path]);
        return NextResponse.json({ ok: false, message: sigErr.message }, { status: 400 });
      }

      await admin.from('spmb_audit_logs').insert({
        academic_year_id: registrant.academic_year_id,
        registrant_id: registrant.id,
        correlation_id: correlationId,
        actor_type: actorType,
        actor_id: actorId,
        action: 'SIGNATURE_UPLOADED',
        new_state: {
          upload_kind: input.upload_kind,
          object_path: input.object_path,
          size_bytes: bytes.byteLength,
          sha256_hash: serverSha256,
        },
        ip_hash: ipHash,
      });

      return NextResponse.json({ ok: true, object_path: input.object_path });
    }

    if (input.upload_kind === 'BUKTI_TRANSFER') {
      const meta = input.payment_meta || {
        sender_bank: '',
        sender_name: '',
        payment_date: '',
        amount_rp: 0,
      };
      const { data: rpcData, error: rpcErr } = await admin.rpc('spmb_rpc_record_payment_upload', {
        p_registrant_id: registrant.id,
        p_sender_bank: meta.sender_bank || '',
        p_sender_name: meta.sender_name || '',
        p_payment_date: meta.payment_date || new Date().toISOString().slice(0, 10),
        p_amount_rp: meta.amount_rp || 0,
        p_object_path: input.object_path,
        p_file_name: input.file_name,
        p_mime_type: allowedMime,
        p_size_bytes: bytes.byteLength,
        p_sha256_hash: serverSha256,
        p_actor_type: actorType,
        p_actor_id: actorId,
        p_correlation_id: correlationId,
        p_ip_hash: ipHash,
      });

      if (rpcErr) {
        await admin.storage.from(SPMB_BUCKET).remove([input.object_path]);
        const mapped = mapRpcError(rpcErr);
        return NextResponse.json({ ok: false, message: mapped.message }, { status: mapped.status });
      }

      return NextResponse.json(rpcData);
    }

    const { data: fileRpcData, error: fileRpcErr } = await admin.rpc('spmb_rpc_record_file_upload', {
      p_registrant_id: registrant.id,
      p_doc_key: input.upload_kind,
      p_object_path: input.object_path,
      p_file_name: input.file_name,
      p_mime_type: allowedMime,
      p_size_bytes: bytes.byteLength,
      p_sha256_hash: serverSha256,
      p_actor_type: actorType,
      p_actor_id: actorId,
      p_correlation_id: correlationId,
      p_ip_hash: ipHash,
    });

    if (fileRpcErr) {
      const mapped = mapRpcError(fileRpcErr);
      return NextResponse.json({ ok: false, message: mapped.message }, { status: mapped.status });
    }

    return NextResponse.json(fileRpcData);
  } catch (err) {
    console.error('[spmb/upload-commit] error:', err);
    return NextResponse.json(
      { ok: false, message: 'Gagal memverifikasi hasil unggahan berkas.' },
      { status: 500 }
    );
  }
}
