import type { Metadata } from 'next';
import React from 'react';
import { headers } from 'next/headers';
import { SpmbPortalShell } from '@/components/spmb/SpmbPortalShell';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { fetchActiveAcademicYear } from '@/lib/spmb/bundle-server';
import { getIdentitasData } from '@/lib/cms/identitas';
import { SPMB_DEFAULT_SETTINGS } from '@/lib/spmb/constants';
import { buildSchoolHomeHref, isSpmbHost } from '@/lib/site-urls';

export const dynamic = 'force-dynamic';

async function loadSpmbLayoutContext() {
  const { sekolah } = await getIdentitasData().catch(() => ({
    sekolah: {
      nama: SPMB_DEFAULT_SETTINGS.nama_sekolah,
      npsn: SPMB_DEFAULT_SETTINGS.npsn,
      alamat: SPMB_DEFAULT_SETTINGS.alamat,
      tahunAjaran: '2027/2028',
    },
  }));

  let schoolName = sekolah.nama || SPMB_DEFAULT_SETTINGS.nama_sekolah;
  let academicYearCode = sekolah.tahunAjaran || '2027/2028';
  let npsn = sekolah.npsn || SPMB_DEFAULT_SETTINGS.npsn;
  let address = sekolah.alamat || SPMB_DEFAULT_SETTINGS.alamat;
  let waPelayanan = SPMB_DEFAULT_SETTINGS.wa_pelayanan;

  try {
    const admin = getSupabaseAdmin();
    const activeYear = await fetchActiveAcademicYear(admin);
    if (activeYear) {
      academicYearCode = activeYear.code;
      schoolName = activeYear.school_settings.nama_sekolah || schoolName;
      npsn = activeYear.school_settings.npsn || npsn;
      address = activeYear.school_settings.alamat || address;
      waPelayanan = activeYear.school_settings.wa_pelayanan;
    }
  } catch {
    // Fallback gracefully to CMS/canonical defaults when SPMB DB is unreachable.
  }

  return { schoolName, academicYearCode, npsn, address, waPelayanan };
}

export async function generateMetadata(): Promise<Metadata> {
  const { schoolName, academicYearCode } = await loadSpmbLayoutContext();
  return {
    title: `SPMB - ${schoolName} ${academicYearCode}`,
    description: `Portal resmi Sistem Penerimaan Murid Baru ${schoolName}.`,
  };
}

export default async function SpmbLayout({ children }: { children: React.ReactNode }) {
  const [{ schoolName, academicYearCode, npsn, address, waPelayanan }, headerStore] =
    await Promise.all([loadSpmbLayoutContext(), headers()]);

  const host = headerStore.get('x-forwarded-host') || headerStore.get('host');
  const onSpmbHost = headerStore.get('x-spmb-host') === '1' || isSpmbHost(host);
  const schoolHomeUrl = buildSchoolHomeHref(host);

  return (
    <SpmbPortalShell
      schoolName={schoolName}
      academicYearCode={academicYearCode}
      npsn={npsn}
      address={address}
      waPelayanan={waPelayanan}
      onSpmbHost={onSpmbHost}
      schoolHomeUrl={schoolHomeUrl}
    >
      {children}
    </SpmbPortalShell>
  );
}
