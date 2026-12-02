import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  createSupabaseServerClient,
  SupabasePublicConfigError,
} from '@/lib/supabase/server';
import { parseCmsRole } from '@/lib/auth/session';
import {
  resolveCmsProfileByUserId,
  resolveEmailFromLoginIdentifier,
} from '@/lib/auth/staff';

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
        { success: false, message: 'Email/Username dan kata sandi wajib diisi.' },
        { status: 400 }
      );
    }

    const resolvedEmail = await resolveEmailFromLoginIdentifier(rawIdentifier, 'cms');
    if (!resolvedEmail) {
      return NextResponse.json(
        { success: false, message: 'Email/Username atau kata sandi tidak valid.' },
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
          {
            success: false,
            message: 'Gagal terhubung ke server Supabase Auth. Periksa NEXT_PUBLIC_SUPABASE_URL dan koneksi server.',
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { success: false, message: 'Email/Username atau kata sandi tidak valid.' },
        { status: 401 }
      );
    }

    const role = parseCmsRole(data.user.app_metadata?.cms_role);
    if (!role) {
      await supabase.auth.signOut();
      return NextResponse.json(
        {
          success: false,
          message:
            'Akun Anda belum memiliki hak akses Studio CMS (app_metadata.cms_role: publisher atau writer).',
        },
        { status: 403 }
      );
    }

    const profile = await resolveCmsProfileByUserId(
      data.user.id,
      role,
      data.user.email || resolvedEmail
    );
    if (!profile.isActive) {
      await supabase.auth.signOut();
      return NextResponse.json(
        {
          success: false,
          message: 'Akun CMS Anda sedang dinonaktifkan oleh Publisher.',
        },
        { status: 403 }
      );
    }

    // Remove legacy demo cookie if still present in browser storage.
    const cookieStore = await cookies();
    cookieStore.delete('tj_session');

    return NextResponse.json(
      {
        success: true,
        role,
        email: data.user.email || resolvedEmail,
        username: profile.username,
        fullName: profile.fullName,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('[api/auth/login] error:', err);
    if (err instanceof SupabasePublicConfigError) {
      return NextResponse.json(
        { success: false, message: err.message },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { success: false, message: 'Terjadi kesalahan saat memverifikasi akun CMS.' },
      { status: 500 }
    );
  }
}
