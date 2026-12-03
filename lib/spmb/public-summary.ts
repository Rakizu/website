import 'server-only';
import { cache } from 'react';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { fetchActiveAcademicYear, fetchNormalizedWavesForYear } from '@/lib/spmb/bundle-server';
import {
  DEFAULT_PREPARATION_MESSAGE,
  type WaPelayananItem,
} from '@/lib/spmb/constants';

export interface PublicOpenWaveSummary {
  name: string;
  start_date: string;
  end_date: string;
  remaining_quota: number;
  quota_max: number;
}

export interface PublicUpcomingWaveSummary {
  name: string;
  start_date: string;
  end_date: string;
}

export interface PublicSpmbSummary {
  available: boolean;
  activeYearCode: string;
  activeYearLabel: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  schoolSettings: {
    nama_yayasan: string;
    nama_sekolah: string;
    npsn: string;
    email: string;
    wa_pelayanan: WaPelayananItem[];
  };
  hasOpenWave: boolean;
  openWaves: PublicOpenWaveSummary[];
  upcomingWave: PublicUpcomingWaveSummary | null;
  totalQuota: number;
  totalRemainingQuota: number;
}

const EMPTY_SPMB_SUMMARY: PublicSpmbSummary = {
  available: false,
  activeYearCode: '',
  activeYearLabel: '',
  maintenanceMode: false,
  maintenanceMessage: '',
  schoolSettings: {
    nama_yayasan: '',
    nama_sekolah: '',
    npsn: '',
    email: '',
    wa_pelayanan: [],
  },
  hasOpenWave: false,
  openWaves: [],
  upcomingWave: null,
  totalQuota: 0,
  totalRemainingQuota: 0,
};

/**
 * Reads non-PII SPMB wave and year availability for public landing page sections.
 */
export const getPublicSpmbSummary = cache(async (): Promise<PublicSpmbSummary> => {
  try {
    const admin = getSupabaseAdmin();
    const activeYear = await fetchActiveAcademicYear(admin);
    if (!activeYear) {
      return EMPTY_SPMB_SUMMARY;
    }

    const kuotaTotalSpmb = activeYear.school_settings.kuota_total_spmb || 0;
    const { waves: allWaves, errorMessage } = await fetchNormalizedWavesForYear(
      admin,
      activeYear.id,
      kuotaTotalSpmb
    );

    if (errorMessage) {
      console.warn('[spmb/public-summary] waves query warning:', errorMessage);
    }

    const openWaves: PublicOpenWaveSummary[] = allWaves
      .filter(
        (w) =>
          w &&
          w.status === 'BUKA' &&
          (w.remaining_quota > 0 || w.remaining_quota === -1)
      )
      .map((w) => ({
        name: String(w.name || ''),
        start_date: String(w.start_date || ''),
        end_date: String(w.end_date || ''),
        remaining_quota: Number(w.remaining_quota ?? 0),
        quota_max: Number(w.quota_max || 0),
      }));

    const upcomingRaw = allWaves.find((w) => w && w.status === 'BELUM_BUKA') || null;
    const upcomingWave: PublicUpcomingWaveSummary | null = upcomingRaw
      ? {
          name: String(upcomingRaw.name || ''),
          start_date: String(upcomingRaw.start_date || ''),
          end_date: String(upcomingRaw.end_date || ''),
        }
      : null;

    const totalUsed = allWaves.reduce((sum, w) => sum + Math.max(0, Number(w.used_count || 0)), 0);
    const waveQuotaSum = allWaves.reduce((sum, w) => sum + Math.max(0, Number(w.quota_max || 0)), 0);
    const totalQuota = kuotaTotalSpmb > 0 ? kuotaTotalSpmb : waveQuotaSum;
    const totalRemainingQuota = totalQuota > 0 ? Math.max(totalQuota - totalUsed, 0) : -1;

    return {
      available: true,
      activeYearCode: activeYear.code,
      activeYearLabel: activeYear.label,
      maintenanceMode: Boolean(activeYear.school_settings.mode_persiapan),
      maintenanceMessage:
        activeYear.school_settings.pesan_persiapan || DEFAULT_PREPARATION_MESSAGE,
      schoolSettings: {
        nama_yayasan: activeYear.school_settings.nama_yayasan,
        nama_sekolah: activeYear.school_settings.nama_sekolah,
        npsn: activeYear.school_settings.npsn,
        email: activeYear.school_settings.email,
        wa_pelayanan: activeYear.school_settings.wa_pelayanan,
      },
      hasOpenWave: openWaves.length > 0,
      openWaves,
      upcomingWave,
      totalQuota,
      totalRemainingQuota,
    };
  } catch (err) {
    console.warn(
      '[spmb/public-summary] unavailable:',
      err instanceof Error ? err.message : String(err)
    );
    return EMPTY_SPMB_SUMMARY;
  }
});
