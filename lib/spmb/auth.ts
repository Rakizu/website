import 'server-only';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

export type SpmbRole = 'ADMIN' | 'PELAYANAN' | 'BENDAHARA';

export interface CommitteeProfile {
  user_id: string;
  username: string;
  full_name: string;
  title: string;
  role: SpmbRole;
  wa_number: string;
  is_active: boolean;
}

export type CommitteeAuthResult =
  | {
      ok: true;
      userId: string;
      email: string;
      role: SpmbRole;
      profile: CommitteeProfile;
    }
  | {
      ok: false;
      response: NextResponse;
    };

const VALID_ROLES = new Set<SpmbRole>(['ADMIN', 'PELAYANAN', 'BENDAHARA']);

/**
 * Enforces Supabase Auth session validation and `app_metadata.spmb_role` authorization.
 * Also confirms the committee profile remains active in Postgres before permitting access.
 */
export async function requireCommitteeSession(
  allowedRoles: SpmbRole[] = ['ADMIN', 'PELAYANAN', 'BENDAHARA']
): Promise<CommitteeAuthResult> {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return {
        ok: false,
        response: NextResponse.json(
          { ok: false, message: 'Sesi panitia tidak ditemukan atau telah berakhir. Silakan masuk ulang.' },
          { status: 401 }
        ),
      };
    }

    const rawRole = user.app_metadata?.spmb_role;
    if (typeof rawRole !== 'string' || !VALID_ROLES.has(rawRole as SpmbRole)) {
      return {
        ok: false,
        response: NextResponse.json(
          { ok: false, message: 'Akun ini tidak memiliki hak akses Panitia SPMB.' },
          { status: 403 }
        ),
      };
    }

    const role = rawRole as SpmbRole;
    if (!allowedRoles.includes(role)) {
      return {
        ok: false,
        response: NextResponse.json(
          { ok: false, message: `Akses ditolak untuk peran ${role}.` },
          { status: 403 }
        ),
      };
    }

    const admin = getSupabaseAdmin();
    const { data: profile, error: profError } = await admin
      .from('spmb_committee_profiles')
      .select('user_id, username, full_name, title, role, wa_number, is_active')
      .eq('user_id', user.id)
      .maybeSingle();

    if (profError || !profile || !profile.is_active) {
      return {
        ok: false,
        response: NextResponse.json(
          { ok: false, message: 'Profil panitia tidak aktif atau belum terdaftar di sistem SPMB.' },
          { status: 403 }
        ),
      };
    }

    return {
      ok: true,
      userId: user.id,
      email: user.email || '',
      role,
      profile: profile as CommitteeProfile,
    };
  } catch (err) {
    console.error('[spmb-auth] error:', err);
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, message: 'Gagal memverifikasi sesi panitia.' },
        { status: 500 }
      ),
    };
  }
}

export interface CommitteeActorSession {
  userId: string;
  email: string;
  role: SpmbRole;
  profile: CommitteeProfile;
}

/**
 * Returns the active committee session if signed in, or null for public visitors.
 */
export async function getOptionalCommitteeSession(): Promise<CommitteeActorSession | null> {
  try {
    const auth = await requireCommitteeSession(['ADMIN', 'PELAYANAN', 'BENDAHARA']);
    if (!auth.ok) return null;
    return {
      userId: auth.userId,
      email: auth.email,
      role: auth.role,
      profile: auth.profile,
    };
  } catch {
    return null;
  }
}
