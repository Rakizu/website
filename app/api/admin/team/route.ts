import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireSessionRole, parseCmsRole } from '@/lib/auth/session';
import {
  buildDefaultStaffEmail,
  generateReadableStaffPassword,
  normalizeStaffUsername,
} from '@/lib/auth/staff-utils';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { normalizeIdPhone } from '@/lib/spmb/constants';

export const dynamic = 'force-dynamic';

type CmsRoleOption = 'publisher' | 'writer' | 'none';
type SpmbRoleOption = 'ADMIN' | 'PELAYANAN' | 'BENDAHARA' | 'none';

const createMemberSchema = z.object({
  email: z.string().trim().optional().default(''),
  username: z.string().trim().min(3, 'Username minimal 3 karakter.').max(40),
  password: z.string().optional().default(''),
  fullName: z.string().trim().min(2, 'Nama lengkap wajib diisi.').max(120),
  title: z.string().trim().max(120).optional().default(''),
  waNumber: z.string().trim().max(30).optional().default(''),
  cmsRole: z.enum(['publisher', 'writer', 'none']),
  spmbRole: z.enum(['ADMIN', 'PELAYANAN', 'BENDAHARA', 'none']).optional().default('none'),
});

const patchMemberSchema = z.object({
  userId: z.string().uuid('ID pengguna tidak valid.'),
  username: z.string().trim().min(3).max(40).optional(),
  fullName: z.string().trim().min(2).max(120).optional(),
  title: z.string().trim().max(120).optional(),
  waNumber: z.string().trim().max(30).optional(),
  cmsRole: z.enum(['publisher', 'writer', 'none']).optional(),
  spmbRole: z.enum(['ADMIN', 'PELAYANAN', 'BENDAHARA', 'none']).optional(),
  isActive: z.boolean().optional(),
  resetPassword: z.boolean().optional(),
  newPassword: z.string().optional(),
});

const SPMB_VALID_ROLES = new Set(['ADMIN', 'PELAYANAN', 'BENDAHARA']);

function parseSpmbRoleOption(raw: unknown): SpmbRoleOption {
  if (typeof raw === 'string' && SPMB_VALID_ROLES.has(raw)) {
    return raw as SpmbRoleOption;
  }
  return 'none';
}

function resolveDefaultTitle(cmsRole: CmsRoleOption, spmbRole: SpmbRoleOption): string {
  if (cmsRole === 'publisher') return 'Publisher & Admin Web';
  if (cmsRole === 'writer') return 'Penulis Berita';
  if (spmbRole === 'ADMIN') return 'Admin SPMB';
  if (spmbRole === 'BENDAHARA') return 'Bendahara SPMB';
  if (spmbRole === 'PELAYANAN') return 'Panitia Pelayanan SPMB';
  return 'Staf Sekolah';
}

async function listAllStaffRows() {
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

  const members = (authRes.data?.users || []).map((user) => {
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
      resolveDefaultTitle(cmsRole, spmbRole);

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

export async function GET(request: Request) {
  const auth = await requireSessionRole(
    ['publisher'],
    'Hanya Publisher yang berhak melihat daftar akun tim.',
    request
  );
  if (!auth.ok) return auth.response;

  try {
    const { members, cmsProfilesReady } = await listAllStaffRows();
    return NextResponse.json({ success: true, members, cmsProfilesReady }, { status: 200 });
  } catch (err) {
    console.error('[api/admin/team] GET error:', err);
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Gagal memuat daftar akun.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireSessionRole(
    ['publisher'],
    'Hanya Publisher yang berhak membuat akun tim baru.',
    request
  );
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = createMemberSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || 'Data akun tidak valid.' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (input.cmsRole === 'none' && input.spmbRole === 'none') {
      return NextResponse.json(
        { success: false, message: 'Pilih minimal satu peran CMS atau SPMB untuk akun baru.' },
        { status: 400 }
      );
    }

    const username = normalizeStaffUsername(input.username);
    const resolvedEmail = input.email
      ? input.email.toLowerCase()
      : buildDefaultStaffEmail(username);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resolvedEmail)) {
      return NextResponse.json(
        { success: false, message: 'Format email tidak valid.' },
        { status: 400 }
      );
    }

    const trimmedPwd = input.password.trim();
    if (trimmedPwd.length > 0 && trimmedPwd.length < 8) {
      return NextResponse.json(
        { success: false, message: 'Kata sandi minimal 8 karakter bila diisi manual.' },
        { status: 400 }
      );
    }
    const finalPassword = trimmedPwd || generateReadableStaffPassword(12);
    const waNumber = input.waNumber ? normalizeIdPhone(input.waNumber) : '';
    const finalTitle = input.title || resolveDefaultTitle(input.cmsRole, input.spmbRole);

    const appMetadata: Record<string, unknown> = {};
    if (input.cmsRole !== 'none') appMetadata.cms_role = input.cmsRole;
    if (input.spmbRole !== 'none') appMetadata.spmb_role = input.spmbRole;

    const admin = getSupabaseAdmin();
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: resolvedEmail,
      password: finalPassword,
      email_confirm: true,
      app_metadata: appMetadata,
    });

    if (createErr || !created.user) {
      return NextResponse.json(
        { success: false, message: createErr?.message || 'Gagal mendaftarkan user di Supabase Auth.' },
        { status: 400 }
      );
    }

    const uid = created.user.id;

    if (input.cmsRole !== 'none') {
      const { error: cmsProfErr } = await admin.from('cms_staff_profiles').insert({
        user_id: uid,
        username,
        full_name: input.fullName,
        title: finalTitle,
        cms_role: input.cmsRole,
        wa_number: waNumber,
        is_active: true,
      });
      if (cmsProfErr) {
        await admin.auth.admin.deleteUser(uid);
        return NextResponse.json(
          { success: false, message: `Gagal menyimpan profil CMS: ${cmsProfErr.message}` },
          { status: 400 }
        );
      }
    }

    if (input.spmbRole !== 'none') {
      const { error: spmbProfErr } = await admin.from('spmb_committee_profiles').insert({
        user_id: uid,
        username,
        full_name: input.fullName,
        title: finalTitle,
        role: input.spmbRole,
        wa_number: waNumber,
        is_active: true,
      });
      if (spmbProfErr) {
        await admin.auth.admin.deleteUser(uid);
        return NextResponse.json(
          { success: false, message: `Gagal menyimpan profil panitia SPMB: ${spmbProfErr.message}` },
          { status: 400 }
        );
      }
    }

    const { members } = await listAllStaffRows();
    return NextResponse.json(
      {
        success: true,
        members,
        oneTimeCredential: {
          userId: uid,
          fullName: input.fullName,
          username,
          email: resolvedEmail,
          password: finalPassword,
          cmsRole: input.cmsRole,
          spmbRole: input.spmbRole,
          waNumber,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[api/admin/team] POST error:', err);
    return NextResponse.json(
      { success: false, message: 'Terjadi kesalahan saat membuat akun baru.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireSessionRole(
    ['publisher'],
    'Hanya Publisher yang berhak memperbarui peran atau sandi akun.',
    request
  );
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = patchMemberSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || 'Data pembaruan tidak valid.' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (input.userId === auth.userId) {
      if (input.isActive === false) {
        return NextResponse.json(
          { success: false, message: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' },
          { status: 400 }
        );
      }
      if (input.cmsRole && input.cmsRole !== 'publisher') {
        return NextResponse.json(
          { success: false, message: 'Anda tidak dapat menurunkan peran Publisher milik sendiri.' },
          { status: 400 }
        );
      }
    }

    const admin = getSupabaseAdmin();
    const { data: targetRes, error: fetchErr } = await admin.auth.admin.getUserById(input.userId);
    if (fetchErr || !targetRes?.user) {
      return NextResponse.json(
        { success: false, message: 'Akun pengguna tidak ditemukan.' },
        { status: 404 }
      );
    }

    const targetUser = targetRes.user;
    const currentCmsRole: CmsRoleOption = parseCmsRole(targetUser.app_metadata?.cms_role) ?? 'none';
    const currentSpmbRole: SpmbRoleOption = parseSpmbRoleOption(targetUser.app_metadata?.spmb_role);

    const nextCmsRole = input.cmsRole ?? currentCmsRole;
    const nextSpmbRole = input.spmbRole ?? currentSpmbRole;

    if (nextCmsRole === 'none' && nextSpmbRole === 'none') {
      return NextResponse.json(
        { success: false, message: 'Akun aktif harus memiliki minimal satu peran CMS atau SPMB.' },
        { status: 400 }
      );
    }

    const [cmsExistingRes, spmbExistingRes] = await Promise.all([
      admin.from('cms_staff_profiles').select('*').eq('user_id', input.userId).maybeSingle(),
      admin.from('spmb_committee_profiles').select('*').eq('user_id', input.userId).maybeSingle(),
    ]);

    const emailLocal = (targetUser.email || 'staf').split('@')[0];
    const nextUsername = input.username
      ? normalizeStaffUsername(input.username)
      : cmsExistingRes.data?.username ||
        spmbExistingRes.data?.username ||
        normalizeStaffUsername(emailLocal);
    const nextFullName =
      input.fullName ||
      cmsExistingRes.data?.full_name ||
      spmbExistingRes.data?.full_name ||
      emailLocal;
    const nextTitle =
      input.title ||
      cmsExistingRes.data?.title ||
      spmbExistingRes.data?.title ||
      resolveDefaultTitle(nextCmsRole, nextSpmbRole);
    const nextWaNumber =
      input.waNumber !== undefined
        ? normalizeIdPhone(input.waNumber)
        : cmsExistingRes.data?.wa_number || spmbExistingRes.data?.wa_number || '';
    const nextIsActive =
      input.isActive !== undefined
        ? input.isActive
        : typeof cmsExistingRes.data?.is_active === 'boolean'
          ? cmsExistingRes.data.is_active
          : typeof spmbExistingRes.data?.is_active === 'boolean'
            ? spmbExistingRes.data.is_active
            : true;

    const nextAppMetadata: Record<string, unknown> = {
      ...(targetUser.app_metadata || {}),
      cms_role: nextCmsRole === 'none' ? null : nextCmsRole,
      spmb_role: nextSpmbRole === 'none' ? null : nextSpmbRole,
    };

    const trimmedNewPwd = input.newPassword?.trim() || '';
    if (trimmedNewPwd.length > 0 && trimmedNewPwd.length < 8) {
      return NextResponse.json(
        { success: false, message: 'Kata sandi baru minimal 8 karakter.' },
        { status: 400 }
      );
    }
    const generatedNewPassword =
      trimmedNewPwd || (input.resetPassword ? generateReadableStaffPassword(12) : '');

    const authPatch: {
      app_metadata: Record<string, unknown>;
      password?: string;
    } = {
      app_metadata: nextAppMetadata,
    };
    if (generatedNewPassword) {
      authPatch.password = generatedNewPassword;
    }

    const { error: updAuthErr } = await admin.auth.admin.updateUserById(input.userId, authPatch);
    if (updAuthErr) {
      return NextResponse.json(
        { success: false, message: updAuthErr.message || 'Gagal memperbarui akun Supabase Auth.' },
        { status: 400 }
      );
    }

    if (nextCmsRole === 'none') {
      await admin.from('cms_staff_profiles').delete().eq('user_id', input.userId);
    } else {
      const { error: cmsUpsertErr } = await admin.from('cms_staff_profiles').upsert(
        {
          user_id: input.userId,
          username: nextUsername,
          full_name: nextFullName,
          title: nextTitle,
          cms_role: nextCmsRole,
          wa_number: nextWaNumber,
          is_active: nextIsActive,
        },
        { onConflict: 'user_id' }
      );
      if (cmsUpsertErr) {
        return NextResponse.json(
          { success: false, message: `Gagal memperbarui profil CMS: ${cmsUpsertErr.message}` },
          { status: 400 }
        );
      }
    }

    if (nextSpmbRole === 'none') {
      await admin.from('spmb_committee_profiles').delete().eq('user_id', input.userId);
    } else {
      const { error: spmbUpsertErr } = await admin.from('spmb_committee_profiles').upsert(
        {
          user_id: input.userId,
          username: nextUsername,
          full_name: nextFullName,
          title: nextTitle,
          role: nextSpmbRole,
          wa_number: nextWaNumber,
          is_active: nextIsActive,
        },
        { onConflict: 'user_id' }
      );
      if (spmbUpsertErr) {
        return NextResponse.json(
          { success: false, message: `Gagal memperbarui profil SPMB: ${spmbUpsertErr.message}` },
          { status: 400 }
        );
      }
    }

    const { members } = await listAllStaffRows();
    return NextResponse.json(
      {
        success: true,
        members,
        oneTimeCredential: generatedNewPassword
          ? {
              userId: input.userId,
              fullName: nextFullName,
              username: nextUsername,
              email: targetUser.email || '',
              password: generatedNewPassword,
              cmsRole: nextCmsRole,
              spmbRole: nextSpmbRole,
              waNumber: nextWaNumber,
            }
          : null,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('[api/admin/team] PATCH error:', err);
    return NextResponse.json(
      { success: false, message: 'Terjadi kesalahan saat memperbarui data akun.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requireSessionRole(
    ['publisher'],
    'Hanya Publisher yang berhak menghapus akun tim.',
    request
  );
  if (!auth.ok) return auth.response;

  try {
    const url = new URL(request.url);
    const queryUid = url.searchParams.get('userId') || '';
    const body = (await request.json().catch(() => null)) as { userId?: string } | null;
    const rawUserId = queryUid || body?.userId || '';

    const parsedUid = z.string().uuid('ID pengguna tidak valid.').safeParse(rawUserId);
    if (!parsedUid.success) {
      return NextResponse.json(
        { success: false, message: parsedUid.error.issues[0]?.message || 'ID tidak valid.' },
        { status: 400 }
      );
    }

    if (parsedUid.data === auth.userId) {
      return NextResponse.json(
        { success: false, message: 'Anda tidak dapat menghapus akun Anda sendiri.' },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const { error } = await admin.auth.admin.deleteUser(parsedUid.data);
    if (error) {
      return NextResponse.json(
        { success: false, message: error.message || 'Gagal menghapus pengguna.' },
        { status: 400 }
      );
    }

    const { members } = await listAllStaffRows();
    return NextResponse.json({ success: true, members }, { status: 200 });
  } catch (err) {
    console.error('[api/admin/team] DELETE error:', err);
    return NextResponse.json(
      { success: false, message: 'Terjadi kesalahan saat menghapus akun.' },
      { status: 500 }
    );
  }
}
