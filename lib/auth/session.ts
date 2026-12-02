import { cache } from 'react';
import { NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { resolveCmsProfileByUserId } from '@/lib/auth/staff';

export type SessionRole = 'publisher' | 'writer';

const SPMB_ROLES = new Set(['ADMIN', 'PELAYANAN', 'BENDAHARA']);

export interface CmsSessionUser {
  userId: string;
  email: string;
  role: SessionRole;
  username: string;
  fullName: string;
  title: string;
  waNumber: string;
  isActive: boolean;
  hasSpmbAccess: boolean;
}

export type SessionAuthResult =
  | {
      ok: true;
      role: SessionRole;
      userId: string;
      email: string;
      fullName: string;
      title: string;
      username: string;
      hasSpmbAccess: boolean;
    }
  | { ok: false; response: NextResponse };

export function parseCmsRole(raw: unknown): SessionRole | null {
  if (raw === 'publisher' || raw === 'writer') {
    return raw;
  }
  return null;
}

async function resolveAuthUserDualShield(request?: Request): Promise<User | null> {
  if (request) {
    const authHeader = request.headers.get('authorization') || request.headers.get('Authorization');
    const match = authHeader?.match(/^Bearer\s+(.+)$/i);
    const token = match?.[1]?.trim();
    if (token) {
      try {
        const admin = getSupabaseAdmin();
        const { data, error } = await admin.auth.getUser(token);
        if (!error && data?.user) {
          return data.user;
        }
      } catch {
        // Proceed to SSR cookie shield if Bearer validation fails.
      }
    }
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (!error && user) {
      return user;
    }
  } catch {
    return null;
  }

  return null;
}

async function buildSessionFromIdentity(
  userId: string,
  email: string,
  appMetadata: Record<string, unknown> | null | undefined
): Promise<CmsSessionUser | null> {
  const role = parseCmsRole(appMetadata?.cms_role);
  if (!role) return null;

  const profile = await resolveCmsProfileByUserId(userId, role, email);
  if (!profile.isActive) {
    return null;
  }

  const rawSpmbRole = typeof appMetadata?.spmb_role === 'string' ? appMetadata.spmb_role : '';

  return {
    userId,
    email,
    role,
    username: profile.username,
    fullName: profile.fullName,
    title: profile.title,
    waNumber: profile.waNumber,
    isActive: profile.isActive,
    hasSpmbAccess: SPMB_ROLES.has(rawSpmbRole),
  };
}

const getCachedServerCmsSession = cache(async (): Promise<CmsSessionUser | null> => {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: claimsData, error } = await supabase.auth.getClaims();
    const claims = claimsData?.claims;
    const userId = typeof claims?.sub === 'string' ? claims.sub : '';
    if (error || !userId) {
      return null;
    }

    const appMetadata =
      claims?.app_metadata && typeof claims.app_metadata === 'object'
        ? (claims.app_metadata as Record<string, unknown>)
        : null;
    const email = typeof claims?.email === 'string' ? claims.email : '';

    return buildSessionFromIdentity(userId, email, appMetadata);
  } catch {
    return null;
  }
});

/**
 * Resolves the signed-in Studio CMS user via Dual-Shield auth (`Bearer` JWT or SSR cookies)
 * and verifies active status against `cms_staff_profiles`.
 */
export async function getCmsSession(request?: Request): Promise<CmsSessionUser | null> {
  if (!request) {
    return getCachedServerCmsSession();
  }

  try {
    const user = await resolveAuthUserDualShield(request);
    if (!user) return null;

    return buildSessionFromIdentity(user.id, user.email || '', user.app_metadata);
  } catch {
    return null;
  }
}

/**
 * Verifies Supabase Auth session and enforces `app_metadata.cms_role` permissions.
 */
export async function requireSessionRole(
  allowedRoles: SessionRole[],
  forbiddenMessage = 'Hanya akun Publisher (Admin) yang dapat mengubah data ini.',
  request?: Request
): Promise<SessionAuthResult> {
  const session = await getCmsSession(request);

  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: 'Autentikasi diperlukan atau akun sedang nonaktif.' },
        { status: 401 }
      ),
    };
  }

  if (!allowedRoles.includes(session.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: forbiddenMessage },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    role: session.role,
    userId: session.userId,
    email: session.email,
    fullName: session.fullName,
    title: session.title,
    username: session.username,
    hasSpmbAccess: session.hasSpmbAccess,
  };
}
