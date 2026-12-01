import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { computeRequestIpHash } from '@/lib/spmb/ip-hash';
import {
  buildRegistrantBundle,
  mapRpcError,
  resolveVerifiedParentRegistrant,
} from '@/lib/spmb/bundle-server';

const switchSchema = z.object({
  registration_no: z.string().trim().min(5),
  verification_code: z.string().trim().min(4),
  method: z.enum(['TRANSFER_BANK', 'BAYAR_TUNAI_SEKOLAH']),
  cash_note: z.string().trim().max(300).optional().default(''),
  sender_bank: z.string().trim().max(100).optional().default(''),
  sender_name: z.string().trim().max(120).optional().default(''),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = switchSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message || 'Permintaan ubah metode bayar tidak valid.' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const admin = getSupabaseAdmin();
    const registrant = await resolveVerifiedParentRegistrant(admin, {
      registration_no: input.registration_no,
      verification_code: input.verification_code,
    });

    if (!registrant) {
      return NextResponse.json(
        { ok: false, message: 'Verifikasi nomor pendaftaran dan kode gagal.' },
        { status: 403 }
      );
    }

    const { data, error } = await admin.rpc('spmb_rpc_switch_payment_method', {
      p_registrant_id: registrant.id,
      p_method: input.method,
      p_cash_note: input.cash_note,
      p_sender_bank: input.sender_bank,
      p_sender_name: input.sender_name,
      p_actor_type: 'parent',
      p_actor_id: registrant.registration_no,
      p_correlation_id: crypto.randomUUID(),
      p_ip_hash: computeRequestIpHash(request),
    });

    if (error) {
      const mapped = mapRpcError(error);
      return NextResponse.json({ ok: false, message: mapped.message }, { status: mapped.status });
    }

    const bundle = await buildRegistrantBundle(admin, registrant.id, {
      includeAuditLogs: false,
      includeSignedUrls: true,
    });

    return NextResponse.json({
      ok: true,
      result: data,
      bundle,
    });
  } catch (err) {
    console.error('[spmb/switch-payment] error:', err);
    return NextResponse.json(
      { ok: false, message: 'Gagal mengganti metode pembayaran.' },
      { status: 500 }
    );
  }
}
