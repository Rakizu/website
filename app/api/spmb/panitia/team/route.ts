import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { requireCommitteeSession } from '@/lib/spmb/auth';
import { computeRequestIpHash } from '@/lib/spmb/ip-hash';

export const dynamic = 'force-dynamic';

const createMemberSchema = z.object({
  email: z.string().trim().email('Alamat email panitia tidak valid.'),
  password: z.string().min(8, 'Kata sandi awal minimal 8 karakter.').max(100),
  username: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .transform((v) => v.toLowerCase().replace(/[^a-z0-9_.-]/g, '')),
  full_name: z.string().trim().min(2).max(120),
  title: z.string().trim().max(120).optional().default('Panitia SPMB'),
  role: z.enum(['ADMIN', 'PELAYANAN', 'BENDAHARA']),
  wa_number: z.string().trim().max(30).optional().default(''),
});

const patchMemberSchema = z.object({
  user_id: z.string().uuid(),
  role: z.enum(['ADMIN', 'PELAYANAN', 'BENDAHARA']).optional(),
  full_name: z.string().trim().min(2).max(120).optional(),
  title: z.string().trim().max(120).optional(),
  wa_number: z.string().trim().max(30).optional(),
  is_active: z.boolean().optional(),
  new_password: z.string().min(8).max(100).optional(),
});

export async function GET() {
  const auth = await requireCommitteeSession(['ADMIN', 'PELAYANAN', 'BENDAHARA']);
  if (!auth.ok) return auth.response;

  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from('spmb_committee_profiles')
    .select('*')
    .order('role', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, members: data || [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = createMemberSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message || 'Data anggota panitia tidak valid.' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const admin = getSupabaseAdmin();

    const { data: userCreated, error: authErr } = await admin.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      app_metadata: { spmb_role: input.role },
    });

    if (authErr || !userCreated.user) {
      return NextResponse.json(
        { ok: false, message: authErr?.message || 'Gagal membuat akun Supabase Auth.' },
        { status: 400 }
      );
    }

    const { data: profile, error: profErr } = await admin
      .from('spmb_committee_profiles')
      .insert({
        user_id: userCreated.user.id,
        username: input.username,
        full_name: input.full_name,
        title: input.title,
        role: input.role,
        wa_number: input.wa_number,
        is_active: true,
      })
      .select('*')
      .single();

    if (profErr) {
      await admin.auth.admin.deleteUser(userCreated.user.id);
      return NextResponse.json({ ok: false, message: profErr.message }, { status: 400 });
    }

    await admin.from('spmb_audit_logs').insert({
      academic_year_id: null,
      registrant_id: null,
      correlation_id: crypto.randomUUID(),
      actor_type: 'committee',
      actor_id: auth.profile.full_name,
      action: 'COMMITTEE_MEMBER_CREATED',
      new_state: { user_id: profile.user_id, username: profile.username, role: profile.role },
      ip_hash: computeRequestIpHash(request),
    });

    return NextResponse.json({ ok: true, member: profile });
  } catch (err) {
    console.error('[spmb/panitia/team] POST error:', err);
    return NextResponse.json({ ok: false, message: 'Gagal menambah anggota panitia.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = patchMemberSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message || 'Pembaruan anggota tidak valid.' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (input.user_id === auth.userId && input.is_active === false) {
      return NextResponse.json(
        { ok: false, message: 'Admin tidak dapat menonaktifkan akunnya sendiri.' },
        { status: 400 }
      );
    }
    if (input.user_id === auth.userId && input.role && input.role !== auth.role) {
      return NextResponse.json(
        { ok: false, message: 'Anda tidak dapat mengubah peran akun sendiri.' },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    if (input.role || input.new_password) {
      const authPatch: {
        app_metadata?: { spmb_role: string };
        password?: string;
      } = {};
      if (input.role) authPatch.app_metadata = { spmb_role: input.role };
      if (input.new_password) authPatch.password = input.new_password;

      const { error: updAuthErr } = await admin.auth.admin.updateUserById(input.user_id, authPatch);
      if (updAuthErr) {
        return NextResponse.json({ ok: false, message: updAuthErr.message }, { status: 400 });
      }
    }

    const profilePatch: Record<string, unknown> = {};
    if (input.role !== undefined) profilePatch.role = input.role;
    if (input.full_name !== undefined) profilePatch.full_name = input.full_name;
    if (input.title !== undefined) profilePatch.title = input.title;
    if (input.wa_number !== undefined) profilePatch.wa_number = input.wa_number;
    if (input.is_active !== undefined) profilePatch.is_active = input.is_active;

    if (Object.keys(profilePatch).length > 0) {
      const { error: profErr } = await admin
        .from('spmb_committee_profiles')
        .update(profilePatch)
        .eq('user_id', input.user_id);

      if (profErr) {
        return NextResponse.json({ ok: false, message: profErr.message }, { status: 400 });
      }
    }

    await admin.from('spmb_audit_logs').insert({
      academic_year_id: null,
      registrant_id: null,
      correlation_id: crypto.randomUUID(),
      actor_type: 'committee',
      actor_id: auth.profile.full_name,
      action: 'COMMITTEE_MEMBER_UPDATED',
      new_state: { user_id: input.user_id, ...profilePatch, password_reset: Boolean(input.new_password) },
      ip_hash: computeRequestIpHash(request),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[spmb/panitia/team] PATCH error:', err);
    return NextResponse.json({ ok: false, message: 'Gagal memperbarui akun panitia.' }, { status: 500 });
  }
}
