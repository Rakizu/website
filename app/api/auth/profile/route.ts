import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { getCmsSession } from '@/lib/auth/session';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { normalizeIdPhone } from '@/lib/spmb/constants';

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(120),
  title: z.string().trim().min(2, 'Jabatan minimal 2 karakter.').max(120),
  waNumber: z.string().trim().max(30).optional().default(''),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8, 'Kata sandi baru minimal 8 karakter.').max(100).optional(),
});

export async function PATCH(request: Request) {
  try {
    const session = await getCmsSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Autentikasi diperlukan.' },
        { status: 401 }
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = updateProfileSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || 'Data profil tidak valid.',
        },
        { status: 400 }
      );
    }

    const { fullName, title, waNumber, currentPassword, newPassword } = parsed.data;
    const normalizedWa = waNumber ? normalizeIdPhone(waNumber) : '';
    const admin = getSupabaseAdmin();

    let passwordUpdated = false;
    if (newPassword) {
      if (!currentPassword) {
        return NextResponse.json(
          { success: false, message: 'Masukkan kata sandi saat ini untuk mengganti sandi.' },
          { status: 400 }
        );
      }

      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const publicKey =
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!supabaseUrl || !publicKey) {
        return NextResponse.json(
          { success: false, message: 'Konfigurasi Supabase publik belum lengkap.' },
          { status: 503 }
        );
      }

      // Stateless verification avoids disturbing current SSR cookies before password mutation.
      const verifier = createClient(supabaseUrl, publicKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { error: verifyErr } = await verifier.auth.signInWithPassword({
        email: session.email,
        password: currentPassword,
      });
      if (verifyErr) {
        return NextResponse.json(
          { success: false, message: 'Kata sandi saat ini tidak sesuai.' },
          { status: 400 }
        );
      }

      const { error: pwdErr } = await admin.auth.admin.updateUserById(session.userId, {
        password: newPassword,
      });
      if (pwdErr) {
        return NextResponse.json(
          { success: false, message: pwdErr.message || 'Gagal memperbarui kata sandi.' },
          { status: 400 }
        );
      }
      passwordUpdated = true;
    }

    const { data: savedProfile, error: profErr } = await admin
      .from('cms_staff_profiles')
      .upsert(
        {
          user_id: session.userId,
          username: session.username,
          full_name: fullName,
          title,
          cms_role: session.role,
          wa_number: normalizedWa,
          is_active: true,
        },
        { onConflict: 'user_id' }
      )
      .select('user_id, username, full_name, title, cms_role, wa_number, is_active')
      .single();

    if (profErr) {
      return NextResponse.json(
        { success: false, message: profErr.message || 'Gagal menyimpan profil.' },
        { status: 500 }
      );
    }

    // Keep linked SPMB committee profile name/WA synchronized if one exists.
    if (session.hasSpmbAccess) {
      await admin
        .from('spmb_committee_profiles')
        .update({
          full_name: fullName,
          wa_number: normalizedWa,
        })
        .eq('user_id', session.userId);
    }

    return NextResponse.json(
      {
        success: true,
        passwordUpdated,
        profile: {
          userId: savedProfile.user_id,
          username: savedProfile.username,
          fullName: savedProfile.full_name,
          title: savedProfile.title,
          role: savedProfile.cms_role,
          waNumber: savedProfile.wa_number,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('[api/auth/profile] PATCH error:', err);
    return NextResponse.json(
      { success: false, message: 'Terjadi kesalahan saat memperbarui profil.' },
      { status: 500 }
    );
  }
}
