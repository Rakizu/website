import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  maskFullNameForPublic,
  mergeSchoolSettings,
  verifyParentCodeMatch,
  type AcademicYearRow,
} from '@/lib/spmb/constants';
import { buildRegistrantBundle } from '@/lib/spmb/bundle-server';

const COMMITTEE_ROLES = new Set(['ADMIN', 'PELAYANAN', 'BENDAHARA']);

export async function GET(request: NextRequest) {
  try {
    const token = (new URL(request.url).searchParams.get('scan') || '').trim();
    if (!token) {
      return NextResponse.json(
        { ok: false, message: 'Parameter scan QR tidak tersedia.' },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const { data: regRaw } = await admin
      .from('spmb_registrants')
      .select('id, academic_year_id, wave_id, full_name, registration_status, payment_status')
      .eq('qr_verify_token', token)
      .maybeSingle();

    if (!regRaw) {
      return NextResponse.json(
        { ok: false, message: 'Token QR Code tidak ditemukan atau tidak valid.' },
        { status: 404 }
      );
    }

    // Upgrade response automatically to COMMITTEE tier when opened by signed-in panitia.
    try {
      const serverClient = await createSupabaseServerClient();
      const {
        data: { user },
      } = await serverClient.auth.getUser();
      const role = user?.app_metadata?.spmb_role;
      if (user && typeof role === 'string' && COMMITTEE_ROLES.has(role)) {
        const { data: prof } = await admin
          .from('spmb_committee_profiles')
          .select('is_active')
          .eq('user_id', user.id)
          .maybeSingle();
        if (prof?.is_active) {
          const bundle = await buildRegistrantBundle(admin, regRaw.id, {
            includeAuditLogs: false,
            includeSignedUrls: true,
          });
          if (bundle) {
            return NextResponse.json({
              ok: true,
              tier: 'COMMITTEE',
              role,
              bundle,
            });
          }
        }
      }
    } catch {
      // Unauthenticated visitor safely remains on PUBLIC tier.
    }

    const [{ data: yearRaw }, { data: waveRaw }] = await Promise.all([
      admin
        .from('spmb_academic_years')
        .select('code, label, school_settings')
        .eq('id', regRaw.academic_year_id)
        .maybeSingle(),
      admin
        .from('spmb_admission_waves')
        .select('code, name')
        .eq('id', regRaw.wave_id)
        .maybeSingle(),
    ]);

    const settings = mergeSchoolSettings((yearRaw as AcademicYearRow | null)?.school_settings);

    return NextResponse.json({
      ok: true,
      tier: 'PUBLIC',
      publicSummary: {
        masked_name: maskFullNameForPublic(regRaw.full_name),
        academic_year_code: yearRaw?.code || '2027/2028',
        academic_year_label: yearRaw?.label || 'Tahun Ajaran 2027/2028',
        wave_name: waveRaw?.name || '-',
        registration_status: regRaw.registration_status,
        payment_status: regRaw.payment_status,
        school_name: settings.nama_sekolah,
        wa_pelayanan: settings.wa_pelayanan,
      },
    });
  } catch (err) {
    console.error('[spmb/qr-verify] GET error:', err);
    return NextResponse.json(
      { ok: false, message: 'Gagal memeriksa keabsahan token QR.' },
      { status: 500 }
    );
  }
}

const unlockSchema = z.object({
  scan_token: z.string().trim().min(8),
  verification_code: z.string().trim().min(4, 'Masukkan minimal 4 digit akhir WA atau NIK anak.'),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = unlockSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message || 'Kode verifikasi tidak valid.' },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const { data: regRaw } = await admin
      .from('spmb_registrants')
      .select('id, parent_wa_phone, student_nik')
      .eq('qr_verify_token', parsed.data.scan_token)
      .maybeSingle();

    if (!regRaw || !verifyParentCodeMatch(regRaw, parsed.data.verification_code)) {
      return NextResponse.json(
        { ok: false, message: '4 digit akhir nomor WA atau NIK calon murid tidak sesuai.' },
        { status: 403 }
      );
    }

    const bundle = await buildRegistrantBundle(admin, regRaw.id, {
      includeAuditLogs: false,
      includeSignedUrls: true,
    });

    if (!bundle) {
      return NextResponse.json(
        { ok: false, message: 'Gagal memuat data pendaftar.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      tier: 'PARENT',
      bundle,
    });
  } catch (err) {
    console.error('[spmb/qr-verify] POST error:', err);
    return NextResponse.json(
      { ok: false, message: 'Gagal memverifikasi kepemilikan QR.' },
      { status: 500 }
    );
  }
}
