'use client';

import React, { useEffect, useState } from 'react';
import { Eye, Pencil, Plus, QrCode, Save, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import {
  DEFAULT_PREPARATION_MESSAGE,
  evaluateWaveRealtime,
  type AcademicYearRow,
  type SchoolSettings,
  type SpmbRefSchool,
  type WaveStatus,
  type WaveSummary,
} from '@/lib/spmb/constants';
import type { SpmbRole } from '@/lib/spmb/auth';
import { useSpmbPortalUrls } from '@/components/spmb/SpmbPortalShell';
import {
  SPMB_INPUT_CLASS,
  SPMB_PRIMARY_BTN_CLASS,
  SPMB_SECONDARY_BTN_CLASS,
  SPMB_SELECT_CLASS,
  SPMB_TEXTAREA_CLASS,
  SpmbFieldShell,
} from '@/components/spmb/SpmbUi';

const STARTER_SINJAI_SCHOOLS: SpmbRefSchool[] = [
  { npsn: '69980595', school_name: 'SD ISLAM TERPADU THORIQUL JANNAH', level: 'SD', school_status: 'Swasta', address: 'Jl. Lamatti, Kel. Bongki', district: 'Sinjai Utara', regency: 'Kab. Sinjai', province: 'Sulawesi Selatan', source: 'Kemendikdasmen' },
  { npsn: '60728586', school_name: 'MIN 1 SINJAI', level: 'MI', school_status: 'Negeri', address: 'Tokka, Kel. Alehanuae', district: 'Sinjai Utara', regency: 'Kab. Sinjai', province: 'Sulawesi Selatan', source: 'Kemendikdasmen' },
  { npsn: '60723689', school_name: 'MIN 2 SINJAI', level: 'MI', school_status: 'Negeri', address: 'Jl. Slamet Riyadi No. 6, Lappa', district: 'Sinjai Utara', regency: 'Kab. Sinjai', province: 'Sulawesi Selatan', source: 'Kemendikdasmen' },
  { npsn: '60728569', school_name: 'MIN 3 SINJAI', level: 'MI', school_status: 'Negeri', address: 'Jl. Pendidikan No. 6, Pasir Putih', district: 'Sinjai Borong', regency: 'Kab. Sinjai', province: 'Sulawesi Selatan', source: 'Kemendikdasmen' },
  { npsn: '60723681', school_name: 'MIN 4 SINJAI', level: 'MI', school_status: 'Negeri', address: 'Jl. Sungai Cepe No. 14, Sangiasseri', district: 'Sinjai Selatan', regency: 'Kab. Sinjai', province: 'Sulawesi Selatan', source: 'Kemendikdasmen' },
  { npsn: '40304465', school_name: 'SD NEGERI 2 KAB. SINJAI', level: 'SD', school_status: 'Negeri', address: 'Jl. Sultan Hasanuddin No. 15, Balangnipa', district: 'Sinjai Utara', regency: 'Kab. Sinjai', province: 'Sulawesi Selatan', source: 'Kemendikdasmen' },
  { npsn: '40304407', school_name: 'SD NEGERI 3 BALANGNIPA', level: 'SD', school_status: 'Negeri', address: 'Jl. Persatuan Raya No. 100, Balangnipa', district: 'Sinjai Utara', regency: 'Kab. Sinjai', province: 'Sulawesi Selatan', source: 'Kemendikdasmen' },
  { npsn: '40304431', school_name: 'SD NEGERI 4 BALANGNIPA', level: 'SD', school_status: 'Negeri', address: 'Jl. Hos Cokroaminoto No. 51, Balangnipa', district: 'Sinjai Utara', regency: 'Kab. Sinjai', province: 'Sulawesi Selatan', source: 'Kemendikdasmen' },
  { npsn: '40304450', school_name: 'SD NEGERI 5 LAPPA', level: 'SD', school_status: 'Negeri', address: 'Jl. Amanagappa No. 63, Lappa', district: 'Sinjai Utara', regency: 'Kab. Sinjai', province: 'Sulawesi Selatan', source: 'Kemendikdasmen' },
  { npsn: '40304477', school_name: 'SD NEGERI 23 BIRINGERE', level: 'SD', school_status: 'Negeri', address: 'Jl. Jendral Sudirman No. 68, Biringere', district: 'Sinjai Utara', regency: 'Kab. Sinjai', province: 'Sulawesi Selatan', source: 'Kemendikdasmen' },
  { npsn: '40304412', school_name: 'SD NEGERI 24 BIRINGERE', level: 'SD', school_status: 'Negeri', address: 'Jl. Persatuan Raya No. 251, Biringere', district: 'Sinjai Utara', regency: 'Kab. Sinjai', province: 'Sulawesi Selatan', source: 'Kemendikdasmen' },
  { npsn: '40304616', school_name: 'SD NEGERI 105 BONTO', level: 'SD', school_status: 'Negeri', address: 'Jl. Petta Ponggawae No. 123, Bongki', district: 'Sinjai Utara', regency: 'Kab. Sinjai', province: 'Sulawesi Selatan', source: 'Kemendikdasmen' },
];

export function WavesSettingsTab({
  selectedYear,
  waves,
  actorRole,
  onReload,
}: {
  selectedYear: AcademicYearRow | null;
  waves: WaveSummary[];
  actorRole: SpmbRole;
  onReload: () => Promise<void>;
}) {
  const isAdmin = actorRole === 'ADMIN';
  const { spmbHref } = useSpmbPortalUrls();
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [newWave, setNewWave] = useState({
    code: 'INDEN',
    name: 'Jalur Inden',
    start_date: '2026-12-01',
    end_date: '2027-02-28',
    quota_max: '60',
    status: 'BUKA' as WaveStatus,
    notes: '',
    sort_order: '1',
  });
  const [creatingWave, setCreatingWave] = useState(false);

  const [draftOverride, setDraftOverride] = useState<SchoolSettings | null>(null);
  const [opsiOverride, setOpsiOverride] = useState<string | null>(null);
  const settingsDraft = draftOverride ?? selectedYear?.school_settings ?? null;
  const opsiLines =
    opsiOverride ?? (selectedYear?.school_settings.opsi_tunai_sekolah || []).join('\n');
  const setSettingsDraft = (
    updater: (prev: SchoolSettings | null) => SchoolSettings | null
  ) => {
    setDraftOverride((prev) => updater(prev ?? selectedYear?.school_settings ?? null));
  };
  const setOpsiLines = (val: string) => setOpsiOverride(val);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingPrep, setSavingPrep] = useState(false);
  const [editingWaveId, setEditingWaveId] = useState<string | null>(null);
  const [editWaveDraft, setEditWaveDraft] = useState<{
    name: string;
    start_date: string;
    end_date: string;
    quota_max: string;
    sort_order: string;
    notes: string;
    status: WaveStatus;
  } | null>(null);
  const [savingWaveEdit, setSavingWaveEdit] = useState(false);
  const [confirmDeleteWaveId, setConfirmDeleteWaveId] = useState<string | null>(null);
  const [deletingWaveId, setDeletingWaveId] = useState<string | null>(null);

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-[#7B89A6]/50 bg-[#FDFCFA] p-6 text-sm text-[#4D5B7C]">
        Pengelolaan gelombang pendaftaran dan rekening resmi hanya tersedia untuk peran Admin Utama.
      </div>
    );
  }

  const handleCreateWave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedYear) return;
    setCreatingWave(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/spmb/panitia/waves', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          academic_year_id: selectedYear.id,
          code: newWave.code,
          name: newWave.name,
          start_date: newWave.start_date,
          end_date: newWave.end_date,
          quota_max: Number(newWave.quota_max || 0),
          status: newWave.status,
          notes: newWave.notes,
          sort_order: Number(newWave.sort_order || 1),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal membuat gelombang.');
      await onReload();
      setFeedback({ type: 'ok', text: `Gelombang ${newWave.name} berhasil ditambahkan.` });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setCreatingWave(false);
    }
  };

  const handlePatchWaveStatus = async (waveId: string, status: WaveStatus) => {
    setFeedback(null);
    try {
      const res = await fetch('/api/spmb/panitia/waves', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wave_id: waveId, status }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal memperbarui status gelombang.');
      await onReload();
      setFeedback({ type: 'ok', text: 'Status gelombang diperbarui.' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  const handleStartEditWave = (w: WaveSummary) => {
    setEditingWaveId(w.wave_id);
    setConfirmDeleteWaveId(null);
    setEditWaveDraft({
      name: w.name,
      start_date: w.start_date,
      end_date: w.end_date,
      quota_max: String(w.quota_max),
      sort_order: String(w.sort_order),
      notes: w.notes || '',
      status: w.raw_status || (w.status === 'BELUM_BUKA' ? 'BUKA' : w.status),
    });
  };

  const handleSaveEditWave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWaveId || !editWaveDraft) return;
    setSavingWaveEdit(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/spmb/panitia/waves', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wave_id: editingWaveId,
          name: editWaveDraft.name,
          start_date: editWaveDraft.start_date,
          end_date: editWaveDraft.end_date,
          quota_max: Number(editWaveDraft.quota_max || 0),
          sort_order: Number(editWaveDraft.sort_order || 1),
          notes: editWaveDraft.notes,
          status: editWaveDraft.status,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal menyimpan perubahan gelombang.');
      setEditingWaveId(null);
      setEditWaveDraft(null);
      await onReload();
      setFeedback({ type: 'ok', text: 'Jadwal dan kuota gelombang berhasil diperbarui.' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSavingWaveEdit(false);
    }
  };

  const handleDeleteWave = async (waveId: string, waveName: string) => {
    setDeletingWaveId(waveId);
    setFeedback(null);
    try {
      const res = await fetch('/api/spmb/panitia/waves', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wave_id: waveId }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal menghapus gelombang.');
      setConfirmDeleteWaveId(null);
      if (editingWaveId === waveId) {
        setEditingWaveId(null);
        setEditWaveDraft(null);
      }
      await onReload();
      setFeedback({ type: 'ok', text: `Gelombang ${waveName} berhasil dihapus.` });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setDeletingWaveId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedYear || !settingsDraft) return;
    setSavingSettings(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/spmb/panitia/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          academic_year_id: selectedYear.id,
          school_settings: {
            ...settingsDraft,
            nominal_pendaftaran: Number(settingsDraft.nominal_pendaftaran || 0),
            kuota_total_spmb: Number(settingsDraft.kuota_total_spmb || 0),
            spp_bulanan_rp: Number(settingsDraft.spp_bulanan_rp ?? 300000),
            ekskul_bulanan_rp: Number(settingsDraft.ekskul_bulanan_rp ?? 50000),
            opsi_tunai_sekolah: opsiLines
              .split('\n')
              .map((line) => line.trim())
              .filter((line) => line.length >= 3),
          },
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal menyimpan pengaturan.');
      await onReload();
      setDraftOverride(null);
      setOpsiOverride(null);
      setFeedback({ type: 'ok', text: 'Pengaturan rekening, kontak WA, dan sekolah disimpan.' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSavePrepStatus = async () => {
    if (!selectedYear || !settingsDraft) return;
    setSavingPrep(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/spmb/panitia/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          academic_year_id: selectedYear.id,
          school_settings: {
            mode_persiapan: Boolean(settingsDraft.mode_persiapan),
            pesan_persiapan:
              settingsDraft.pesan_persiapan?.trim() || DEFAULT_PREPARATION_MESSAGE,
          },
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal menyimpan status publikasi portal.');
      const nextPrepState = Boolean(settingsDraft.mode_persiapan);
      await onReload();
      setDraftOverride(null);
      setFeedback({
        type: 'ok',
        text: nextPrepState
          ? 'Mode Persiapan diaktifkan. Pengunjung umum melihat info persiapan sementara panitia tetap bisa pratinjau penuh.'
          : 'Portal SPMB dibuka untuk publik.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSavingPrep(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback ? (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
            feedback.type === 'err'
              ? 'bg-[#FEF2F2] border-[#991B1B]/30 text-[#991B1B]'
              : 'bg-[#ECFDF5] border-[#065F46]/30 text-[#065F46]'
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {settingsDraft ? (
        <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 text-left">
              <div className="inline-flex items-center gap-2 text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Kontrol Rilis Portal</span>
              </div>
              <h2 className="font-heading font-bold text-xl text-[#0B1E4D]">
                Status Publikasi Portal SPMB ({selectedYear?.code})
              </h2>
            </div>
            <span
              className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-heading font-bold uppercase tracking-wider self-start sm:self-center ${
                settingsDraft.mode_persiapan
                  ? 'bg-[#FEF3C7] text-[#78350F] border border-[#78350F]/25'
                  : 'bg-[#ECFDF5] text-[#065F46] border border-[#065F46]/25'
              }`}
            >
              {settingsDraft.mode_persiapan ? 'Mode Persiapan Aktif' : 'Portal Publik Terbuka'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Status publikasi portal SPMB">
            <button
              type="button"
              role="radio"
              aria-checked={Boolean(settingsDraft.mode_persiapan)}
              onClick={() =>
                setSettingsDraft((s) => (s ? { ...s, mode_persiapan: true } : s))
              }
              className={`min-h-12 p-4 rounded-xl border text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                settingsDraft.mode_persiapan
                  ? 'border-[#0B1E4D] bg-[#0B1E4D] text-white'
                  : 'border-[#7B89A6]/60 bg-white text-[#0B1E4D] hover:bg-[#E6EAF2]'
              }`}
            >
              <div className="font-heading font-bold text-sm">Mode Persiapan (Publik Ditutup)</div>
              <div className={`text-xs mt-1 ${settingsDraft.mode_persiapan ? 'text-white/85' : 'text-[#4D5B7C]'}`}>
                Pengunjung umum melihat pemberitahuan persiapan dan tombol WA. Panitia yang login tetap bisa menguji formulir.
              </div>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={!settingsDraft.mode_persiapan}
              onClick={() =>
                setSettingsDraft((s) => (s ? { ...s, mode_persiapan: false } : s))
              }
              className={`min-h-12 p-4 rounded-xl border text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                !settingsDraft.mode_persiapan
                  ? 'border-[#065F46] bg-[#065F46] text-white'
                  : 'border-[#7B89A6]/60 bg-white text-[#0B1E4D] hover:bg-[#E6EAF2]'
              }`}
            >
              <div className="font-heading font-bold text-sm">Tayang Publik (Terbuka)</div>
              <div className={`text-xs mt-1 ${!settingsDraft.mode_persiapan ? 'text-white/85' : 'text-[#4D5B7C]'}`}>
                Formulir pendaftaran dan Cek Status dibuka bagi calon murid sesuai status gelombang aktif.
              </div>
            </button>
          </div>

          <SpmbFieldShell id="set-prep-message" label="Pesan Informasi untuk Orang Tua (saat Mode Persiapan aktif)">
            <textarea
              id="set-prep-message"
              value={settingsDraft.pesan_persiapan ?? DEFAULT_PREPARATION_MESSAGE}
              onChange={(e) =>
                setSettingsDraft((s) => (s ? { ...s, pesan_persiapan: e.target.value } : s))
              }
              rows={2}
              className={SPMB_TEXTAREA_CLASS}
            />
          </SpmbFieldShell>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={savingPrep}
              onClick={() => void handleSavePrepStatus()}
              className={SPMB_PRIMARY_BTN_CLASS}
            >
              <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{savingPrep ? 'Menyimpan...' : 'Simpan Status Portal'}</span>
            </button>

            <a
              href={spmbHref('/')}
              target="_blank"
              rel="noopener noreferrer"
              className={SPMB_SECONDARY_BTN_CLASS}
            >
              <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Pratinjau Formulir</span>
            </a>

            <a
              href={spmbHref('/qr')}
              target="_blank"
              rel="noopener noreferrer"
              className={SPMB_SECONDARY_BTN_CLASS}
            >
              <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Halaman QR Link SPMB</span>
            </a>
          </div>
        </div>
      ) : null}

      <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-heading font-bold text-xl text-[#0B1E4D]">
              Daftar Gelombang ({selectedYear?.code})
            </h2>
            <p className="text-xs text-[#4D5B7C] mt-0.5">
              Pembukaan dan penutupan berjalan otomatis mengikuti rentang tanggal WITA (Asia/Makassar) selama status gelombang disetel BUKA.
            </p>
          </div>
          {waves.length > 0 ? (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-heading font-bold bg-[#E6EAF2] text-[#0B1E4D] self-start sm:self-center">
              Terisi {waves.reduce((s, w) => s + w.used_count, 0)} /{' '}
              {(selectedYear?.school_settings.kuota_total_spmb || 0) > 0
                ? `Cap Tahun ${selectedYear?.school_settings.kuota_total_spmb} kursi`
                : `Total Kuota ${waves.reduce((s, w) => s + w.quota_max, 0)} kursi`}
            </span>
          ) : null}
        </div>

        {waves.length === 0 ? (
          <p className="text-sm text-[#78350F] bg-[#FEF3C7] rounded-xl p-4">
            Belum ada gelombang di tahun ajaran ini. Buat gelombang pertama di form bawah agar halaman publik `/spmb` mulai menerima pendaftar.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {waves.map((w) => {
              const yearUsed = waves.reduce((s, item) => s + item.used_count, 0);
              const rt = evaluateWaveRealtime(
                w,
                selectedYear?.school_settings.kuota_total_spmb || 0,
                yearUsed
              );
              const storedStatus: WaveStatus =
                w.raw_status || (w.status === 'BELUM_BUKA' ? 'BUKA' : w.status);
              const isEditingThis = editingWaveId === w.wave_id && editWaveDraft !== null;
              const liveTone =
                rt.effectiveStatus === 'BUKA'
                  ? 'bg-[#ECFDF5] text-[#065F46] border-[#065F46]/25'
                  : rt.effectiveStatus === 'BELUM_BUKA'
                    ? 'bg-[#FEF3C7] text-[#78350F] border-[#78350F]/25'
                    : rt.effectiveStatus === 'PENUH'
                      ? 'bg-[#FEF2F2] text-[#991B1B] border-[#991B1B]/25'
                      : 'bg-[#E6EAF2] text-[#4D5B7C] border-[#7B89A6]/40';

              return (
                <div
                  key={w.wave_id}
                  className="rounded-xl border border-[#0B1E4D]/15 bg-[#F8F7F4] p-4 flex flex-col justify-between gap-3"
                >
                  {isEditingThis ? (
                    <form onSubmit={handleSaveEditWave} className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-heading font-bold text-sm text-[#0B1E4D]">
                          Edit Gelombang {w.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingWaveId(null);
                            setEditWaveDraft(null);
                          }}
                          className="min-h-10 px-2.5 rounded-lg border border-[#7B89A6]/60 bg-white text-xs font-semibold text-[#0B1E4D] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Batal</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <SpmbFieldShell id={`edit-name-${w.wave_id}`} label="Nama Gelombang" required>
                          <input
                            id={`edit-name-${w.wave_id}`}
                            type="text"
                            value={editWaveDraft.name}
                            onChange={(e) =>
                              setEditWaveDraft((prev) => (prev ? { ...prev, name: e.target.value } : prev))
                            }
                            className={SPMB_INPUT_CLASS}
                          />
                        </SpmbFieldShell>
                        <SpmbFieldShell id={`edit-status-${w.wave_id}`} label="Status Manual">
                          <select
                            id={`edit-status-${w.wave_id}`}
                            value={editWaveDraft.status}
                            onChange={(e) =>
                              setEditWaveDraft((prev) =>
                                prev ? { ...prev, status: e.target.value as WaveStatus } : prev
                              )
                            }
                            className={SPMB_SELECT_CLASS}
                          >
                            <option value="BUKA">BUKA (Ikuti Jadwal WITA)</option>
                            <option value="TUTUP">TUTUP (Tutup Paksa)</option>
                            <option value="PENUH">PENUH</option>
                          </select>
                        </SpmbFieldShell>
                        <SpmbFieldShell id={`edit-start-${w.wave_id}`} label="Tanggal Mulai" required>
                          <input
                            id={`edit-start-${w.wave_id}`}
                            type="date"
                            value={editWaveDraft.start_date}
                            onChange={(e) =>
                              setEditWaveDraft((prev) =>
                                prev ? { ...prev, start_date: e.target.value } : prev
                              )
                            }
                            className={SPMB_INPUT_CLASS}
                          />
                        </SpmbFieldShell>
                        <SpmbFieldShell id={`edit-end-${w.wave_id}`} label="Tanggal Selesai" required>
                          <input
                            id={`edit-end-${w.wave_id}`}
                            type="date"
                            value={editWaveDraft.end_date}
                            onChange={(e) =>
                              setEditWaveDraft((prev) =>
                                prev ? { ...prev, end_date: e.target.value } : prev
                              )
                            }
                            className={SPMB_INPUT_CLASS}
                          />
                        </SpmbFieldShell>
                        <SpmbFieldShell id={`edit-quota-${w.wave_id}`} label="Kuota Maksimal (0 = Bebas)">
                          <input
                            id={`edit-quota-${w.wave_id}`}
                            type="number"
                            min={0}
                            value={editWaveDraft.quota_max}
                            onChange={(e) =>
                              setEditWaveDraft((prev) =>
                                prev ? { ...prev, quota_max: e.target.value } : prev
                              )
                            }
                            className={SPMB_INPUT_CLASS}
                          />
                        </SpmbFieldShell>
                        <SpmbFieldShell id={`edit-order-${w.wave_id}`} label="Urutan Tampil">
                          <input
                            id={`edit-order-${w.wave_id}`}
                            type="number"
                            min={1}
                            value={editWaveDraft.sort_order}
                            onChange={(e) =>
                              setEditWaveDraft((prev) =>
                                prev ? { ...prev, sort_order: e.target.value } : prev
                              )
                            }
                            className={SPMB_INPUT_CLASS}
                          />
                        </SpmbFieldShell>
                      </div>
                      <SpmbFieldShell id={`edit-notes-${w.wave_id}`} label="Catatan Gelombang (Opsional)">
                        <input
                          id={`edit-notes-${w.wave_id}`}
                          type="text"
                          value={editWaveDraft.notes}
                          onChange={(e) =>
                            setEditWaveDraft((prev) => (prev ? { ...prev, notes: e.target.value } : prev))
                          }
                          className={SPMB_INPUT_CLASS}
                        />
                      </SpmbFieldShell>
                      <button type="submit" disabled={savingWaveEdit} className={SPMB_PRIMARY_BTN_CLASS}>
                        <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{savingWaveEdit ? 'Menyimpan...' : 'Simpan Perubahan Gelombang'}</span>
                      </button>
                    </form>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="font-heading font-bold text-base text-[#0B1E4D]">
                            {w.name} ({w.code})
                          </div>
                          <div className="text-xs text-[#4D5B7C] mt-0.5 tabular-nums">
                            {w.start_date} s.d. {w.end_date} · Terisi {w.used_count} / Kuota{' '}
                            {w.quota_max || 'Bebas'} · Urutan #{w.sort_order}
                          </div>
                          {w.notes ? (
                            <div className="text-xs text-[#4D5B7C] mt-1">{w.notes}</div>
                          ) : null}
                        </div>
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full border text-xs font-heading font-bold ${liveTone}`}
                        >
                          WITA: {rt.statusLabel}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Ubah status ${w.name}`}
                          value={storedStatus}
                          onChange={(e) =>
                            handlePatchWaveStatus(w.wave_id, e.target.value as WaveStatus)
                          }
                          className={`${SPMB_SELECT_CLASS} flex-1 min-w-[140px]`}
                        >
                          <option value="BUKA">BUKA (Ikuti Jadwal WITA)</option>
                          <option value="TUTUP">TUTUP (Nonaktif Manual)</option>
                          <option value="PENUH">PENUH</option>
                        </select>

                        <button
                          type="button"
                          onClick={() => handleStartEditWave(w)}
                          className={SPMB_SECONDARY_BTN_CLASS}
                        >
                          <Pencil className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Edit</span>
                        </button>

                        {w.used_count === 0 ? (
                          confirmDeleteWaveId === w.wave_id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingWaveId === w.wave_id}
                                onClick={() => void handleDeleteWave(w.wave_id, w.name)}
                                className="min-h-12 px-3 rounded-xl bg-[#991B1B] text-white text-xs font-heading font-bold hover:bg-[#7F1D1D] cursor-pointer"
                              >
                                {deletingWaveId === w.wave_id ? 'Menghapus...' : 'Konfirmasi Hapus'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteWaveId(null)}
                                className="min-h-12 px-3 rounded-xl border border-[#7B89A6] bg-white text-xs font-semibold text-[#0B1E4D] cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteWaveId(w.wave_id)}
                              aria-label={`Hapus gelombang ${w.name}`}
                              className="min-h-12 px-3 rounded-xl border border-[#991B1B]/40 bg-white text-[#991B1B] hover:bg-[#FEF2F2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          )
                        ) : null}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={handleCreateWave} className="border-t border-[#0B1E4D]/10 pt-5 space-y-4">
          <h3 className="font-heading font-bold text-base text-[#0B1E4D]">Tambah Gelombang Baru</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <SpmbFieldShell id="wave-code" label="Kode Singkat" required>
              <input
                id="wave-code"
                type="text"
                value={newWave.code}
                onChange={(e) => setNewWave((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                placeholder="GEL1"
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
            <SpmbFieldShell id="wave-name" label="Nama Gelombang" required>
              <input
                id="wave-name"
                type="text"
                value={newWave.name}
                onChange={(e) => setNewWave((p) => ({ ...p, name: e.target.value }))}
                placeholder="Gelombang I"
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
            <SpmbFieldShell id="wave-start" label="Tanggal Mulai" required>
              <input
                id="wave-start"
                type="date"
                value={newWave.start_date}
                onChange={(e) => setNewWave((p) => ({ ...p, start_date: e.target.value }))}
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
            <SpmbFieldShell id="wave-end" label="Tanggal Selesai" required>
              <input
                id="wave-end"
                type="date"
                value={newWave.end_date}
                onChange={(e) => setNewWave((p) => ({ ...p, end_date: e.target.value }))}
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
            <SpmbFieldShell id="wave-quota" label="Kuota Maksimal">
              <input
                id="wave-quota"
                type="number"
                min={0}
                value={newWave.quota_max}
                onChange={(e) => setNewWave((p) => ({ ...p, quota_max: e.target.value }))}
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
            <SpmbFieldShell id="wave-order" label="Urutan Tampil">
              <input
                id="wave-order"
                type="number"
                min={1}
                value={newWave.sort_order}
                onChange={(e) => setNewWave((p) => ({ ...p, sort_order: e.target.value }))}
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
          </div>
          <button type="submit" disabled={creatingWave} className={SPMB_PRIMARY_BTN_CLASS}>
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{creatingWave ? 'Menambahkan...' : 'Simpan Gelombang Baru'}</span>
          </button>
        </form>
      </div>

      {settingsDraft ? (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-6 space-y-5"
        >
          <div className="space-y-1">
            <h2 className="font-heading font-bold text-xl text-[#0B1E4D]">
              Pengaturan Rekening Bank, Sekolah &amp; Kontak WA ({selectedYear?.code})
            </h2>
            <p className="text-xs text-[#4D5B7C]">
              Nomor pertama pada Kontak WA Pelayanan otomatis menjadi tujuan chat konfirmasi orang tua setelah mengirim formulir pendaftaran.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <SpmbFieldShell id="set-bank-nama" label="Nama Bank Resmi">
              <input
                id="set-bank-nama"
                type="text"
                value={settingsDraft.bank_nama || ''}
                onChange={(e) =>
                  setSettingsDraft((s) => (s ? { ...s, bank_nama: e.target.value } : s))
                }
                placeholder="Contoh: Bank Syariah Indonesia (BSI)"
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
            <SpmbFieldShell id="set-bank-rek" label="Nomor Rekening Resmi">
              <input
                id="set-bank-rek"
                type="text"
                value={settingsDraft.bank_rekening || ''}
                onChange={(e) =>
                  setSettingsDraft((s) => (s ? { ...s, bank_rekening: e.target.value } : s))
                }
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
            <SpmbFieldShell id="set-bank-an" label="Atas Nama Rekening">
              <input
                id="set-bank-an"
                type="text"
                value={settingsDraft.bank_atas_nama || ''}
                onChange={(e) =>
                  setSettingsDraft((s) => (s ? { ...s, bank_atas_nama: e.target.value } : s))
                }
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
            <SpmbFieldShell id="set-nominal" label="Nominal Biaya Pendaftaran (Rp)">
              <input
                id="set-nominal"
                type="number"
                min={0}
                value={settingsDraft.nominal_pendaftaran ?? 0}
                onChange={(e) =>
                  setSettingsDraft((s) =>
                    s ? { ...s, nominal_pendaftaran: Number(e.target.value || 0) } : s
                  )
                }
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
            <SpmbFieldShell
              id="set-kuota-total"
              label="Cap Kuota Total Tahun Ajaran"
              hint="Isi 0 untuk mengikuti total kuota semua gelombang (misal isi 84 untuk batas 84 murid)."
            >
              <input
                id="set-kuota-total"
                type="number"
                min={0}
                value={settingsDraft.kuota_total_spmb ?? 0}
                onChange={(e) =>
                  setSettingsDraft((s) =>
                    s ? { ...s, kuota_total_spmb: Number(e.target.value || 0) } : s
                  )
                }
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
            <SpmbFieldShell id="set-spp-bulanan" label="SPP Bulanan (Lembar 4 Surat Pernyataan)">
              <input
                id="set-spp-bulanan"
                type="number"
                min={0}
                value={settingsDraft.spp_bulanan_rp ?? 300000}
                onChange={(e) =>
                  setSettingsDraft((s) =>
                    s ? { ...s, spp_bulanan_rp: Number(e.target.value || 0) } : s
                  )
                }
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
            <SpmbFieldShell id="set-ekskul-bulanan" label="Ekstrakurikuler Bulanan (Lembar 4)">
              <input
                id="set-ekskul-bulanan"
                type="number"
                min={0}
                value={settingsDraft.ekskul_bulanan_rp ?? 50000}
                onChange={(e) =>
                  setSettingsDraft((s) =>
                    s ? { ...s, ekskul_bulanan_rp: Number(e.target.value || 0) } : s
                  )
                }
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
            <SpmbFieldShell id="set-nama-sek" label="Nama Resmi Sekolah">
              <input
                id="set-nama-sek"
                type="text"
                value={settingsDraft.nama_sekolah}
                onChange={(e) =>
                  setSettingsDraft((s) => (s ? { ...s, nama_sekolah: e.target.value } : s))
                }
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
            <SpmbFieldShell id="set-tempat-ttd" label="Kota Kop / Tanda Tangan F4">
              <input
                id="set-tempat-ttd"
                type="text"
                value={settingsDraft.tempat_ttd}
                onChange={(e) =>
                  setSettingsDraft((s) => (s ? { ...s, tempat_ttd: e.target.value } : s))
                }
                className={SPMB_INPUT_CLASS}
              />
            </SpmbFieldShell>
          </div>

          <label className="min-h-12 flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settingsDraft.izinkan_bayar_tunai_sekolah !== false}
              onChange={(e) =>
                setSettingsDraft((s) =>
                  s ? { ...s, izinkan_bayar_tunai_sekolah: e.target.checked } : s
                )
              }
              className="w-5 h-5 accent-[#1B45B4]"
            />
            <span className="text-sm font-semibold text-[#0B1E4D]">
              Izinkan opsi Bayar Tunai di Sekolah pada formulir pendaftar
            </span>
          </label>

          <SpmbFieldShell id="set-opsi-tunai" label="Pilihan Keterangan Bayar Tunai (Satu per Baris)">
            <textarea
              id="set-opsi-tunai"
              value={opsiLines}
              onChange={(e) => setOpsiLines(e.target.value)}
              className={SPMB_TEXTAREA_CLASS}
            />
          </SpmbFieldShell>

          <button type="submit" disabled={savingSettings} className={SPMB_PRIMARY_BTN_CLASS}>
            <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan Sekolah & Rekening'}</span>
          </button>
        </form>
      ) : null}
    </div>
  );
}

export function RefSchoolsTab({ actorRole }: { actorRole: SpmbRole }) {
  const canEdit = actorRole === 'ADMIN' || actorRole === 'PELAYANAN';
  const [schools, setSchools] = useState<SpmbRefSchool[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [single, setSingle] = useState<SpmbRefSchool>({
    npsn: '',
    school_name: '',
    level: 'SD',
    school_status: 'Negeri',
    address: '',
    district: 'Sinjai Utara',
    regency: 'Kab. Sinjai',
    province: 'Sulawesi Selatan',
    source: 'Manual Panitia',
  });
  const [csvText, setCsvText] = useState('');
  const [busy, setBusy] = useState(false);

  const loadSchools = async (query = '') => {
    setLoading(true);
    try {
      const res = await fetch(`/api/spmb/panitia/ref-schools?q=${encodeURIComponent(query)}`);
      const json = (await res.json()) as { ok?: boolean; schools?: SpmbRefSchool[] };
      if (json.ok) setSchools(json.schools || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch('/api/spmb/panitia/ref-schools?q=')
      .then(async (res) => {
        const json = (await res.json()) as { ok?: boolean; schools?: SpmbRefSchool[] };
        if (active && json.ok) setSchools(json.schools || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const upsertBatch = async (batch: SpmbRefSchool[], successMsg: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/spmb/panitia/ref-schools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schools: batch }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal menyimpan sekolah asal.');
      await loadSchools(q);
      setFeedback({ type: 'ok', text: successMsg });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = csvText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: SpmbRefSchool[] = [];
    for (const line of lines) {
      const cols = line.split(',').map((c) => c.trim());
      if (!cols[0] || !/^\d{6,12}$/.test(cols[0]) || !cols[1]) continue;
      parsed.push({
        npsn: cols[0],
        school_name: cols[1],
        level: (['SD', 'MI', 'PKBM', 'LAINNYA'].includes((cols[2] || '').toUpperCase())
          ? (cols[2] || '').toUpperCase()
          : 'SD') as SpmbRefSchool['level'],
        school_status: cols[3]?.toLowerCase() === 'swasta' ? 'Swasta' : 'Negeri',
        address: cols[4] || '',
        district: cols[5] || '',
        regency: cols[6] || '',
        province: cols[7] || '',
        source: 'CSV Impor',
      });
    }
    if (parsed.length === 0) {
      setFeedback({
        type: 'err',
        text: 'Format minimal setiap baris CSV: NPSN,Nama Sekolah,SD/MI,Negeri/Swasta',
      });
      return;
    }
    await upsertBatch(parsed, `${parsed.length} data sekolah asal berhasil diimpor.`);
    setCsvText('');
  };

  const handleDelete = async (npsn: string) => {
    setFeedback(null);
    const res = await fetch(`/api/spmb/panitia/ref-schools?npsn=${encodeURIComponent(npsn)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setSchools((prev) => prev.filter((s) => s.npsn !== npsn));
      setFeedback({ type: 'ok', text: `NPSN ${npsn} dihapus.` });
    }
  };

  return (
    <div className="space-y-6">
      {feedback ? (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
            feedback.type === 'err'
              ? 'bg-[#FEF2F2] border-[#991B1B]/30 text-[#991B1B]'
              : 'bg-[#ECFDF5] border-[#065F46]/30 text-[#065F46]'
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {canEdit ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await upsertBatch([single], `Sekolah ${single.school_name} disimpan.`);
              setSingle((s) => ({ ...s, npsn: '', school_name: '', address: '' }));
            }}
            className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 space-y-4"
          >
            <h2 className="font-heading font-bold text-lg text-[#0B1E4D]">Tambah Satuan Sekolah Asal</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <SpmbFieldShell id="ref-npsn" label="NPSN (8 Digit)" required>
                <input
                  id="ref-npsn"
                  type="text"
                  inputMode="numeric"
                  value={single.npsn}
                  onChange={(e) => setSingle((p) => ({ ...p, npsn: e.target.value.replace(/\D/g, '') }))}
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>
              <SpmbFieldShell id="ref-nama" label="Nama Sekolah" required>
                <input
                  id="ref-nama"
                  type="text"
                  value={single.school_name}
                  onChange={(e) => setSingle((p) => ({ ...p, school_name: e.target.value }))}
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>
              <SpmbFieldShell id="ref-level" label="Jenjang">
                <select
                  id="ref-level"
                  value={single.level}
                  onChange={(e) => setSingle((p) => ({ ...p, level: e.target.value as SpmbRefSchool['level'] }))}
                  className={SPMB_SELECT_CLASS}
                >
                  <option value="SD">SD</option>
                  <option value="MI">MI</option>
                  <option value="PKBM">PKBM</option>
                  <option value="LAINNYA">Lainnya</option>
                </select>
              </SpmbFieldShell>
              <SpmbFieldShell id="ref-status" label="Status">
                <select
                  id="ref-status"
                  value={single.school_status}
                  onChange={(e) => setSingle((p) => ({ ...p, school_status: e.target.value as 'Negeri' | 'Swasta' }))}
                  className={SPMB_SELECT_CLASS}
                >
                  <option value="Negeri">Negeri</option>
                  <option value="Swasta">Swasta</option>
                </select>
              </SpmbFieldShell>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy} className={SPMB_PRIMARY_BTN_CLASS}>
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Simpan Sekolah</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  upsertBatch(
                    STARTER_SINJAI_SCHOOLS,
                    '12 referensi SD/MI sekitar Sinjai Utara berhasil dimuat.'
                  )
                }
                className={SPMB_SECONDARY_BTN_CLASS}
              >
                Muat 12 Referensi SD/MI Sinjai
              </button>
            </div>
          </form>

          <form
            onSubmit={handleImportCsv}
            className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 space-y-4"
          >
            <h2 className="font-heading font-bold text-lg text-[#0B1E4D]">Impor Batch CSV</h2>
            <SpmbFieldShell
              id="ref-csv"
              label="Tempel Baris CSV (NPSN,Nama Sekolah,Jenjang,Negeri/Swasta,Alamat,Kecamatan)"
            >
              <textarea
                id="ref-csv"
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="40304465,SD NEGERI 2 KAB. SINJAI,SD,Negeri,Jl. Sultan Hasanuddin,Sinjai Utara"
                className={SPMB_TEXTAREA_CLASS}
              />
            </SpmbFieldShell>
            <button type="submit" disabled={busy} className={SPMB_SECONDARY_BTN_CLASS}>
              <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Impor Daftar CSV</span>
            </button>
          </form>
        </div>
      ) : null}

      <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <h2 className="font-heading font-bold text-lg text-[#0B1E4D]">
            Daftar Tersimpan ({schools.length})
          </h2>
          <div className="flex gap-2">
            <input
              type="search"
              aria-label="Cari sekolah referensi"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari NPSN / nama..."
              className={SPMB_INPUT_CLASS}
            />
            <button type="button" onClick={() => loadSchools(q)} className={SPMB_SECONDARY_BTN_CLASS}>
              Cari
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-[#4D5B7C]">Memuat daftar sekolah asal...</p>
        ) : schools.length === 0 ? (
          <p className="text-sm text-[#4D5B7C]">Belum ada sekolah asal terdaftar.</p>
        ) : (
          <div className="divide-y divide-[#0B1E4D]/10">
            {schools.map((s) => (
              <div key={s.npsn} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-heading font-bold text-[#0B1E4D] tabular-nums">{s.npsn}</span>{' '}
                  · <strong className="text-[#141D33]">{s.school_name}</strong>{' '}
                  <span className="text-xs text-[#4D5B7C]">
                    ({s.level} {s.school_status} · {s.district})
                  </span>
                </div>
                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => handleDelete(s.npsn)}
                    aria-label={`Hapus ${s.school_name}`}
                    className="min-h-11 px-3 rounded-xl border border-[#991B1B]/30 text-[#991B1B] text-xs font-semibold hover:bg-[#FEF2F2] inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
