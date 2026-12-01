import type { Metadata } from 'next';
import React from 'react';
import { SpmbPortalShell } from '@/components/spmb/SpmbPortalShell';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { fetchActiveAcademicYear } from '@/lib/spmb/bundle-server';
import { SPMB_DEFAULT_SETTINGS } from '@/lib/spmb/constants';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'SPMB - SMP IT Thoriqul Jannah 2027/2028',
  description: 'Portal resmi Sistem Penerimaan Murid Baru SMP IT Thoriqul Jannah.',
};

export default async function SpmbLayout({ children }: { children: React.ReactNode }) {
  let schoolName = SPMB_DEFAULT_SETTINGS.nama_sekolah;
  let academicYearCode = '2027/2028';
  let npsn = SPMB_DEFAULT_SETTINGS.npsn;
  let address = SPMB_DEFAULT_SETTINGS.alamat;
  let waPelayanan = SPMB_DEFAULT_SETTINGS.wa_pelayanan;

  try {
    const admin = getSupabaseAdmin();
    const activeYear = await fetchActiveAcademicYear(admin);
    if (activeYear) {
      academicYearCode = activeYear.code;
      schoolName = activeYear.school_settings.nama_sekolah;
      npsn = activeYear.school_settings.npsn;
      address = activeYear.school_settings.alamat;
      waPelayanan = activeYear.school_settings.wa_pelayanan;
    }
  } catch {
    // Fallback gracefully to canonical defaults if DB env is temporarily unreachable.
  }

  return (
    <SpmbPortalShell
      schoolName={schoolName}
      academicYearCode={academicYearCode}
      npsn={npsn}
      address={address}
      waPelayanan={waPelayanan}
    >
      {children}
    </SpmbPortalShell>
  );
}
