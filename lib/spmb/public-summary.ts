import 'server-only';
import { cache } from 'react';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { fetchActiveAcademicYear } from '@/lib/spmb/bundle-server';
import {
  DEFAULT_PREPARATION_MESSAGE,
  type WaPelayananItem,
  type WaveSummary,
} from '@/lib/spmb/constants';

export interface PublicOpenWaveSummary {
  name: string;
  remaining_quota: number;
  quota_max: number;
  end_date: string;
}

export interface PublicSpmbSummary {
  available: boolean;
  activeYearCode: string;
  activeYearLabel: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  schoolSettings: {
    nama_sekolah: string;
    email: string;
    wa_pelayanan: WaPelayananItem[];
  };
  hasOpenWave: boolean;
  openWaves: PublicOpenWaveSummary[];
}

const EMPTY_SPMB_SUMMARY: PublicSpmbSummary = {
  available: false,
  activeYearCode: '',
  activeYearLabel: '',
  maintenanceMode: false,
  maintenanceMessage: '',
  schoolSettings: {
    nama_sekolah: '',
    email: '',
    wa_pelayanan: [],
  },
  hasOpenWave: false,
  openWaves: [],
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

    const { data: wavesData, error: wavesErr } = await admin.rpc('spmb_rpc_waves_summary', {
      p_academic_year_id: activeYear.id,
    });

    if (wavesErr) {
      console.warn('[spmb/public-summary] waves query warning:', wavesErr.message);
    }

    const allWaves = Array.isArray(wavesData) ? (wavesData as WaveSummary[]) : [];
    const openWaves: PublicOpenWaveSummary[] = allWaves
      .filter((w) => w && w.status === 'BUKA' && Number(w.remaining_quota) > 0)
      .map((w) => ({
        name: String(w.name || ''),
        remaining_quota: Number(w.remaining_quota || 0),
        quota_max: Number(w.quota_max || 0),
        end_date: String(w.end_date || ''),
      }));

    return {
      available: true,
      activeYearCode: activeYear.code,
      activeYearLabel: activeYear.label,
      maintenanceMode: Boolean(activeYear.school_settings.mode_persiapan),
      maintenanceMessage:
        activeYear.school_settings.pesan_persiapan || DEFAULT_PREPARATION_MESSAGE,
      schoolSettings: {
        nama_sekolah: activeYear.school_settings.nama_sekolah,
        email: activeYear.school_settings.email,
        wa_pelayanan: activeYear.school_settings.wa_pelayanan,
      },
      hasOpenWave: openWaves.length > 0,
      openWaves,
    };
  } catch (err) {
    console.warn(
      '[spmb/public-summary] unavailable:',
      err instanceof Error ? err.message : String(err)
    );
    return EMPTY_SPMB_SUMMARY;
  }
});
