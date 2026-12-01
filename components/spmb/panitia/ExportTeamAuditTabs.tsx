'use client';

import React, { useEffect, useState } from 'react';
import { Archive, Download, RefreshCw, ShieldAlert, UserPlus } from 'lucide-react';
import {
  ROLE_LABELS,
  type AcademicYearRow,
  type SpmbAuditLogRow,
} from '@/lib/spmb/constants';
import type { CommitteeProfile, SpmbRole } from '@/lib/spmb/auth';
import {
  SPMB_GOLD_BTN_CLASS,
  SPMB_INPUT_CLASS,
  SPMB_PRIMARY_BTN_CLASS,
  SPMB_SECONDARY_BTN_CLASS,
  SPMB_SELECT_CLASS,
  SpmbFieldShell,
  triggerBlobDownload,
} from '@/components/spmb/SpmbUi';

export function ExportTeamAuditTab({
  selectedYear,
  auditLogs,
  actorRole,
  onReload,
}: {
  selectedYear: AcademicYearRow | null;
  auditLogs: SpmbAuditLogRow[];
  actorRole: SpmbRole;
  onReload: () => Promise<void>;
}) {
  const isAdmin = actorRole === 'ADMIN';
  const [exportStatusFilter, setExportStatusFilter] = useState('ALL');
  const [members, setMembers] = useState<CommitteeProfile[]>([]);
  const [loadingTeam, setLoadingTeam] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [newMember, setNewMember] = useState({
    email: '',
    password: '',
    username: '',
    full_name: '',
    title: 'Panitia Bagian Pelayanan SPMB',
    role: 'PELAYANAN' as SpmbRole,
    wa_number: '',
  });
  const [creatingMember, setCreatingMember] = useState(false);

  const fetchMembers = async () => {
    setLoadingTeam(true);
    try {
      const res = await fetch('/api/spmb/panitia/team');
      const json = (await res.json()) as { ok?: boolean; members?: CommitteeProfile[] };
      if (json.ok) setMembers(json.members || []);
    } finally {
      setLoadingTeam(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch('/api/spmb/panitia/team')
      .then(async (res) => {
        const json = (await res.json()) as { ok?: boolean; members?: CommitteeProfile[] };
        if (active && json.ok) setMembers(json.members || []);
      })
      .finally(() => {
        if (active) setLoadingTeam(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingMember(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/spmb/panitia/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newMember),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal menambah anggota panitia.');
      setNewMember({
        email: '',
        password: '',
        username: '',
        full_name: '',
        title: 'Panitia Bagian Pelayanan SPMB',
        role: 'PELAYANAN',
        wa_number: '',
      });
      await fetchMembers();
      await onReload();
      setFeedback({ type: 'ok', text: 'Akun petugas panitia berhasil ditambahkan ke Supabase Auth.' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setCreatingMember(false);
    }
  };

  const handleToggleActive = async (member: CommitteeProfile) => {
    setFeedback(null);
    try {
      const res = await fetch('/api/spmb/panitia/team', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: member.user_id,
          is_active: !member.is_active,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal mengubah status aktif.');
      await fetchMembers();
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  const yearIdQuery = selectedYear ? `&yearId=${encodeURIComponent(selectedYear.id)}` : '';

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

      <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-6 space-y-4">
        <h2 className="font-heading font-bold text-xl text-[#0B1E4D]">
          Ekspor CSV Siap Dapodik (53 Kolom) &amp; Rekap Pembayaran
        </h2>
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="w-full sm:w-64">
            <SpmbFieldShell id="export-status-filter" label="Filter Status Pendaftar">
              <select
                id="export-status-filter"
                value={exportStatusFilter}
                onChange={(e) => setExportStatusFilter(e.target.value)}
                className={SPMB_SELECT_CLASS}
              >
                <option value="ALL">Semua Pendaftar Tahun Ini</option>
                <option value="READY">Hanya Terverifikasi &amp; Diterima</option>
                <option value="DITERIMA">Hanya Berstatus Diterima</option>
              </select>
            </SpmbFieldShell>
          </div>

          <a
            href={`/api/spmb/panitia/export?type=dapodik&status=${encodeURIComponent(exportStatusFilter)}${yearIdQuery}`}
            className={SPMB_PRIMARY_BTN_CLASS}
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Unduh CSV Siap Dapodik</span>
          </a>

          <a
            href={`/api/spmb/panitia/export?type=payments&status=${encodeURIComponent(exportStatusFilter)}${yearIdQuery}`}
            className={SPMB_SECONDARY_BTN_CLASS}
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Unduh Rekap Pembayaran CSV</span>
          </a>
        </div>
      </div>

      <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-6 space-y-5">
        <h2 className="font-heading font-bold text-xl text-[#0B1E4D]">
          Tim Panitia SPMB ({members.length})
        </h2>

        {loadingTeam ? (
          <p className="text-sm text-[#4D5B7C]">Memuat daftar panitia...</p>
        ) : (
          <div className="divide-y divide-[#0B1E4D]/10">
            {members.map((m) => (
              <div key={m.user_id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <div className="font-heading font-bold text-[#0B1E4D]">
                    {m.full_name} ({m.username})
                  </div>
                  <div className="text-xs text-[#4D5B7C]">
                    {ROLE_LABELS[m.role]} · {m.title} · WA: {m.wa_number || '-'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                      m.is_active ? 'bg-[#ECFDF5] text-[#065F46]' : 'bg-[#FEF2F2] text-[#991B1B]'
                    }`}
                  >
                    {m.is_active ? 'Aktif' : 'Nonaktif'}
                  </span>
                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={() => handleToggleActive(m)}
                      className={`${SPMB_SECONDARY_BTN_CLASS} min-h-11 px-3 py-1.5 text-xs`}
                    >
                      {m.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}

        {isAdmin ? (
          <form onSubmit={handleCreateMember} className="border-t border-[#0B1E4D]/10 pt-5 space-y-4">
            <h3 className="font-heading font-bold text-base text-[#0B1E4D]">
              Tambah Akun Panitia Baru (Langsung via Supabase Auth Admin)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <SpmbFieldShell id="tm-email" label="Email Login" required>
                <input
                  id="tm-email"
                  type="email"
                  value={newMember.email}
                  onChange={(e) => setNewMember((p) => ({ ...p, email: e.target.value }))}
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>
              <SpmbFieldShell id="tm-pass" label="Kata Sandi (min. 8 karakter)" required>
                <input
                  id="tm-pass"
                  type="password"
                  value={newMember.password}
                  onChange={(e) => setNewMember((p) => ({ ...p, password: e.target.value }))}
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>
              <SpmbFieldShell id="tm-user" label="Username" required>
                <input
                  id="tm-user"
                  type="text"
                  value={newMember.username}
                  onChange={(e) => setNewMember((p) => ({ ...p, username: e.target.value }))}
                  placeholder="contoh: kurniati"
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>
              <SpmbFieldShell id="tm-nama" label="Nama Lengkap & Gelar" required>
                <input
                  id="tm-nama"
                  type="text"
                  value={newMember.full_name}
                  onChange={(e) => setNewMember((p) => ({ ...p, full_name: e.target.value }))}
                  placeholder="Contoh: Kurniati, S.Pd."
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>
              <SpmbFieldShell id="tm-role" label="Peran RBAC">
                <select
                  id="tm-role"
                  value={newMember.role}
                  onChange={(e) => setNewMember((p) => ({ ...p, role: e.target.value as SpmbRole }))}
                  className={SPMB_SELECT_CLASS}
                >
                  <option value="PELAYANAN">PELAYANAN (Verifikasi Pendaftar &amp; Berkas)</option>
                  <option value="BENDAHARA">BENDAHARA (Verifikasi Pembayaran)</option>
                  <option value="ADMIN">ADMIN (Kontrol Penuh)</option>
                </select>
              </SpmbFieldShell>
              <SpmbFieldShell id="tm-wa" label="Nomor WA">
                <input
                  id="tm-wa"
                  type="tel"
                  value={newMember.wa_number}
                  onChange={(e) => setNewMember((p) => ({ ...p, wa_number: e.target.value }))}
                  placeholder="08..."
                  className={SPMB_INPUT_CLASS}
                />
              </SpmbFieldShell>
            </div>
            <button type="submit" disabled={creatingMember} className={SPMB_PRIMARY_BTN_CLASS}>
              <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{creatingMember ? 'Mendaftarkan...' : 'Buat Akun Panitia'}</span>
            </button>
          </form>
        ) : null}
      </div>

      <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-6 space-y-4">
        <h2 className="font-heading font-bold text-xl text-[#0B1E4D]">
          Log Audit Permanen ({selectedYear?.code})
        </h2>
        {auditLogs.length === 0 ? (
          <p className="text-sm text-[#4D5B7C]">Belum ada log audit pada tahun ajaran ini.</p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-[#0B1E4D]/12 bg-[#F8F7F4] p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <strong className="text-[#0B1E4D]">{log.action}</strong> · {log.actor_id} (
                  {log.actor_type})
                </div>
                <div className="text-[#4D5B7C] tabular-nums">
                  {new Date(log.created_at).toLocaleString('id-ID')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function RolloverArchiveTab({
  years,
  actorRole,
  onReload,
}: {
  years: AcademicYearRow[];
  actorRole: SpmbRole;
  onReload: () => Promise<void>;
}) {
  const isAdmin = actorRole === 'ADMIN';
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [newCode, setNewCode] = useState('2028/2029');
  const [newPrefix, setNewPrefix] = useState('2028');
  const [newLabel, setNewLabel] = useState('Tahun Ajaran 2028/2029');
  const [confirmPhrase, setConfirmPhrase] = useState('');
  const [rollingOver, setRollingOver] = useState(false);

  const [driveUrlDrafts, setDriveUrlDrafts] = useState<Record<string, string>>({});
  const [pruneConfirmDrafts, setPruneConfirmDrafts] = useState<Record<string, string>>({});
  const [archivingYearId, setArchivingYearId] = useState<string | null>(null);

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-[#7B89A6]/50 bg-[#FDFCFA] p-6 text-sm text-[#4D5B7C]">
        Proses tutup buku dan Cold Archive tahunan hanya dapat dijalankan oleh Admin Utama.
      </div>
    );
  }

  const archivedYears = years.filter((y) => y.status === 'archived');

  const handleRollover = async (e: React.FormEvent) => {
    e.preventDefault();
    setRollingOver(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/spmb/panitia/rollover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          new_code: newCode,
          new_prefix_year: newPrefix,
          new_label: newLabel,
          confirm_phrase: confirmPhrase,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal tutup buku.');
      setConfirmPhrase('');
      await onReload();
      setFeedback({ type: 'ok', text: `Tahun ajaran baru ${newCode} aktif dengan counter 0001.` });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setRollingOver(false);
    }
  };

  const handleDownloadColdZip = async (year: AcademicYearRow) => {
    setArchivingYearId(year.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/spmb/panitia/archive?yearId=${encodeURIComponent(year.id)}`);
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        manifest?: unknown;
        dapodikCsv?: string;
        paymentsCsv?: string;
        signedFiles?: Array<{ objectPath: string; signedUrl: string }>;
      };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal menyiapkan bundel arsip.');

      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      zip.file('manifest.json', JSON.stringify(json.manifest, null, 2));
      if (json.dapodikCsv) zip.file(`Siap_Dapodik_${year.code.replace('/', '-')}.csv`, json.dapodikCsv);
      if (json.paymentsCsv) zip.file(`Rekap_Pembayaran_${year.code.replace('/', '-')}.csv`, json.paymentsCsv);

      const filesFolder = zip.folder('berkas_spmb_private');
      for (const item of json.signedFiles || []) {
        try {
          const fileRes = await fetch(item.signedUrl);
          if (fileRes.ok) {
            const arr = await fileRes.arrayBuffer();
            filesFolder?.file(item.objectPath, arr);
          }
        } catch {
          // Continue packaging remaining archive files if one object fails
        }
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      triggerBlobDownload(zipBlob, `COLD_ARCHIVE_SPMB_${year.code.replace('/', '-')}.zip`);
      setFeedback({
        type: 'ok',
        text: `ZIP Cold Archive ${year.code} berhasil diunduh. Unggah ke Google Drive sekolah lalu simpan tautan foldernya di bawah.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setArchivingYearId(null);
    }
  };

  const handleSaveDriveUrl = async (yearId: string) => {
    const url = driveUrlDrafts[yearId] || '';
    setFeedback(null);
    try {
      const res = await fetch('/api/spmb/panitia/archive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year_id: yearId, archive_drive_url: url }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal menyimpan tautan Drive.');
      await onReload();
      setFeedback({ type: 'ok', text: 'Tautan folder Google Drive arsip berhasil dicatat.' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  const handlePruneBucket = async (year: AcademicYearRow) => {
    setFeedback(null);
    try {
      const res = await fetch('/api/spmb/panitia/archive', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          year_id: year.id,
          confirm_code: pruneConfirmDrafts[year.id] || '',
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string; removedCount?: number };
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal membersihkan bucket.');
      await onReload();
      setFeedback({
        type: 'ok',
        text: `${json.removedCount ?? 0} berkas lama tahun ${year.code} telah dibersihkan dari bucket spmb-private.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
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

      <form
        onSubmit={handleRollover}
        className="rounded-2xl border-2 border-[#78350F]/25 bg-[#FDFCFA] p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-xs font-heading font-bold uppercase tracking-wider text-[#78350F]">
          <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Tutup Buku &amp; Rollover Tahun Ajaran</span>
        </div>
        <h2 className="font-heading font-bold text-xl text-[#0B1E4D]">
          Arsipkan Tahun Berjalan &amp; Buka Tahun Ajaran Baru
        </h2>
        <p className="text-sm text-[#4D5B7C]">
          Proses ini menutup gelombang tahun aktif menjadi arsip (`archived`), menerbitkan tahun
          ajaran baru berstatus `active`, dan mengulang nomor pendaftaran mulai dari `0001`.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <SpmbFieldShell id="ro-code" label="Kode Tahun Baru" required>
            <input
              id="ro-code"
              type="text"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="2028/2029"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>
          <SpmbFieldShell id="ro-prefix" label="Prefix Tahun" required>
            <input
              id="ro-prefix"
              type="text"
              value={newPrefix}
              onChange={(e) => setNewPrefix(e.target.value)}
              placeholder="2028"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>
          <SpmbFieldShell id="ro-label" label="Label Tahun Ajaran" required>
            <input
              id="ro-label"
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>
          <SpmbFieldShell id="ro-confirm" label={`Ketik "${newCode}" untuk Konfirmasi`} required>
            <input
              id="ro-confirm"
              type="text"
              value={confirmPhrase}
              onChange={(e) => setConfirmPhrase(e.target.value)}
              placeholder={newCode}
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>
        </div>

        <button type="submit" disabled={rollingOver} className={SPMB_GOLD_BTN_CLASS}>
          <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{rollingOver ? 'Memproses Rollover...' : 'Jalankan Rollover Tahun Ajaran'}</span>
        </button>
      </form>

      <div className="rounded-2xl border border-[#7B89A6]/60 bg-[#FDFCFA] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
          <Archive className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Cold Archive &amp; Prune Bucket 1 GB</span>
        </div>
        <h2 className="font-heading font-bold text-xl text-[#0B1E4D]">
          Daftar Tahun Ajaran Terarsip
        </h2>

        {archivedYears.length === 0 ? (
          <p className="text-sm text-[#4D5B7C]">
            Belum ada tahun ajaran berstatus arsip. Tahun lama muncul di sini setelah proses tutup buku dijalankan.
          </p>
        ) : (
          <div className="space-y-4">
            {archivedYears.map((y) => (
              <div
                key={y.id}
                className="rounded-xl border border-[#0B1E4D]/20 bg-[#F8F7F4] p-4 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-heading font-bold text-lg text-[#0B1E4D]">
                      {y.label} ({y.code})
                    </div>
                    <div className="text-xs text-[#4D5B7C]">
                      Drive: {y.archive_drive_url || 'Belum ditautkan'} · Bucket Pruned:{' '}
                      {y.storage_pruned_at ? new Date(y.storage_pruned_at).toLocaleDateString('id-ID') : 'Belum'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={archivingYearId === y.id}
                    onClick={() => handleDownloadColdZip(y)}
                    className={SPMB_PRIMARY_BTN_CLASS}
                  >
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {archivingYearId === y.id
                        ? 'Mengemas ZIP Arsip...'
                        : 'Unduh ZIP Cold Archive'}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-[#0B1E4D]/10">
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <SpmbFieldShell id={`drv-${y.id}`} label="Tautan Google Drive Sekolah Arsip">
                        <input
                          id={`drv-${y.id}`}
                          type="url"
                          value={driveUrlDrafts[y.id] ?? y.archive_drive_url ?? ''}
                          onChange={(e) =>
                            setDriveUrlDrafts((d) => ({ ...d, [y.id]: e.target.value }))
                          }
                          placeholder="https://drive.google.com/drive/folders/..."
                          className={SPMB_INPUT_CLASS}
                        />
                      </SpmbFieldShell>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveDriveUrl(y.id)}
                      className={SPMB_SECONDARY_BTN_CLASS}
                    >
                      Catat Tautan
                    </button>
                  </div>

                  {!y.storage_pruned_at && y.archive_exported_at && y.archive_drive_url ? (
                    <div className="flex gap-2 items-end">
                      <div className="flex-1">
                        <SpmbFieldShell
                          id={`prune-${y.id}`}
                          label={`Ketik "${y.code}" untuk Hapus Berkas Lama Bucket`}
                        >
                          <input
                            id={`prune-${y.id}`}
                            type="text"
                            value={pruneConfirmDrafts[y.id] || ''}
                            onChange={(e) =>
                              setPruneConfirmDrafts((d) => ({ ...d, [y.id]: e.target.value }))
                            }
                            placeholder={y.code}
                            className={SPMB_INPUT_CLASS}
                          />
                        </SpmbFieldShell>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePruneBucket(y)}
                        className="min-h-12 px-4 rounded-xl bg-[#991B1B] text-white text-sm font-semibold hover:opacity-90"
                      >
                        Bersihkan Bucket
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
