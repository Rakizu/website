import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { requireCommitteeSession } from '@/lib/spmb/auth';
import { computeRequestIpHash } from '@/lib/spmb/ip-hash';
import { buildRegistrantBundle } from '@/lib/spmb/bundle-server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN', 'PELAYANAN', 'BENDAHARA']);
  if (!auth.ok) return auth.response;

  const id = (new URL(request.url).searchParams.get('id') || '').trim();
  if (!id) {
    return NextResponse.json({ ok: false, message: 'ID pendaftar wajib disertakan.' }, { status: 400 });
  }

  try {
    const admin = getSupabaseAdmin();
    const bundle = await buildRegistrantBundle(admin, id, {
      includeAuditLogs: true,
      includeSignedUrls: true,
    });

    if (!bundle) {
      return NextResponse.json({ ok: false, message: 'Data pendaftar tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, bundle });
  } catch (err) {
    console.error('[spmb/panitia/detail] GET error:', err);
    return NextResponse.json({ ok: false, message: 'Gagal memuat detail pendaftar.' }, { status: 500 });
  }
}

const committeePatchSchema = z.object({
  registrant_id: z.string().uuid(),
  updates: z.record(z.string(), z.unknown()),
});

const ALLOWED_COMMITTEE_EDIT_FIELDS = new Set([
  'full_name',
  'nickname',
  'gender',
  'nisn',
  'student_nik',
  'family_card_no',
  'birth_cert_no',
  'birth_place',
  'birth_date',
  'parent_wa_phone',
  'prev_school_name',
  'prev_school_npsn',
  'address_street',
  'address_village',
  'address_district',
  'address_regency',
  'homeroom_notes',
  'committee_notes',
]);

export async function PATCH(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN', 'PELAYANAN']);
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = committeePatchSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, message: 'Payload pembaruan tidak valid.' }, { status: 400 });
    }

    const sanitized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(parsed.data.updates)) {
      if (ALLOWED_COMMITTEE_EDIT_FIELDS.has(k)) {
        sanitized[k] = typeof v === 'string' ? v.trim() : v;
      }
    }

    if (Object.keys(sanitized).length === 0) {
      return NextResponse.json({ ok: false, message: 'Tidak ada field yang diperbarui.' }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    const { data: existing } = await admin
      .from('spmb_registrants')
      .select('id, academic_year_id, registration_no')
      .eq('id', parsed.data.registrant_id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ ok: false, message: 'Pendaftar tidak ditemukan.' }, { status: 404 });
    }

    const { error: updErr } = await admin
      .from('spmb_registrants')
      .update(sanitized)
      .eq('id', existing.id);

    if (updErr) {
      return NextResponse.json({ ok: false, message: updErr.message }, { status: 400 });
    }

    await admin.from('spmb_audit_logs').insert({
      academic_year_id: existing.academic_year_id,
      registrant_id: existing.id,
      correlation_id: crypto.randomUUID(),
      actor_type: 'committee',
      actor_id: auth.profile.full_name,
      action: 'COMMITTEE_PROFILE_EDITED',
      new_state: sanitized,
      ip_hash: computeRequestIpHash(request),
    });

    const bundle = await buildRegistrantBundle(admin, existing.id, {
      includeAuditLogs: true,
      includeSignedUrls: true,
    });

    return NextResponse.json({ ok: true, bundle });
  } catch (err) {
    console.error('[spmb/panitia/detail] PATCH error:', err);
    return NextResponse.json({ ok: false, message: 'Gagal memperbarui data pendaftar.' }, { status: 500 });
  }
}
