import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  buildMainOriginFromSpmbHost,
  getRootDomain,
  getSharedCookieDomain,
  isCanonicalMainHost,
  isSpmbHost,
  isSubdomainRoutingEnabled,
} from '@/lib/site-urls';

const ALLOWED_SPMB_ROLES = new Set(['ADMIN', 'PELAYANAN', 'BENDAHARA']);
const ALLOWED_CMS_ROLES = new Set(['publisher', 'writer']);

function withNoIndex(res: NextResponse): NextResponse {
  // Keep admin and SPMB committee routes out of search indexes.
  res.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  return res;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || '';
  const onSpmbHost = isSpmbHost(host);

  if (onSpmbHost) {
    if (pathname.startsWith('/admin')) {
      const mainOrigin = buildMainOriginFromSpmbHost(host, request.nextUrl.protocol);
      return NextResponse.redirect(new URL(`${pathname}${search}`, mainOrigin));
    }

    if (pathname === '/spmb' || pathname.startsWith('/spmb/')) {
      const stripped = pathname === '/spmb' ? '/' : pathname.slice('/spmb'.length) || '/';
      return NextResponse.redirect(new URL(`${stripped}${search}`, request.url));
    }
  }

  if (!onSpmbHost && isCanonicalMainHost(host) && isSubdomainRoutingEnabled()) {
    if (pathname === '/spmb' || pathname.startsWith('/spmb/')) {
      const stripped = pathname === '/spmb' ? '/' : pathname.slice('/spmb'.length) || '/';
      const spmbOrigin = `https://spmb.${getRootDomain()}`;
      return NextResponse.redirect(new URL(`${stripped}${search}`, spmbOrigin));
    }
  }

  const effectivePath = onSpmbHost
    ? pathname === '/'
      ? '/spmb'
      : `/spmb${pathname}`
    : pathname;

  const isAdminRoute = !onSpmbHost && effectivePath.startsWith('/admin');
  const isPanitiaRoute = effectivePath.startsWith('/spmb/panitia');

  const requestHeaders = new Headers(request.headers);
  if (onSpmbHost) {
    requestHeaders.set('x-spmb-host', '1');
  }

  const rewriteUrl = onSpmbHost ? new URL(`${effectivePath}${search}`, request.url) : null;
  const createPassthrough = () =>
    rewriteUrl
      ? NextResponse.rewrite(rewriteUrl, { request: { headers: requestHeaders } })
      : NextResponse.next({ request: { headers: requestHeaders } });

  if (!isAdminRoute && !isPanitiaRoute) {
    return createPassthrough();
  }

  let response = createPassthrough();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const loginRedirectPath = onSpmbHost ? '/panitia/login' : '/spmb/panitia/login';

  if (!supabaseUrl || !supabaseKey) {
    if (isAdminRoute && !effectivePath.startsWith('/admin/login')) {
      return withNoIndex(NextResponse.redirect(new URL('/admin/login', request.url)));
    }
    if (isPanitiaRoute && !effectivePath.startsWith('/spmb/panitia/login')) {
      return withNoIndex(NextResponse.redirect(new URL(loginRedirectPath, request.url)));
    }
    return withNoIndex(response);
  }

  const cookieDomain = getSharedCookieDomain(host);
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookieOptions: cookieDomain ? { domain: cookieDomain } : undefined,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = createPassthrough();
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

    if (!effectivePath.startsWith('/admin/login') && !hasCmsAccess) {
      return withNoIndex(NextResponse.redirect(new URL('/admin/login', request.url)));
    }
    if (hasCmsAccess && effectivePath === '/admin') {
      return withNoIndex(NextResponse.redirect(new URL('/admin/artikel', request.url)));
    }
    if (
      hasCmsAccess &&
      cmsRole === 'writer' &&
      !effectivePath.startsWith('/admin/login') &&
      !effectivePath.startsWith('/admin/artikel') &&
      !effectivePath.startsWith('/admin/studio-foto') &&
      !effectivePath.startsWith('/admin/profil') &&
      !effectivePath.startsWith('/admin/panduan')
    ) {
      return withNoIndex(NextResponse.redirect(new URL('/admin/artikel', request.url)));
    }
    return withNoIndex(response);
  }

  const spmbRole = typeof appMetadata?.spmb_role === 'string' ? appMetadata.spmb_role : '';
  const hasCommitteeAccess = Boolean(userId && ALLOWED_SPMB_ROLES.has(spmbRole));

  if (!effectivePath.startsWith('/spmb/panitia/login') && !hasCommitteeAccess) {
    return withNoIndex(NextResponse.redirect(new URL(loginRedirectPath, request.url)));
  }

  return withNoIndex(response);
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon\\.ico|uploads/|.*\\.(?:png|jpg|jpeg|webp|svg|ico|css|js|woff2?|map|txt|xml)$).*)',
  ],
};
