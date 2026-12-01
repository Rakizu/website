import React from 'react';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { fetchActiveAcademicYear } from '@/lib/spmb/bundle-server';
import {
  SPMB_BERKAS_SPEC,
  SPMB_DEFAULT_SETTINGS,
  type SpmbBootstrapData,
  type SpmbRefSchool,
  type WaveSummary,
} from '@/lib/spmb/constants';
import { SpmbWizard } from '@/components/spmb/SpmbWizard';

export const dynamic = 'force-dynamic';

export default async function SpmbPage({
  searchParams,
}: {
  searchParams: Promise<{ nama?: string; ortu?: string; wa?: string }>;
}) {
  const sp = await searchParams;

  let bootstrap: SpmbBootstrapData = {
    activeYear: {
      id: '',
      code: '2027/2028',
      prefix_year: '2027',
      label: 'Tahun Ajaran 2027/2028',
      school_settings: SPMB_DEFAULT_SETTINGS,
    },
    waves: [],
    initialSchools: [],
    berkasSpec: SPMB_BERKAS_SPEC,
  };

  try {
    const admin = getSupabaseAdmin();
    const activeYear = await fetchActiveAcademicYear(admin);
    if (activeYear) {
      const [{ data: wavesData }, { data: schoolsData }] = await Promise.all([
        admin.rpc('spmb_rpc_waves_summary', { p_academic_year_id: activeYear.id }),
        admin
          .from('spmb_ref_schools')
          .select('npsn, school_name, level, school_status, address, district, regency, province, source')
          .order('school_name', { ascending: true })
          .limit(25),
      ]);

      bootstrap = {
        activeYear: {
          id: activeYear.id,
          code: activeYear.code,
          prefix_year: activeYear.prefix_year,
          label: activeYear.label,
          school_settings: activeYear.school_settings,
        },
        waves: (wavesData || []) as WaveSummary[],
        initialSchools: (schoolsData || []) as SpmbRefSchool[],
        berkasSpec: SPMB_BERKAS_SPEC,
      };
    }
  } catch {
    // Render honest empty state if DB is temporarily unreachable.
  }

  return (
    <SpmbWizard
      initialBootstrap={bootstrap}
      prefill={{
        nama: typeof sp.nama === 'string' ? sp.nama : undefined,
        ortu: typeof sp.ortu === 'string' ? sp.ortu : undefined,
        wa: typeof sp.wa === 'string' ? sp.wa : undefined,
      }}
    />
  );
}
