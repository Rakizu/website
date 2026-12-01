import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const ALLOWED_SPMB_ROLES = new Set(['ADMIN', 'PELAYANAN', 'BENDAHARA']);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login')) {
    const session = request.cookies.get('tj_session');
    const isValidSession = session?.value && session.value.length >= 5;

    if (!isValidSession) {
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }
  }

  if (pathname.startsWith('/admin/login')) {
    const session = request.cookies.get('tj_session');
    if (session) {
      return NextResponse.redirect(new URL('/admin/artikel', request.url));
    }
  }

  if (pathname.startsWith('/spmb/panitia')) {
    let response = NextResponse.next({
      request: {
        headers: request.headers,
      },
    });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !supabaseKey) {
      if (!pathname.startsWith('/spmb/panitia/login')) {
        return NextResponse.redirect(new URL('/spmb/panitia/login', request.url));
      }
      return response;
    }

    const supabase = createServerClient(supabaseUrl, supabaseKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const spmbRole =
      typeof user?.app_metadata?.spmb_role === 'string'
        ? user.app_metadata.spmb_role
        : '';
    const hasCommitteeAccess = Boolean(user && ALLOWED_SPMB_ROLES.has(spmbRole));

    if (!pathname.startsWith('/spmb/panitia/login') && !hasCommitteeAccess) {
      return NextResponse.redirect(new URL('/spmb/panitia/login', request.url));
    }

    if (pathname.startsWith('/spmb/panitia/login') && hasCommitteeAccess) {
      return NextResponse.redirect(new URL('/spmb/panitia', request.url));
    }

    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/spmb/panitia/:path*'],
};
