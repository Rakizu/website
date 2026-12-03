import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { requireCommitteeSession } from '@/lib/spmb/auth';
import { computeRequestIpHash } from '@/lib/spmb/ip-hash';
import { mergeSchoolSettings, toIntlWaPhone } from '@/lib/spmb/constants';
import { fetchActiveAcademicYear } from '@/lib/spmb/bundle-server';

export const dynamic = 'force-dynamic';

const settingsPatchSchema = z.object({
  academic_year_id: z.string().uuid().optional(),
  school_settings: z.object({
    nama_yayasan: z.string().trim().min(2).max(120).optional(),
    nama_sekolah: z.string().trim().min(2).max(120).optional(),
    npsn: z.string().trim().max(20).optional(),
    alamat: z.string().trim().max(240).optional(),
    email: z.string().trim().max(120).optional(),
    website: z.string().trim().max(120).optional(),
    tempat_ttd: z.string().trim().max(80).optional(),
    bank_nama: z.string().trim().max(100).optional(),
    bank_rekening: z.string().trim().max(80).optional(),
    bank_atas_nama: z.string().trim().max(120).optional(),
    nominal_pendaftaran: z.coerce.number().int().min(0).max(100_000_000).optional(),
    izinkan_bayar_tunai_sekolah: z.boolean().optional(),
    opsi_tunai_sekolah: z.array(z.string().trim().min(3).max(200)).optional(),
    mode_persiapan: z.boolean().optional(),
    pesan_persiapan: z.string().trim().max(400).optional(),
    kuota_total_spmb: z.coerce.number().int().min(0).max(5000).optional(),
    spp_bulanan_rp: z.coerce.number().int().min(0).max(100_000_000).optional(),
    ekskul_bulanan_rp: z.coerce.number().int().min(0).max(100_000_000).optional(),
    wa_pelayanan: z
      .array(
        z.object({
          nama: z.string().trim().min(2).max(100),
          nomor: z.string().trim().min(8).max(30),
        })
      )
      .optional(),
  }),
});

export async function GET() {
  const auth = await requireCommitteeSession(['ADMIN', 'PELAYANAN', 'BENDAHARA']);
  if (!auth.ok) return auth.response;

  const admin = getSupabaseAdmin();
  const activeYear = await fetchActiveAcademicYear(admin);
  if (!activeYear) {
    return NextResponse.json({ ok: false, message: 'Tahun ajaran aktif tidak ditemukan.' }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    academicYear: activeYear,
    school_settings: activeYear.school_settings,
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = settingsPatchSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message || 'Format pengaturan tidak valid.' },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const targetYearId =
      parsed.data.academic_year_id || (await fetchActiveAcademicYear(admin))?.id || null;

    if (!targetYearId) {
      return NextResponse.json({ ok: false, message: 'Tahun ajaran target tidak ditemukan.' }, { status: 404 });
    }

    const { data: yearRow, error: yErr } = await admin
      .from('spmb_academic_years')
      .select('*')
      .eq('id', targetYearId)
      .single();

    if (yErr || !yearRow) {
      return NextResponse.json({ ok: false, message: 'Tahun ajaran tidak ditemukan.' }, { status: 404 });
    }

    const prevSettings = mergeSchoolSettings(yearRow.school_settings);
    const incoming = parsed.data.school_settings;

    const merged = mergeSchoolSettings({
      ...prevSettings,
      ...incoming,
      wa_pelayanan: incoming.wa_pelayanan
        ? incoming.wa_pelayanan.map((w) => ({
            nama: w.nama,
            nomor: w.nomor,
            wa_intl: toIntlWaPhone(w.nomor),
          }))
        : prevSettings.wa_pelayanan,
    });

    const { error: updErr } = await admin
      .from('spmb_academic_years')
      .update({ school_settings: merged })
      .eq('id', targetYearId);

    if (updErr) {
      return NextResponse.json({ ok: false, message: updErr.message }, { status: 400 });
    }

    await admin.from('spmb_audit_logs').insert({
      academic_year_id: targetYearId,
      registrant_id: null,
      correlation_id: crypto.randomUUID(),
      actor_type: 'committee',
      actor_id: auth.profile.full_name,
      action: 'SCHOOL_SETTINGS_UPDATED',
      old_state: prevSettings as unknown as Record<string, unknown>,
      new_state: merged as unknown as Record<string, unknown>,
      ip_hash: computeRequestIpHash(request),
    });

    revalidatePath('/');
    revalidatePath('/spmb', 'layout');
    return NextResponse.json({ ok: true, school_settings: merged });
  } catch (err) {
    console.error('[spmb/panitia/settings] PATCH error:', err);
    return NextResponse.json({ ok: false, message: 'Gagal menyimpan pengaturan SPMB.' }, { status: 500 });
  }
}
