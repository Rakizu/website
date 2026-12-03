import React from 'react';
import { headers } from 'next/headers';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { fetchActiveAcademicYear } from '@/lib/spmb/bundle-server';
import { getOptionalCommitteeSession } from '@/lib/spmb/auth';
import { buildSchoolHomeHref, buildSpmbHref, isSpmbHost } from '@/lib/site-urls';
import {
  DEFAULT_PREPARATION_MESSAGE,
  SPMB_BERKAS_SPEC,
  SPMB_DEFAULT_SETTINGS,
  normalizeWavesWithWita,
  type SpmbBootstrapData,
  type SpmbRefSchool,
  type WaveSummary,
} from '@/lib/spmb/constants';
import {
  SpmbMaintenanceCard,
  SpmbPreviewBanner,
} from '@/components/spmb/SpmbMaintenanceCard';
import { SpmbWizard } from '@/components/spmb/SpmbWizard';

export const dynamic = 'force-dynamic';

export default async function SpmbPage({
  searchParams,
}: {
  searchParams: Promise<{ nama?: string; ortu?: string; wa?: string }>;
}) {
  const [sp, headerStore] = await Promise.all([searchParams, headers()]);
  const host = headerStore.get('x-forwarded-host') || headerStore.get('host');
  const onSpmbHost = headerStore.get('x-spmb-host') === '1' || isSpmbHost(host);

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
        waves: normalizeWavesWithWita(
          ((wavesData || []) as WaveSummary[]).filter(Boolean),
          activeYear.school_settings.kuota_total_spmb || 0
        ),
        initialSchools: (schoolsData || []) as SpmbRefSchool[],
        berkasSpec: SPMB_BERKAS_SPEC,
      };
    }
  } catch {
    // Render honest empty state if DB is temporarily unreachable.
  }

  const isPrepMode = Boolean(bootstrap.activeYear.school_settings.mode_persiapan);
  const committee = isPrepMode ? await getOptionalCommitteeSession() : null;

  if (isPrepMode && !committee) {
    return (
      <SpmbMaintenanceCard
        schoolName={bootstrap.activeYear.school_settings.nama_sekolah}
        academicYearLabel={bootstrap.activeYear.label}
        npsn={bootstrap.activeYear.school_settings.npsn}
        message={
          bootstrap.activeYear.school_settings.pesan_persiapan || DEFAULT_PREPARATION_MESSAGE
        }
        waPelayanan={bootstrap.activeYear.school_settings.wa_pelayanan}
        schoolHomeUrl={buildSchoolHomeHref(host)}
      />
    );
  }

  return (
    <>
      {isPrepMode && committee ? (
        <SpmbPreviewBanner
          actorName={committee.profile.full_name}
          panitiaHref={onSpmbHost ? '/panitia' : buildSpmbHref('/panitia', host)}
        />
      ) : null}
      <SpmbWizard
        initialBootstrap={bootstrap}
        prefill={{
          nama: typeof sp.nama === 'string' ? sp.nama : undefined,
          ortu: typeof sp.ortu === 'string' ? sp.ortu : undefined,
          wa: typeof sp.wa === 'string' ? sp.wa : undefined,
        }}
      />
    </>
  );
}
