import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const ALLOWED_SPMB_ROLES = new Set(['ADMIN', 'PELAYANAN', 'BENDAHARA']);
const ALLOWED_CMS_ROLES = new Set(['publisher', 'writer']);

function withNoIndex(res: NextResponse): NextResponse {
  // Keep admin and SPMB committee routes out of search indexes.
  res.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  return res;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdminRoute = pathname.startsWith('/admin');
  const isPanitiaRoute = pathname.startsWith('/spmb/panitia');

  if (!isAdminRoute && !isPanitiaRoute) {
    return NextResponse.next();
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    if (isAdminRoute && !pathname.startsWith('/admin/login')) {
      return withNoIndex(NextResponse.redirect(new URL('/admin/login', request.url)));
    }
    if (isPanitiaRoute && !pathname.startsWith('/spmb/panitia/login')) {
      return withNoIndex(NextResponse.redirect(new URL('/spmb/panitia/login', request.url)));
    }
    return withNoIndex(response);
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

  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const userId = typeof claims?.sub === 'string' ? claims.sub : '';
  const appMetadata =
    claims?.app_metadata && typeof claims.app_metadata === 'object'
      ? (claims.app_metadata as Record<string, unknown>)
      : null;

  if (isAdminRoute) {
    const cmsRole = typeof appMetadata?.cms_role === 'string' ? appMetadata.cms_role : '';
    const hasCmsAccess = Boolean(userId && ALLOWED_CMS_ROLES.has(cmsRole));

    if (!pathname.startsWith('/admin/login') && !hasCmsAccess) {
      return withNoIndex(NextResponse.redirect(new URL('/admin/login', request.url)));
    }
    if (hasCmsAccess && pathname === '/admin') {
      return withNoIndex(NextResponse.redirect(new URL('/admin/artikel', request.url)));
    }
    if (
      hasCmsAccess &&
      cmsRole === 'writer' &&
      !pathname.startsWith('/admin/login') &&
      !pathname.startsWith('/admin/artikel') &&
      !pathname.startsWith('/admin/profil')
    ) {
      return withNoIndex(NextResponse.redirect(new URL('/admin/artikel', request.url)));
    }
    return withNoIndex(response);
  }

  const spmbRole = typeof appMetadata?.spmb_role === 'string' ? appMetadata.spmb_role : '';
  const hasCommitteeAccess = Boolean(userId && ALLOWED_SPMB_ROLES.has(spmbRole));

  if (!pathname.startsWith('/spmb/panitia/login') && !hasCommitteeAccess) {
    return withNoIndex(NextResponse.redirect(new URL('/spmb/panitia/login', request.url)));
  }

  return withNoIndex(response);
}

export const config = {
  matcher: ['/admin/:path*', '/spmb/panitia/:path*'],
};
