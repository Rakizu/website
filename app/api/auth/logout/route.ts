import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  } catch {
    // Proceed with redirect even if session cleanup fails.
  }

  const cookieStore = await cookies();
  cookieStore.delete('tj_session');

  return NextResponse.redirect(new URL('/admin/login', request.url), { status: 303 });
}
