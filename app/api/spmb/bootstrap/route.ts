import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { SPMB_BERKAS_SPEC, normalizeWavesWithWita, type WaveSummary } from '@/lib/spmb/constants';
import { fetchActiveAcademicYear } from '@/lib/spmb/bundle-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const admin = getSupabaseAdmin();
    const activeYear = await fetchActiveAcademicYear(admin);

    if (!activeYear) {
      return NextResponse.json(
        {
          ok: false,
          message: 'Tahun ajaran SPMB aktif belum dikonfigurasi oleh admin.',
        },
        { status: 404 }
      );
    }

    const [{ data: wavesData, error: wavesErr }, { data: schoolsData }] = await Promise.all([
      admin.rpc('spmb_rpc_waves_summary', { p_academic_year_id: activeYear.id }),
      admin
        .from('spmb_ref_schools')
        .select('npsn, school_name, level, school_status, address, district, regency, province, source')
        .order('school_name', { ascending: true })
        .limit(25),
    ]);

    if (wavesErr) {
      console.error('[spmb/bootstrap] waves error:', wavesErr);
    }

    const normalizedWaves = normalizeWavesWithWita(
      ((wavesData || []) as WaveSummary[]).filter(Boolean),
      activeYear.school_settings.kuota_total_spmb || 0
    );

    return NextResponse.json({
      ok: true,
      activeYear: {
        id: activeYear.id,
        code: activeYear.code,
        prefix_year: activeYear.prefix_year,
        label: activeYear.label,
        school_settings: activeYear.school_settings,
      },
      waves: normalizedWaves,
      initialSchools: schoolsData || [],
      berkasSpec: SPMB_BERKAS_SPEC,
    });
  } catch (err) {
    console.error('[spmb/bootstrap] fatal error:', err);
    return NextResponse.json(
      { ok: false, message: 'Gagal memuat konfigurasi portal SPMB.' },
      { status: 500 }
    );
  }
}
