import { NextResponse } from 'next/server';
import {
  createSupabaseServerClient,
  SupabasePublicConfigError,
} from '@/lib/supabase/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { resolveEmailFromLoginIdentifier } from '@/lib/auth/staff';

const VALID_SPMB_ROLES = new Set(['ADMIN', 'PELAYANAN', 'BENDAHARA']);

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      identifier?: string;
      email?: string;
      password?: string;
    } | null;

    const rawIdentifier =
      typeof body?.identifier === 'string' && body.identifier.trim()
        ? body.identifier.trim()
        : typeof body?.email === 'string'
          ? body.email.trim()
          : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!rawIdentifier || !password) {
      return NextResponse.json(
        { ok: false, message: 'Email/Username dan kata sandi panitia wajib diisi.' },
        { status: 400 }
      );
    }

    const resolvedEmail = await resolveEmailFromLoginIdentifier(rawIdentifier, 'spmb');
    if (!resolvedEmail) {
      return NextResponse.json(
        { ok: false, message: 'Email/Username atau kata sandi panitia tidak sesuai.' },
        { status: 401 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: resolvedEmail,
      password,
    });

    if (error || !data.user) {
      if (error && error.status === 0) {
        return NextResponse.json(
          { ok: false, message: 'Gagal terhubung ke server Supabase Auth.' },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { ok: false, message: 'Email/Username atau kata sandi panitia tidak sesuai.' },
        { status: 401 }
      );
    }

    const role = typeof data.user.app_metadata?.spmb_role === 'string'
      ? data.user.app_metadata.spmb_role
      : '';
    if (!VALID_SPMB_ROLES.has(role)) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { ok: false, message: 'Akun ini belum memiliki hak akses aktif sebagai Panitia SPMB.' },
        { status: 403 }
      );
    }

    const admin = getSupabaseAdmin();
    const { data: profile, error: profError } = await admin
      .from('spmb_committee_profiles')
      .select('user_id, username, full_name, role, is_active')
      .eq('user_id', data.user.id)
      .maybeSingle();

    if (profError || !profile || !profile.is_active) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { ok: false, message: 'Profil panitia tidak aktif atau belum terdaftar di sistem SPMB.' },
        { status: 403 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        role,
        username: profile.username,
        fullName: profile.full_name,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('[api/spmb/panitia/login] error:', err);
    if (err instanceof SupabasePublicConfigError) {
      return NextResponse.json({ ok: false, message: err.message }, { status: 503 });
    }
    return NextResponse.json(
      { ok: false, message: 'Terjadi kesalahan saat memverifikasi akun panitia.' },
      { status: 500 }
    );
  }
}
