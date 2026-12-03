'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSharedCookieDomain } from '@/lib/site-urls';

let browserClient: SupabaseClient | null = null;

/**
 * Returns a memoized browser Supabase client configured with the public publishable key.
 */
export function getSupabaseBrowserClient(): SupabaseClient {
  if (browserClient) return browserClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      'Konfigurasi NEXT_PUBLIC_SUPABASE_URL atau NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY belum tersedia.'
    );
  }

  const cookieDomain =
    typeof window !== 'undefined' ? getSharedCookieDomain(window.location.host) : undefined;

  browserClient = createBrowserClient(url, key, {
    cookieOptions: cookieDomain ? { domain: cookieDomain } : undefined,
  });
  return browserClient;
}
