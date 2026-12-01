import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { spmbSubmitSchema } from '@/lib/spmb/schemas';
import { computeRequestIpHash } from '@/lib/spmb/ip-hash';
import { buildRegistrantBundle, mapRpcError } from '@/lib/spmb/bundle-server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = spmbSubmitSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          ok: false,
          message: firstIssue?.message || 'Data pendaftaran belum memenuhi ketentuan wajib.',
          issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const ipHash = computeRequestIpHash(request);

    const { data, error } = await admin.rpc('spmb_rpc_create_registration', {
      p_payload: parsed.data,
      p_ip_hash: ipHash,
    });

    if (error) {
      const mapped = mapRpcError(error);
      return NextResponse.json({ ok: false, message: mapped.message }, { status: mapped.status });
    }

    const rpcRes = data as {
      ok: boolean;
      created_new: boolean;
      registrant_id: string;
      academic_year_id: string;
      academic_year_code: string;
      registration_no: string;
      qr_verify_token: string;
      registration_status: string;
      payment_status: string;
      storage_folder_prefix: string;
    };

    const bundle = await buildRegistrantBundle(admin, rpcRes.registrant_id, {
      includeAuditLogs: false,
      includeSignedUrls: true,
    });

    return NextResponse.json({
      ok: true,
      created_new: rpcRes.created_new,
      registrant_id: rpcRes.registrant_id,
      registration_no: rpcRes.registration_no,
      qr_verify_token: rpcRes.qr_verify_token,
      storage_folder_prefix: rpcRes.storage_folder_prefix,
      bundle,
    });
  } catch (err) {
    console.error('[spmb/submit] error:', err);
    return NextResponse.json(
      { ok: false, message: 'Gagal menyimpan pendaftaran. Silakan coba kembali.' },
      { status: 500 }
    );
  }
}
