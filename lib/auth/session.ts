import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export type SessionRole = 'publisher' | 'writer';

const SPMB_ROLES = new Set(['ADMIN', 'PELAYANAN', 'BENDAHARA']);

export interface CmsSessionUser {
  userId: string;
  email: string;
  role: SessionRole;
  hasSpmbAccess: boolean;
}

export type SessionAuthResult =
  | { ok: true; role: SessionRole; userId: string; email: string }
  | { ok: false; response: NextResponse };

export function parseCmsRole(raw: unknown): SessionRole | null {
  if (raw === 'publisher' || raw === 'writer') {
    return raw;
  }
  return null;
}

/**
 * Resolves the signed-in Studio CMS user via Supabase Auth (`app_metadata.cms_role`).
 */
export async function getCmsSession(): Promise<CmsSessionUser | null> {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) return null;
    const role = parseCmsRole(user.app_metadata?.cms_role);
    if (!role) return null;

    const rawSpmbRole =
      typeof user.app_metadata?.spmb_role === 'string' ? user.app_metadata.spmb_role : '';

    return {
      userId: user.id,
      email: user.email || '',
      role,
      hasSpmbAccess: SPMB_ROLES.has(rawSpmbRole),
    };
  } catch {
    return null;
  }
}

/**
 * Verifies Supabase Auth session and enforces `app_metadata.cms_role` permissions.
 */
export async function requireSessionRole(
  allowedRoles: SessionRole[],
  forbiddenMessage = 'Hanya akun Publisher (Admin) yang dapat mengubah data ini.'
): Promise<SessionAuthResult> {
  const session = await getCmsSession();

  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: 'Autentikasi diperlukan. Silakan masuk ulang.' },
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
  };
}
