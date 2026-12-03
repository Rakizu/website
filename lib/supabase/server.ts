import { createServerClient } from '@supabase/ssr';
import { cookies, headers } from 'next/headers';
import { getSharedCookieDomain } from '@/lib/site-urls';

export class SupabasePublicConfigError extends Error {
  constructor() {
    super(
      'Konfigurasi NEXT_PUBLIC_SUPABASE_URL atau NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY / NEXT_PUBLIC_SUPABASE_ANON_KEY belum tersedia pada server.'
    );
    this.name = 'SupabasePublicConfigError';
  }
}

/**
 * Creates a request-scoped Supabase SSR server client backed by Next.js cookies.
 * Cookie mutation errors inside pure Server Components are safely ignored because `proxy.ts` refreshes tokens.
 */
export async function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new SupabasePublicConfigError();
  }

  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const host = headerStore.get('x-forwarded-host') || headerStore.get('host');
  const cookieDomain = getSharedCookieDomain(host);

  return createServerClient(url, key, {
    cookieOptions: cookieDomain ? { domain: cookieDomain } : undefined,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot mutate response headers once streaming begins.
        }
      },
    },
  });
}
