import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { parseCmsRole } from '@/lib/auth/session';

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      email?: string;
      password?: string;
    } | null;

    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json(
        { success: false, message: 'Email dan kata sandi wajib diisi.' },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error || !data.user) {
      return NextResponse.json(
        { success: false, message: 'Email atau kata sandi tidak valid.' },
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

    // Remove legacy demo cookie if still present in browser storage.
    const cookieStore = await cookies();
    cookieStore.delete('tj_session');

    return NextResponse.json(
      { success: true, role, email: data.user.email || email },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { success: false, message: 'Terjadi kesalahan saat memverifikasi akun CMS.' },
      { status: 500 }
    );
  }
}
