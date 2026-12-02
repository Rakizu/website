import 'server-only';
import { parseCmsRole } from '@/lib/auth/session';
import { normalizeStaffUsername } from '@/lib/auth/staff-utils';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

export type CmsRoleOption = 'publisher' | 'writer' | 'none';
export type SpmbRoleOption = 'ADMIN' | 'PELAYANAN' | 'BENDAHARA' | 'none';

export interface StaffMemberRecord {
  userId: string;
  email: string;
  username: string;
  fullName: string;
  title: string;
  waNumber: string;
  cmsRole: CmsRoleOption;
  spmbRole: SpmbRoleOption;
  isActive: boolean;
  emailConfirmed: boolean;
  lastSignInAt: string | null;
  createdAt: string;
}

const SPMB_VALID_ROLES = new Set(['ADMIN', 'PELAYANAN', 'BENDAHARA']);

export function parseSpmbRoleOption(raw: unknown): SpmbRoleOption {
  if (typeof raw === 'string' && SPMB_VALID_ROLES.has(raw)) {
    return raw as SpmbRoleOption;
  }
  return 'none';
}

export function resolveDefaultStaffTitle(
  cmsRole: CmsRoleOption,
  spmbRole: SpmbRoleOption
): string {
  if (cmsRole === 'publisher') return 'Publisher & Admin Web';
  if (cmsRole === 'writer') return 'Penulis Berita';
  if (spmbRole === 'ADMIN') return 'Admin SPMB';
  if (spmbRole === 'BENDAHARA') return 'Bendahara SPMB';
  if (spmbRole === 'PELAYANAN') return 'Panitia Pelayanan SPMB';
  return 'Staf Sekolah';
}

/**
 * Aggregates Supabase Auth users with structured CMS and SPMB staff profile tables.
 */
export async function listAllStaffRows(): Promise<{
  members: StaffMemberRecord[];
  cmsProfilesReady: boolean;
}> {
  const admin = getSupabaseAdmin();
  const [authRes, cmsRes, spmbRes] = await Promise.all([
    admin.auth.admin.listUsers({ page: 1, perPage: 200 }),
    admin.from('cms_staff_profiles').select('*'),
    admin.from('spmb_committee_profiles').select('*'),
  ]);

  if (authRes.error) {
    throw new Error(authRes.error.message || 'Gagal membaca daftar pengguna Supabase Auth.');
  }

  // Missing cms_staff_profiles is tolerated before migration 202612020002 runs in SQL Editor.
  const cmsProfilesReady = !cmsRes.error;
  const cmsByUid = new Map<string, Record<string, unknown>>(
    (cmsRes.data || []).map((row) => [String(row.user_id), row])
  );
  const spmbByUid = new Map<string, Record<string, unknown>>(
    (spmbRes.data || []).map((row) => [String(row.user_id), row])
  );

  const members: StaffMemberRecord[] = (authRes.data?.users || []).map((user) => {
    const cmsRow = cmsByUid.get(user.id);
    const spmbRow = spmbByUid.get(user.id);
    const cmsRole: CmsRoleOption = parseCmsRole(user.app_metadata?.cms_role) ?? 'none';
    const spmbRole: SpmbRoleOption = parseSpmbRoleOption(user.app_metadata?.spmb_role);
    const emailLocal = (user.email || 'staf').split('@')[0];

    const username =
      (typeof cmsRow?.username === 'string' && cmsRow.username) ||
      (typeof spmbRow?.username === 'string' && spmbRow.username) ||
      normalizeStaffUsername(emailLocal);

    const fullName =
      (typeof cmsRow?.full_name === 'string' && cmsRow.full_name) ||
      (typeof spmbRow?.full_name === 'string' && spmbRow.full_name) ||
      emailLocal;

    const title =
      (typeof cmsRow?.title === 'string' && cmsRow.title) ||
      (typeof spmbRow?.title === 'string' && spmbRow.title) ||
      resolveDefaultStaffTitle(cmsRole, spmbRole);

    const waNumber =
      (typeof cmsRow?.wa_number === 'string' && cmsRow.wa_number) ||
      (typeof spmbRow?.wa_number === 'string' && spmbRow.wa_number) ||
      '';

    const cmsActive = typeof cmsRow?.is_active === 'boolean' ? cmsRow.is_active : true;
    const spmbActive = typeof spmbRow?.is_active === 'boolean' ? spmbRow.is_active : true;

    return {
      userId: user.id,
      email: user.email || '',
      username,
      fullName,
      title,
      waNumber,
      cmsRole,
      spmbRole,
      isActive: cmsRow ? cmsActive : spmbRow ? spmbActive : true,
      emailConfirmed: Boolean(user.email_confirmed_at),
      lastSignInAt: user.last_sign_in_at || null,
      createdAt: user.created_at,
    };
  });

  members.sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));
  return { members, cmsProfilesReady };
}
