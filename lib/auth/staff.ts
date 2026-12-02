import 'server-only';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import {
  buildDefaultStaffEmail,
  normalizeStaffUsername,
} from '@/lib/auth/staff-utils';
import type { SessionRole } from '@/lib/auth/session';

export interface ResolvedCmsStaffProfile {
  username: string;
  fullName: string;
  title: string;
  waNumber: string;
  isActive: boolean;
}

/**
 * Fetches structured CMS staff metadata and falls back gracefully if table migration is not yet applied.
 */
export async function resolveCmsProfileByUserId(
  userId: string,
  role: SessionRole,
  email: string
): Promise<ResolvedCmsStaffProfile> {
  const localPart = (email || '').split('@')[0] || 'staf';
  const fallback: ResolvedCmsStaffProfile = {
    username: normalizeStaffUsername(localPart, 'staf'),
    fullName: role === 'publisher' ? 'Administrator Utama' : 'Tim Redaksi',
    title: role === 'publisher' ? 'Publisher & Admin Web' : 'Penulis Berita',
    waNumber: '',
    isActive: true,
  };

  try {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from('cms_staff_profiles')
      .select('username, full_name, title, wa_number, is_active')
      .eq('user_id', userId)
      .maybeSingle();

    if (!error && data) {
      return {
        username: data.username || fallback.username,
        fullName: data.full_name || fallback.fullName,
        title: data.title || fallback.title,
        waNumber: data.wa_number || '',
        isActive: typeof data.is_active === 'boolean' ? data.is_active : true,
      };
    }

    const { data: spmbData, error: spmbErr } = await admin
      .from('spmb_committee_profiles')
      .select('username, full_name, title, wa_number, is_active')
      .eq('user_id', userId)
      .maybeSingle();

    if (!spmbErr && spmbData) {
      return {
        username: spmbData.username || fallback.username,
        fullName: spmbData.full_name || fallback.fullName,
        title: spmbData.title || fallback.title,
        waNumber: spmbData.wa_number || '',
        isActive: typeof spmbData.is_active === 'boolean' ? spmbData.is_active : true,
      };
    }

    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Translates either an email or username login identifier into a canonical Supabase Auth email.
 */
export async function resolveEmailFromLoginIdentifier(
  rawIdentifier: string,
  scope: 'cms' | 'spmb'
): Promise<string> {
  const clean = String(rawIdentifier || '').trim();
  if (!clean) return '';
  if (clean.includes('@')) {
    return clean.toLowerCase();
  }

  const normalizedUsername = normalizeStaffUsername(clean, clean.toLowerCase());
  const tablesToCheck =
    scope === 'spmb'
      ? (['spmb_committee_profiles'] as const)
      : (['cms_staff_profiles', 'spmb_committee_profiles'] as const);

  try {
    const admin = getSupabaseAdmin();
    for (const table of tablesToCheck) {
      const { data, error } = await admin
        .from(table)
        .select('user_id')
        .eq('username', normalizedUsername)
        .maybeSingle();

      if (error || !data?.user_id) {
        continue;
      }

      const { data: userRes } = await admin.auth.admin.getUserById(String(data.user_id));
      if (userRes?.user?.email) {
        return userRes.user.email.toLowerCase();
      }
    }
  } catch {
    // Fall back to canonical domain when profile table is unavailable or username not indexed yet.
  }

  return buildDefaultStaffEmail(normalizedUsername);
}
