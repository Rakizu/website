import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { requireCommitteeSession } from '@/lib/spmb/auth';
import { computeRequestIpHash } from '@/lib/spmb/ip-hash';
import { fetchActiveAcademicYear, fetchNormalizedWavesForYear } from '@/lib/spmb/bundle-server';

export const dynamic = 'force-dynamic';

const createWaveSchema = z.object({
  academic_year_id: z.string().uuid().optional(),
  code: z
    .string()
    .trim()
    .min(2, 'Kode gelombang minimal 2 karakter.')
    .max(24)
    .transform((v) => v.toUpperCase().replace(/[^A-Z0-9_-]/g, '')),
  name: z.string().trim().min(2, 'Nama gelombang wajib diisi.').max(100),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal mulai harus berformat YYYY-MM-DD.'),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal selesai harus berformat YYYY-MM-DD.'),
  quota_max: z.coerce.number().int().min(0).max(5000).default(100),
  status: z.enum(['BUKA', 'TUTUP', 'PENUH']).default('BUKA'),
  notes: z.string().trim().max(300).optional().default(''),
  sort_order: z.coerce.number().int().min(1).max(99).default(1),
});

const patchWaveSchema = z.object({
  wave_id: z.string().uuid(),
  name: z.string().trim().min(2).max(100).optional(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  quota_max: z.coerce.number().int().min(0).max(5000).optional(),
  status: z.enum(['BUKA', 'TUTUP', 'PENUH']).optional(),
  notes: z.string().trim().max(300).optional(),
  sort_order: z.coerce.number().int().min(1).max(99).optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN', 'PELAYANAN', 'BENDAHARA']);
  if (!auth.ok) return auth.response;

  const yearId = (new URL(request.url).searchParams.get('yearId') || '').trim() || null;
  const admin = getSupabaseAdmin();
  const { waves, errorMessage } = await fetchNormalizedWavesForYear(admin, yearId);

  if (errorMessage) {
    return NextResponse.json({ ok: false, message: errorMessage }, { status: 500 });
  }
  return NextResponse.json({ ok: true, waves });
}

export async function POST(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = createWaveSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message || 'Data gelombang tidak valid.' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (input.end_date < input.start_date) {
      return NextResponse.json(
        { ok: false, message: 'Tanggal selesai gelombang tidak boleh sebelum tanggal mulai.' },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const targetYearId =
      input.academic_year_id || (await fetchActiveAcademicYear(admin))?.id || null;

    if (!targetYearId) {
      return NextResponse.json(
        { ok: false, message: 'Tahun ajaran target tidak ditemukan.' },
        { status: 404 }
      );
    }

    const { data: created, error } = await admin
      .from('spmb_admission_waves')
      .insert({
        academic_year_id: targetYearId,
        code: input.code,
        name: input.name,
        start_date: input.start_date,
        end_date: input.end_date,
        quota_max: input.quota_max,
        status: input.status,
        notes: input.notes,
        sort_order: input.sort_order,
      })
      .select('*')
      .single();

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          message: error.message.includes('duplicate')
            ? `Kode gelombang ${input.code} sudah ada pada tahun ajaran ini.`
            : error.message,
        },
        { status: 400 }
      );
    }

    await admin.from('spmb_audit_logs').insert({
      academic_year_id: targetYearId,
      registrant_id: null,
      correlation_id: crypto.randomUUID(),
      actor_type: 'committee',
      actor_id: auth.profile.full_name,
      action: 'WAVE_CREATED',
      new_state: created,
      ip_hash: computeRequestIpHash(request),
    });

    const { waves: summary } = await fetchNormalizedWavesForYear(admin, targetYearId);

    revalidatePath('/');
    revalidatePath('/spmb', 'layout');
    return NextResponse.json({ ok: true, wave: created, waves: summary });
  } catch (err) {
    console.error('[spmb/panitia/waves] POST error:', err);
    return NextResponse.json({ ok: false, message: 'Gagal membuat gelombang.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = patchWaveSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message || 'Pembaruan gelombang tidak valid.' },
        { status: 400 }
      );
    }

    const { wave_id, ...fields } = parsed.data;
    const admin = getSupabaseAdmin();

    const { data: existing } = await admin
      .from('spmb_admission_waves')
      .select('*')
      .eq('id', wave_id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ ok: false, message: 'Gelombang tidak ditemukan.' }, { status: 404 });
    }

    const nextStart = fields.start_date || existing.start_date;
    const nextEnd = fields.end_date || existing.end_date;
    if (nextEnd < nextStart) {
      return NextResponse.json(
        { ok: false, message: 'Tanggal selesai gelombang tidak boleh sebelum tanggal mulai.' },
        { status: 400 }
      );
    }

    const { data: updated, error } = await admin
      .from('spmb_admission_waves')
      .update(fields)
      .eq('id', wave_id)
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ ok: false, message: error.message }, { status: 400 });
    }

    await admin.from('spmb_audit_logs').insert({
      academic_year_id: existing.academic_year_id,
      registrant_id: null,
      correlation_id: crypto.randomUUID(),
      actor_type: 'committee',
      actor_id: auth.profile.full_name,
      action: 'WAVE_UPDATED',
      old_state: existing,
      new_state: updated,
      ip_hash: computeRequestIpHash(request),
    });

    const { waves: summary } = await fetchNormalizedWavesForYear(admin, existing.academic_year_id);

    revalidatePath('/');
    revalidatePath('/spmb', 'layout');
    return NextResponse.json({ ok: true, wave: updated, waves: summary });
  } catch (err) {
    console.error('[spmb/panitia/waves] PATCH error:', err);
    return NextResponse.json({ ok: false, message: 'Gagal memperbarui gelombang.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const urlWaveId = (new URL(request.url).searchParams.get('wave_id') || '').trim();
    const rawBody = urlWaveId ? { wave_id: urlWaveId } : await request.json().catch(() => null);
    const parsed = z.object({ wave_id: z.string().uuid() }).safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: 'ID gelombang tidak valid.' },
        { status: 400 }
      );
    }

    const { wave_id } = parsed.data;
    const admin = getSupabaseAdmin();

    const { data: existing } = await admin
      .from('spmb_admission_waves')
      .select('*')
      .eq('id', wave_id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ ok: false, message: 'Gelombang tidak ditemukan.' }, { status: 404 });
    }

    const { count: regCount, error: countErr } = await admin
      .from('spmb_registrants')
      .select('id', { count: 'exact', head: true })
      .eq('wave_id', wave_id);

    if (countErr) {
      return NextResponse.json({ ok: false, message: countErr.message }, { status: 500 });
    }

    if ((regCount || 0) > 0) {
      return NextResponse.json(
        {
          ok: false,
          message:
            'Gelombang yang sudah memiliki pendaftar tidak dapat dihapus. Ubah statusnya ke TUTUP saja.',
        },
        { status: 409 }
      );
    }

    const { error: delErr } = await admin
      .from('spmb_admission_waves')
      .delete()
      .eq('id', wave_id);

    if (delErr) {
      return NextResponse.json({ ok: false, message: delErr.message }, { status: 400 });
    }

    await admin.from('spmb_audit_logs').insert({
      academic_year_id: existing.academic_year_id,
      registrant_id: null,
      correlation_id: crypto.randomUUID(),
      actor_type: 'committee',
      actor_id: auth.profile.full_name,
      action: 'WAVE_DELETED',
      old_state: existing,
      new_state: null,
      ip_hash: computeRequestIpHash(request),
    });

    const { waves: summary } = await fetchNormalizedWavesForYear(admin, existing.academic_year_id);

    revalidatePath('/');
    revalidatePath('/spmb', 'layout');
    return NextResponse.json({ ok: true, waves: summary });
  } catch (err) {
    console.error('[spmb/panitia/waves] DELETE error:', err);
    return NextResponse.json({ ok: false, message: 'Gagal menghapus gelombang.' }, { status: 500 });
  }
}
