'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Archive,
  CalendarClock,
  ClipboardCheck,
  FileSpreadsheet,
  HelpCircle,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { OnboardingTour, type OnboardingSlide } from '@/components/onboarding/OnboardingTour';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { ROLE_LABELS } from '@/lib/spmb/constants';
import {
  SPMB_SECONDARY_BTN_CLASS,
  SPMB_SELECT_CLASS,
} from '@/components/spmb/SpmbUi';
import { useSpmbPortalUrls } from '@/components/spmb/SpmbPortalShell';
import type {
  PanitiaActor,
  PanitiaListItem,
  PanitiaListResponse,
} from '@/components/spmb/panitia/types';
import { RegistrantDetailDrawer } from '@/components/spmb/panitia/RegistrantDetailDrawer';
import {
  RegistrantsTab,
  TreasurerTab,
} from '@/components/spmb/panitia/RegistrantsAndTreasurerTabs';
import {
  RefSchoolsTab,
  WavesSettingsTab,
} from '@/components/spmb/panitia/WavesAndSchoolsTabs';
import {
  ExportTeamAuditTab,
  RolloverArchiveTab,
} from '@/components/spmb/panitia/ExportTeamAuditTabs';

type PanitiaTabKey = 'registrants' | 'treasurer' | 'waves' | 'schools' | 'export' | 'rollover';

const TABS: Array<{ key: PanitiaTabKey; label: string; roles: Array<PanitiaActor['role']> }> = [
  { key: 'registrants', label: 'Pendaftar & Berkas', roles: ['ADMIN', 'PELAYANAN', 'BENDAHARA'] },
  { key: 'treasurer', label: 'Loket Bendahara', roles: ['ADMIN', 'BENDAHARA'] },
  { key: 'waves', label: 'Gelombang & Pengaturan', roles: ['ADMIN'] },
  { key: 'schools', label: 'Referensi Sekolah Asal', roles: ['ADMIN', 'PELAYANAN'] },
  { key: 'export', label: 'Dapodik, Tim & Audit', roles: ['ADMIN', 'PELAYANAN', 'BENDAHARA'] },
  { key: 'rollover', label: 'Tutup Buku & Arsip', roles: ['ADMIN'] },
];

export function PanitiaConsoleClient({ initialActor }: { initialActor: PanitiaActor }) {
  const router = useRouter();
  const { spmbHref } = useSpmbPortalUrls();
  const [activeTab, setActiveTab] = useState<PanitiaTabKey>(
    initialActor.role === 'BENDAHARA' ? 'treasurer' : 'registrants'
  );
  const [yearId, setYearId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [waveFilter, setWaveFilter] = useState('ALL');
  const [regFilter, setRegFilter] = useState('ALL');
  const [payFilter, setPayFilter] = useState('ALL');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<PanitiaListResponse | null>(null);
  const [selectedDetailId, setSelectedDetailId] = useState<string | null>(null);
  const [tourSignal, setTourSignal] = useState(0);

  const panitiaSlides: OnboardingSlide[] = useMemo(() => {
    if (initialActor.role === 'BENDAHARA') {
      return [
        {
          id: 'bendahara-welcome',
          eyebrow: 'Loket Bendahara SPMB',
          title: `Selamat Datang, ${initialActor.profile.full_name}`,
          description:
            'Panel ini membantu Anda memeriksa bukti transfer maupun pelunasan tunai calon siswa secara akurat dan tercatat di log audit.',
          illustration: <Wallet className="w-9 h-9 text-[#0B1E4D]" />,
        },
        {
          id: 'bendahara-verify',
          eyebrow: 'Verifikasi Pembayaran',
          title: 'Cocokkan Nominal & Bukti Bayar',
          description:
            'Gunakan tab Loket Bendahara untuk memeriksa foto bukti transfer, nominal unik, atau catatan penerimaan tunai sebelum mengesahkan status Lunas.',
          illustration: <ClipboardCheck className="w-9 h-9 text-[#065F46]" />,
        },
        {
          id: 'bendahara-audit',
          eyebrow: 'Rekap & Jejak Audit',
          title: 'Pantau Riwayat Pengesahan',
          description:
            'Setiap perubahan status pembayaran otomatis terekam di menu Dapodik, Tim & Audit. Tekan tombol Tur Panduan kapan saja untuk mengulang pengenalan ini.',
          illustration: <ShieldCheck className="w-9 h-9 text-[#8c6419]" />,
        },
      ];
    }

    if (initialActor.role === 'PELAYANAN') {
      return [
        {
          id: 'pelayanan-welcome',
          eyebrow: 'Loket Pelayanan SPMB',
          title: `Selamat Datang, ${initialActor.profile.full_name}`,
          description:
            'Kelola pemeriksaan berkas pendaftar, pembaruan status verifikasi, dan bantuan bagi orang tua dari satu konsol terpadu.',
          illustration: <Users className="w-9 h-9 text-[#0B1E4D]" />,
        },
        {
          id: 'pelayanan-list',
          eyebrow: 'Pencarian & Filter Cepat',
          title: 'Temukan Pendaftar Berdasarkan Gelombang',
          description:
            'Saring daftar peserta berdasarkan nomor pendaftaran, nama siswa, gelombang, status berkas, atau status pembayaran dari tab Pendaftar & Berkas.',
          illustration: <ClipboardCheck className="w-9 h-9 text-[#065F46]" />,
        },
        {
          id: 'pelayanan-notes',
          eyebrow: 'Pemeriksaan Berkas',
          title: 'Catat Revisi dengan Jelas',
          description:
            'Buka detail pendaftar untuk mengecek KK, Akta, NISN, dan foto. Tambahkan catatan panitia bila wali siswa perlu melengkapi dokumen lewat Cek Status.',
          illustration: <HelpCircle className="w-9 h-9 text-[#8c6419]" />,
        },
        {
          id: 'pelayanan-schools',
          eyebrow: 'Sekolah Asal & Ekspor',
          title: 'Kelola Referensi SD/MI dan Data Dapodik',
          description:
            'Perbarui daftar sekolah asal di tab Referensi Sekolah Asal dan unduh data peserta dari tab Dapodik, Tim & Audit.',
          illustration: <FileSpreadsheet className="w-9 h-9 text-[#0B1E4D]" />,
        },
      ];
    }

    return [
      {
        id: 'admin-welcome',
        eyebrow: 'Admin Utama SPMB',
        title: `Selamat Datang, ${initialActor.profile.full_name}`,
        description:
          'Konsol ini menjadi pusat kendali penerimaan siswa baru, terhubung langsung ke panel pendaftaran beranda publik.',
        illustration: <ShieldCheck className="w-9 h-9 text-[#0B1E4D]" />,
      },
      {
        id: 'admin-files',
        eyebrow: 'Loket Pendaftar & Berkas',
        title: 'Verifikasi Berkas & Status Penerimaan',
        description:
          'Tinjau kelengkapan data calon siswa, sahkan kelulusan administrasi, atau beri catatan perbaikan berkas pada setiap pendaftar.',
        illustration: <ClipboardCheck className="w-9 h-9 text-[#065F46]" />,
      },
      {
        id: 'admin-treasurer',
        eyebrow: 'Loket Bendahara',
        title: 'Validasi Transfer & Pembayaran Tunai',
        description:
          'Cocokkan bukti transfer yang diunggah orang tua atau konfirmasi pelunasan tunai di sekretariat dari tab Loket Bendahara.',
        illustration: <Wallet className="w-9 h-9 text-[#8c6419]" />,
      },
      {
        id: 'admin-waves',
        eyebrow: 'Gelombang & Pengaturan',
        title: 'Buka Gelombang Langsung Terbaca di Beranda',
        description:
          'Atur gelombang aktif, kuota, dan nomor WhatsApp pelayanan di tab Gelombang & Pengaturan. Perubahan otomatis tampil pada kartu pendaftaran di halaman utama.',
        illustration: <CalendarClock className="w-9 h-9 text-[#0B1E4D]" />,
      },
      {
        id: 'admin-export-rollover',
        eyebrow: 'Dapodik, Tim & Tutup Buku',
        title: 'Kelola Panitia, Ekspor, dan Arsip Tahunan',
        description:
          'Ekspor data peserta untuk Dapodik, kelola akses staf panitia, pantau log audit, atau tutup buku tahun ajaran saat periode penerimaan berakhir.',
        illustration: <Archive className="w-9 h-9 text-[#0B1E4D]" />,
      },
    ];
  }, [initialActor.role, initialActor.profile.full_name]);

  const handleReplayTour = () => {
    try {
      window.localStorage.removeItem(`tj_onboarding_v1:spmb:${initialActor.userId}`);
    } catch {
      // Abaikan jika localStorage dibatasi.
    }
    setTourSignal((prev) => prev + 1);
  };

  const loadList = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams();
      if (yearId) qs.set('yearId', yearId);
      if (waveFilter !== 'ALL') qs.set('waveId', waveFilter);
      if (regFilter !== 'ALL') qs.set('regStatus', regFilter);
      if (payFilter !== 'ALL') qs.set('payStatus', payFilter);
      if (searchTerm.trim()) qs.set('q', searchTerm.trim());
      if (activeTab === 'export' || activeTab === 'rollover') qs.set('includeAudit', '1');

      const res = await fetch(`/api/spmb/panitia/list?${qs.toString()}`);
      if (res.status === 401 || res.status === 403) {
        router.replace(spmbHref('/panitia/login'));
        return;
      }
      const json = (await res.json()) as PanitiaListResponse & { message?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.message || 'Gagal memuat data konsol panitia.');
      }
      setData(json);
      if (!yearId && json.selectedYear) {
        setYearId(json.selectedYear.id);
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [yearId, waveFilter, regFilter, payFilter, searchTerm, activeTab, router, spmbHref]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadList();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loadList]);

  const handleLogout = async () => {
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.replace(spmbHref('/panitia/login'));
    router.refresh();
  };

  const handleQuickVerifyPaid = async (item: PanitiaListItem) => {
    const res = await fetch('/api/spmb/panitia/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'payment',
        registrant_id: item.id,
        verification_status: 'TERVERIFIKASI_LUNAS',
        amount_rp: item.payment_amount_rp,
        treasurer_notes: 'Disahkan lunas oleh Bendahara melalui Loket Bendahara.',
      }),
    });
    if (res.ok) {
      await loadList();
    }
  };

  const visibleTabs = TABS.filter((t) => t.roles.includes(initialActor.role));
  const stats = data?.stats;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="rounded-2xl border border-[#0B1E4D]/15 bg-[#FDFCFA] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
            {ROLE_LABELS[initialActor.role]} · {initialActor.profile.title}
          </div>
          <h1 className="font-heading font-bold text-2xl text-[#0B1E4D]">
            Konsol Tata Kelola SPMB ({initialActor.profile.full_name})
          </h1>
          {data?.selectedYear?.school_settings.mode_persiapan ? (
            <div className="inline-flex items-center px-3 py-1 rounded-full bg-[#FEF3C7] border border-[#78350F]/25 text-xs font-heading font-bold text-[#78350F] mt-1">
              Mode Persiapan Aktif: Portal Terkunci bagi Publik
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {data?.years && data.years.length > 0 ? (
            <select
              aria-label="Pilih Tahun Ajaran"
              value={yearId || data.selectedYear?.id || ''}
              onChange={(e) => setYearId(e.target.value)}
              className={`${SPMB_SELECT_CLASS} w-auto min-w-[190px]`}
            >
              {data.years.map((y) => (
                <option key={y.id} value={y.id}>
                  TA {y.code} ({y.status === 'active' ? 'Aktif' : y.status})
                </option>
              ))}
            </select>
          ) : null}

          <button
            type="button"
            onClick={handleReplayTour}
            className={SPMB_SECONDARY_BTN_CLASS}
            aria-label="Putar ulang panduan panitia"
          >
            <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Tur Panduan</span>
          </button>

          <button
            type="button"
            onClick={() => void loadList()}
            className={SPMB_SECONDARY_BTN_CLASS}
            aria-label="Segarkan data konsol"
          >
            <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Segarkan</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="min-h-12 px-4 rounded-xl border border-[#991B1B]/35 bg-[#FEF2F2] text-[#991B1B] font-heading font-semibold text-sm inline-flex items-center gap-2 hover:bg-[#991B1B] hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </div>

      {stats ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-xl border border-[#7B89A6]/50 bg-[#FDFCFA] p-4">
            <div className="text-xs font-semibold text-[#4D5B7C]">Total Pendaftar</div>
            <div className="font-heading font-bold text-2xl text-[#0B1E4D] tabular-nums mt-1">
              {stats.total}
            </div>
          </div>
          <div className="rounded-xl border border-[#7B89A6]/50 bg-[#FDFCFA] p-4">
            <div className="text-xs font-semibold text-[#78350F]">Menunggu Cek</div>
            <div className="font-heading font-bold text-2xl text-[#78350F] tabular-nums mt-1">
              {stats.menungguVerifikasi}
            </div>
          </div>
          <div className="rounded-xl border border-[#7B89A6]/50 bg-[#FDFCFA] p-4">
            <div className="text-xs font-semibold text-[#065F46]">Terverifikasi / Diterima</div>
            <div className="font-heading font-bold text-2xl text-[#065F46] tabular-nums mt-1">
              {stats.terverifikasiOrDiterima}
            </div>
          </div>
          <div className="rounded-xl border border-[#7B89A6]/50 bg-[#FDFCFA] p-4">
            <div className="text-xs font-semibold text-[#0B1E4D]">Pembayaran Lunas</div>
            <div className="font-heading font-bold text-2xl text-[#0B1E4D] tabular-nums mt-1">
              {stats.lunas}
            </div>
          </div>
        </div>
      ) : null}

      <div
        role="tablist"
        aria-label="Panel Tata Kelola Panitia"
        className="flex flex-wrap gap-2 border-b border-[#0B1E4D]/12 pb-3"
      >
        {visibleTabs.map((t) => {
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(t.key)}
              className={`min-h-12 px-4 rounded-xl text-sm font-heading font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                active
                  ? 'bg-[#0B1E4D] text-white'
                  : 'bg-[#FDFCFA] text-[#0B1E4D] border border-[#7B89A6]/60 hover:bg-[#E6EAF2]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-[#991B1B]/30 bg-[#FEF2F2] text-[#991B1B] px-4 py-3 text-sm font-medium"
        >
          {errorMsg}
        </div>
      ) : null}

      {loading && !data ? (
        <div className="rounded-2xl border border-[#7B89A6]/50 bg-[#FDFCFA] p-8 text-sm text-[#4D5B7C]">
          Memuat konsol operasional SPMB...
        </div>
      ) : data ? (
        <>
          {activeTab === 'registrants' ? (
            <RegistrantsTab
              selectedYear={data.selectedYear}
              items={data.items}
              waves={data.waves}
              searchTerm={searchTerm}
              waveFilter={waveFilter}
              regFilter={regFilter}
              payFilter={payFilter}
              onChangeSearch={setSearchTerm}
              onChangeWave={setWaveFilter}
              onChangeRegFilter={setRegFilter}
              onChangePayFilter={setPayFilter}
              onOpenDetail={(id) => setSelectedDetailId(id)}
            />
          ) : null}

          {activeTab === 'treasurer' ? (
            <TreasurerTab
              items={data.items}
              actorRole={initialActor.role}
              onOpenDetail={(id) => setSelectedDetailId(id)}
              onQuickVerifyPaid={handleQuickVerifyPaid}
            />
          ) : null}

          {activeTab === 'waves' ? (
            <WavesSettingsTab
              key={
                data.selectedYear
                  ? `${data.selectedYear.id}:${JSON.stringify(data.selectedYear.school_settings)}`
                  : 'none'
              }
              selectedYear={data.selectedYear}
              waves={data.waves}
              actorRole={initialActor.role}
              onReload={loadList}
            />
          ) : null}

          {activeTab === 'schools' ? (
            <RefSchoolsTab actorRole={initialActor.role} />
          ) : null}

          {activeTab === 'export' ? (
            <ExportTeamAuditTab
              selectedYear={data.selectedYear}
              auditLogs={data.auditLogs}
              actorRole={initialActor.role}
              onReload={loadList}
            />
          ) : null}

          {activeTab === 'rollover' ? (
            <RolloverArchiveTab
              years={data.years}
              actorRole={initialActor.role}
              onReload={loadList}
            />
          ) : null}
        </>
      ) : null}

      {selectedDetailId ? (
        <RegistrantDetailDrawer
          key={selectedDetailId}
          registrantId={selectedDetailId}
          actorRole={initialActor.role}
          onClose={() => setSelectedDetailId(null)}
          onUpdated={loadList}
        />
      ) : null}

      <OnboardingTour
        storageKey={`tj_onboarding_v1:spmb:${initialActor.userId}`}
        slides={panitiaSlides}
        theme="spmb"
        finishLabel="Mulai Kelola"
        openSignal={tourSignal}
      />
    </div>
  );
}
