import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { requireCommitteeSession } from '@/lib/spmb/auth';
import { computeRequestIpHash } from '@/lib/spmb/ip-hash';
import { buildRegistrantBundle, mapRpcError } from '@/lib/spmb/bundle-server';

const verifySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('registrant'),
    registrant_id: z.string().uuid(),
    new_status: z.enum([
      'MENUNGGU_VERIFIKASI',
      'PERLU_REVISI',
      'TERVERIFIKASI',
      'DITERIMA',
      'DITOLAK',
      'MENGUNDURKAN_DIRI',
    ]),
    committee_notes: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('file'),
    registrant_id: z.string().uuid(),
    doc_key: z.enum([
      'PAS_FOTO_3X4',
      'AKTA_KELAHIRAN',
      'KARTU_KELUARGA',
      'KTP_ORTU_WALI',
      'SKL_IJAZAH',
      'SERTIFIKAT_PRESTASI',
    ]),
    revision_status: z.enum(['BELUM_ADA', 'MENUNGGU_CEK', 'VALID', 'PERLU_UNGGAH_ULANG']),
    notes: z.string().trim().max(300).optional().default(''),
  }),
  z.object({
    action: z.literal('payment'),
    registrant_id: z.string().uuid(),
    verification_status: z.enum([
      'MENUNGGU_VERIFIKASI',
      'BAYAR_TUNAI_BELUM_LUNAS',
      'TERVERIFIKASI_LUNAS',
      'DITOLAK',
    ]),
    amount_rp: z.coerce.number().int().min(0).nullable().optional().default(null),
    treasurer_notes: z.string().trim().max(400).optional().default(''),
  }),
]);

export async function POST(request: NextRequest) {
  const rawBody = await request.json().catch(() => null);
  const parsed = verifySchema.safeParse(rawBody);

  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, message: parsed.error.issues[0]?.message || 'Permintaan verifikasi tidak valid.' },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const requiredRoles =
    input.action === 'payment'
      ? (['ADMIN', 'BENDAHARA'] as const)
      : (['ADMIN', 'PELAYANAN'] as const);

  const auth = await requireCommitteeSession([...requiredRoles]);
  if (!auth.ok) return auth.response;

  const admin = getSupabaseAdmin();
  const correlationId = crypto.randomUUID();
  const ipHash = computeRequestIpHash(request);

  try {
    if (input.action === 'registrant') {
      const { data, error } = await admin.rpc('spmb_rpc_committee_verify_registrant', {
        p_registrant_id: input.registrant_id,
        p_new_status: input.new_status,
        p_committee_notes: input.committee_notes,
        p_verifier_user_id: auth.userId,
        p_verifier_name: auth.profile.full_name,
        p_correlation_id: correlationId,
        p_ip_hash: ipHash,
      });
      if (error) {
        const mapped = mapRpcError(error);
        return NextResponse.json({ ok: false, message: mapped.message }, { status: mapped.status });
      }
      const bundle = await buildRegistrantBundle(admin, input.registrant_id, {
        includeAuditLogs: true,
        includeSignedUrls: true,
      });
      return NextResponse.json({ ok: true, result: data, bundle });
    }

    if (input.action === 'file') {
      const { data, error } = await admin.rpc('spmb_rpc_committee_verify_file', {
        p_registrant_id: input.registrant_id,
        p_doc_key: input.doc_key,
        p_revision_status: input.revision_status,
        p_notes: input.notes,
        p_verifier_actor_id: auth.profile.full_name,
        p_correlation_id: correlationId,
        p_ip_hash: ipHash,
      });
      if (error) {
        const mapped = mapRpcError(error);
        return NextResponse.json({ ok: false, message: mapped.message }, { status: mapped.status });
      }
      const bundle = await buildRegistrantBundle(admin, input.registrant_id, {
        includeAuditLogs: true,
        includeSignedUrls: true,
      });
      return NextResponse.json({ ok: true, result: data, bundle });
    }

    const { data, error } = await admin.rpc('spmb_rpc_committee_verify_payment', {
      p_registrant_id: input.registrant_id,
      p_verification_status: input.verification_status,
      p_amount_rp: input.amount_rp,
      p_treasurer_notes: input.treasurer_notes,
      p_verifier_user_id: auth.userId,
      p_verifier_name: auth.profile.full_name,
      p_correlation_id: correlationId,
      p_ip_hash: ipHash,
    });

    if (error) {
      const mapped = mapRpcError(error);
      return NextResponse.json({ ok: false, message: mapped.message }, { status: mapped.status });
    }

    const bundle = await buildRegistrantBundle(admin, input.registrant_id, {
      includeAuditLogs: true,
      includeSignedUrls: true,
    });
    return NextResponse.json({ ok: true, result: data, bundle });
  } catch (err) {
    console.error('[spmb/panitia/verify] error:', err);
    return NextResponse.json(
      { ok: false, message: 'Gagal menyimpan keputusan verifikasi.' },
      { status: 500 }
    );
  }
}
