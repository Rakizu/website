import React from 'react';
import { headers } from 'next/headers';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { fetchActiveAcademicYear } from '@/lib/spmb/bundle-server';
import { getOptionalCommitteeSession } from '@/lib/spmb/auth';
import { buildSchoolHomeHref, buildSpmbHref, isSpmbHost } from '@/lib/site-urls';
import { DEFAULT_PREPARATION_MESSAGE, SPMB_DEFAULT_SETTINGS } from '@/lib/spmb/constants';
import {
  SpmbMaintenanceCard,
  SpmbPreviewBanner,
} from '@/components/spmb/SpmbMaintenanceCard';
import { SpmbCheckStatusClient } from '@/components/spmb/SpmbCheckStatusClient';

export const dynamic = 'force-dynamic';

export default async function SpmbCheckStatusPage({
  searchParams,
}: {
  searchParams: Promise<{ no?: string }>;
}) {
  const [sp, headerStore] = await Promise.all([searchParams, headers()]);
  const host = headerStore.get('x-forwarded-host') || headerStore.get('host');
  const onSpmbHost = headerStore.get('x-spmb-host') === '1' || isSpmbHost(host);

  let isPrepMode = false;
  let yearLabel = 'Tahun Ajaran 2027/2028';
  let settings = SPMB_DEFAULT_SETTINGS;

  try {
    const admin = getSupabaseAdmin();
    const activeYear = await fetchActiveAcademicYear(admin);
    if (activeYear) {
      yearLabel = activeYear.label;
      settings = activeYear.school_settings;
      isPrepMode = Boolean(activeYear.school_settings.mode_persiapan);
    }
  } catch {
    // Allow page load if DB status check fails transiently.
  }

  const committee = isPrepMode ? await getOptionalCommitteeSession() : null;

  if (isPrepMode && !committee) {
    return (
      <SpmbMaintenanceCard
        schoolName={settings.nama_sekolah}
        academicYearLabel={yearLabel}
        npsn={settings.npsn}
        message={settings.pesan_persiapan || DEFAULT_PREPARATION_MESSAGE}
        waPelayanan={settings.wa_pelayanan}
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
      <SpmbCheckStatusClient initialRegNo={typeof sp.no === 'string' ? sp.no : ''} />
    </>
  );
}
