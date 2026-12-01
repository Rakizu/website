import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { requireCommitteeSession } from '@/lib/spmb/auth';
import { computeRequestIpHash } from '@/lib/spmb/ip-hash';

export const dynamic = 'force-dynamic';

const schoolItemSchema = z.object({
  npsn: z.string().trim().regex(/^\d{6,12}$/, 'NPSN harus 6 hingga 12 digit angka.'),
  school_name: z.string().trim().min(2, 'Nama sekolah wajib diisi.').max(160),
  level: z.enum(['SD', 'MI', 'PKBM', 'LAINNYA']).default('SD'),
  school_status: z.enum(['Negeri', 'Swasta']).default('Negeri'),
  address: z.string().trim().max(240).optional().default(''),
  district: z.string().trim().max(100).optional().default(''),
  regency: z.string().trim().max(100).optional().default(''),
  province: z.string().trim().max(100).optional().default(''),
  source: z.string().trim().max(60).optional().default('Manual Panitia'),
});

const upsertSchoolsSchema = z.object({
  schools: z.array(schoolItemSchema).min(1).max(500),
});

export async function GET(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN', 'PELAYANAN', 'BENDAHARA']);
  if (!auth.ok) return auth.response;

  const q = (new URL(request.url).searchParams.get('q') || '').trim();
  const admin = getSupabaseAdmin();
  let query = admin
    .from('spmb_ref_schools')
    .select('*')
    .order('school_name', { ascending: true })
    .limit(200);

  if (q) {
    const safeQ = q.replace(/[%_,()]/g, ' ').trim();
    if (safeQ) {
      query = query.or(
        `school_name.ilike.%${safeQ}%,npsn.ilike.%${safeQ}%,district.ilike.%${safeQ}%`
      );
    }
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, schools: data || [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN', 'PELAYANAN']);
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = upsertSchoolsSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message || 'Data referensi sekolah tidak valid.' },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from('spmb_ref_schools')
      .upsert(parsed.data.schools, { onConflict: 'npsn' })
      .select('*');

    if (error) {
      return NextResponse.json({ ok: false, message: error.message }, { status: 400 });
    }

    await admin.from('spmb_audit_logs').insert({
      academic_year_id: null,
      registrant_id: null,
      correlation_id: crypto.randomUUID(),
      actor_type: 'committee',
      actor_id: auth.profile.full_name,
      action: 'REF_SCHOOLS_UPSERTED',
      new_state: { count: (data || []).length },
      ip_hash: computeRequestIpHash(request),
    });

    return NextResponse.json({ ok: true, count: (data || []).length, schools: data || [] });
  } catch (err) {
    console.error('[spmb/panitia/ref-schools] POST error:', err);
    return NextResponse.json({ ok: false, message: 'Gagal menyimpan referensi sekolah.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN', 'PELAYANAN']);
  if (!auth.ok) return auth.response;

  const npsn = (new URL(request.url).searchParams.get('npsn') || '').trim();
  if (!npsn) {
    return NextResponse.json({ ok: false, message: 'Parameter NPSN wajib diisi.' }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  const { error } = await admin.from('spmb_ref_schools').delete().eq('npsn', npsn);
  if (error) {
    return NextResponse.json({ ok: false, message: error.message }, { status: 400 });
  }

  await admin.from('spmb_audit_logs').insert({
    academic_year_id: null,
    registrant_id: null,
    correlation_id: crypto.randomUUID(),
    actor_type: 'committee',
    actor_id: auth.profile.full_name,
    action: 'REF_SCHOOL_DELETED',
    new_state: { npsn },
    ip_hash: computeRequestIpHash(request),
  });

  return NextResponse.json({ ok: true });
}
