'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  MessageCircle,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import {
  buildDefaultStaffEmail,
  buildStaffWhatsAppCredentialUrl,
  generateReadableStaffPassword,
  normalizeStaffUsername,
} from '@/lib/auth/staff-utils';
import { buildSpmbHref } from '@/lib/site-urls';

export type CmsRoleOption = 'publisher' | 'writer' | 'none';
export type SpmbRoleOption = 'ADMIN' | 'PELAYANAN' | 'BENDAHARA' | 'none';

export interface StaffMemberRow {
  userId: string;
  email: string;
  username: string;
  fullName: string;
  title: string;
  waNumber: string;
  cmsRole: CmsRoleOption;
  spmbRole: SpmbRoleOption;
  isActive: boolean;
  emailConfirmed: boolean;
  lastSignInAt: string | null;
  createdAt: string;
}

interface OneTimeCredential {
  userId: string;
  fullName: string;
  username: string;
  email: string;
  password: string;
  cmsRole: CmsRoleOption;
  spmbRole: SpmbRoleOption;
  waNumber: string;
}

type FilterKey = 'ALL' | 'publisher' | 'writer' | 'inactive';

const INPUT_CLASS =
  'w-full min-w-0 max-w-full min-h-12 bg-white border border-slate-500 rounded-xl px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus:border-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2';

const SELECT_CLASS =
  'w-full min-w-0 max-w-full min-h-12 bg-white border border-slate-500 rounded-xl px-3.5 py-2.5 text-base text-slate-900 focus:border-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2';

function formatRoleSummary(cmsRole: CmsRoleOption, spmbRole: SpmbRoleOption): string {
  const parts: string[] = [];
  if (cmsRole === 'publisher') parts.push('Publisher CMS');
  if (cmsRole === 'writer') parts.push('Writer Artikel');
  if (spmbRole !== 'none') parts.push(`SPMB ${spmbRole}`);
  return parts.join(' + ') || 'Tanpa Peran';
}

function formatDateTime(iso: string | null): string {
  if (!iso) return 'Belum pernah login';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return 'Belum pernah login';
  }
}

export function TeamManagementClient({
  currentUserId,
  initialMembers,
  initialCmsProfilesReady = true,
}: {
  currentUserId: string;
  initialMembers?: StaffMemberRow[];
  initialCmsProfilesReady?: boolean;
}) {
  const [members, setMembers] = useState<StaffMemberRow[]>(initialMembers || []);
  const [cmsProfilesReady, setCmsProfilesReady] = useState(initialCmsProfilesReady);
  const [loading, setLoading] = useState(initialMembers === undefined);
  const [busyAction, setBusyAction] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [newForm, setNewForm] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    title: '',
    waNumber: '',
    cmsRole: 'writer' as CmsRoleOption,
    spmbRole: 'none' as SpmbRoleOption,
  });

  const [credentialModal, setCredentialModal] = useState<OneTimeCredential | null>(null);
  const [copiedCredential, setCopiedCredential] = useState(false);
  const [editingMember, setEditingMember] = useState<StaffMemberRow | null>(null);
  const [editDraft, setEditDraft] = useState({
    username: '',
    fullName: '',
    title: '',
    waNumber: '',
    cmsRole: 'writer' as CmsRoleOption,
    spmbRole: 'none' as SpmbRoleOption,
  });
  const [confirmDeleteMember, setConfirmDeleteMember] = useState<StaffMemberRow | null>(null);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/team');
      const json = (await res.json()) as {
        success?: boolean;
        members?: StaffMemberRow[];
        cmsProfilesReady?: boolean;
        message?: string;
      };
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal memuat daftar akun staf.');
      }
      setMembers(json.members || []);
      setCmsProfilesReady(json.cmsProfilesReady !== false);
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialMembers !== undefined) {
      return;
    }
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/admin/team');
        const json = (await res.json()) as {
          success?: boolean;
          members?: StaffMemberRow[];
          cmsProfilesReady?: boolean;
          message?: string;
        };
        if (!active) return;
        if (!res.ok || !json.success) {
          throw new Error(json.message || 'Gagal memuat daftar akun staf.');
        }
        setMembers(json.members || []);
        setCmsProfilesReady(json.cmsProfilesReady !== false);
      } catch (err) {
        if (active) {
          setFeedback({ type: 'err', text: (err as Error).message });
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [initialMembers]);

  useEffect(() => {
    if (!credentialModal && !editingMember && !confirmDeleteMember) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCredentialModal(null);
        setEditingMember(null);
        setConfirmDeleteMember(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [credentialModal, editingMember, confirmDeleteMember]);

  const stats = useMemo(() => {
    const publishers = members.filter((m) => m.cmsRole === 'publisher' && m.isActive).length;
    const writers = members.filter((m) => m.cmsRole === 'writer' && m.isActive).length;
    const inactive = members.filter((m) => !m.isActive).length;
    return { total: members.length, publishers, writers, inactive };
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (filter === 'publisher' && m.cmsRole !== 'publisher') return false;
      if (filter === 'writer' && m.cmsRole !== 'writer') return false;
      if (filter === 'inactive' && m.isActive) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q)
      );
    });
  }, [members, filter, search]);

  const handleFullNameChange = (val: string) => {
    setNewForm((prev) => {
      const shouldSuggestUsername =
        !prev.username || prev.username === normalizeStaffUsername(prev.fullName, '');
      const nextUsername = shouldSuggestUsername ? normalizeStaffUsername(val, '') : prev.username;
      return {
        ...prev,
        fullName: val,
        username: nextUsername,
      };
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction(true);
    setFeedback(null);
    setCopiedCredential(false);

    try {
      const res = await fetch('/api/admin/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newForm),
      });
      const json = (await res.json()) as {
        success?: boolean;
        members?: StaffMemberRow[];
        oneTimeCredential?: OneTimeCredential;
        message?: string;
      };
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal membuat akun baru.');
      }

      if (json.members) setMembers(json.members);
      if (json.oneTimeCredential) setCredentialModal(json.oneTimeCredential);

      setNewForm({
        fullName: '',
        username: '',
        email: '',
        password: '',
        title: '',
        waNumber: '',
        cmsRole: 'writer',
        spmbRole: 'none',
      });
      setFeedback({ type: 'ok', text: 'Akun baru berhasil dibuat di Supabase Auth.' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusyAction(false);
    }
  };

  const openEditModal = (m: StaffMemberRow) => {
    setEditingMember(m);
    setEditDraft({
      username: m.username,
      fullName: m.fullName,
      title: m.title,
      waNumber: m.waNumber,
      cmsRole: m.cmsRole,
      spmbRole: m.spmbRole,
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setBusyAction(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/admin/team', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: editingMember.userId,
          ...editDraft,
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        members?: StaffMemberRow[];
        message?: string;
      };
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal memperbarui peran akun.');
      }
      if (json.members) setMembers(json.members);
      setEditingMember(null);
      setFeedback({ type: 'ok', text: `Peran dan profil ${editDraft.fullName} berhasil diperbarui.` });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleActive = async (m: StaffMemberRow) => {
    setBusyAction(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/team', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: m.userId, isActive: !m.isActive }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        members?: StaffMemberRow[];
        message?: string;
      };
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal mengubah status aktif akun.');
      }
      if (json.members) setMembers(json.members);
      setFeedback({
        type: 'ok',
        text: m.isActive
          ? `Akun ${m.fullName} telah dinonaktifkan.`
          : `Akun ${m.fullName} diaktifkan kembali.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleResetPassword = async (m: StaffMemberRow) => {
    setBusyAction(true);
    setFeedback(null);
    setCopiedCredential(false);
    try {
      const res = await fetch('/api/admin/team', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: m.userId, resetPassword: true }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        members?: StaffMemberRow[];
        oneTimeCredential?: OneTimeCredential;
        message?: string;
      };
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal mereset kata sandi.');
      }
      if (json.members) setMembers(json.members);
      if (json.oneTimeCredential) setCredentialModal(json.oneTimeCredential);
      setFeedback({ type: 'ok', text: `Kata sandi baru untuk ${m.fullName} telah diterbitkan.` });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDeleteMember) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/team', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: confirmDeleteMember.userId }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        members?: StaffMemberRow[];
        message?: string;
      };
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal menghapus akun.');
      }
      if (json.members) setMembers(json.members);
      setFeedback({ type: 'ok', text: `Akun ${confirmDeleteMember.fullName} berhasil dihapus.` });
      setConfirmDeleteMember(null);
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleCopyCredential = async () => {
    if (!credentialModal) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const host = typeof window !== 'undefined' ? window.location.host : undefined;
    const loginUrl =
      credentialModal.cmsRole !== 'none'
        ? `${origin}/admin/login`
        : (() => {
            const href = buildSpmbHref('/panitia/login', host);
            return /^https?:\/\//i.test(href) ? href : `${origin}${href}`;
          })();
    const text = [
      `Portal SMP IT Thoriqul Jannah (${formatRoleSummary(credentialModal.cmsRole, credentialModal.spmbRole)})`,
      `Login: ${loginUrl}`,
      `Username: ${credentialModal.username}`,
      `Email: ${credentialModal.email}`,
      `Kata Sandi: ${credentialModal.password}`,
    ].join('\n');

    await navigator.clipboard.writeText(text);
    setCopiedCredential(true);
  };

  const loginUrlForModal = useMemo(() => {
    if (!credentialModal) return '';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const host = typeof window !== 'undefined' ? window.location.host : undefined;
    if (credentialModal.cmsRole !== 'none') {
      return `${origin}/admin/login`;
    }
    const href = buildSpmbHref('/panitia/login', host);
    return /^https?:\/\//i.test(href) ? href : `${origin}${href}`;
  }, [credentialModal]);

  const waDispatchUrl = useMemo(() => {
    if (!credentialModal) return null;
    return buildStaffWhatsAppCredentialUrl({
      waNumber: credentialModal.waNumber,
      fullName: credentialModal.fullName,
      username: credentialModal.username,
      email: credentialModal.email,
      password: credentialModal.password,
      roleSummary: formatRoleSummary(credentialModal.cmsRole, credentialModal.spmbRole),
      loginUrl: loginUrlForModal,
    });
  }, [credentialModal, loginUrlForModal]);

  return (
    <div className="w-full flex-1 px-4 sm:px-6 lg:px-8 py-6 md:py-8 font-sans text-slate-900">
      <div className="max-w-[1200px] mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Tim Redaksi &amp; Hak Akses Akun
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Kelola akun Supabase Auth nyata untuk peran Publisher, Writer berita, serta opsional Panitia SPMB.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchMembers()}
            disabled={loading || busyAction}
            className="min-h-12 px-4 rounded-xl border border-slate-500 bg-white text-slate-900 text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <RefreshCw className={`w-4 h-4 shrink-0 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Segarkan Daftar</span>
          </button>
        </div>

        {!cmsProfilesReady ? (
          <div
            role="alert"
            className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 break-words"
          >
            Tabel <code className="font-mono font-semibold break-all">public.cms_staff_profiles</code> belum dibuat di
            Supabase. Jalankan migrasi SQL <code className="font-mono font-semibold break-all">202612020002_cms_staff_profiles_and_writer_rls.sql</code>{' '}
            di Supabase SQL Editor agar penambahan akun dan profil tersimpan penuh.
          </div>
        ) : null}

        {feedback ? (
          <div
            role="alert"
            className={`rounded-xl border px-4 py-3 text-sm font-medium ${
              feedback.type === 'ok'
                ? 'border-emerald-300 bg-[#ECFDF5] text-[#065F46]'
                : 'border-red-300 bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            {feedback.text}
          </div>
        ) : null}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-semibold text-slate-600">Total Akun Terdaftar</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{stats.total}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-semibold text-slate-600">Publisher Aktif</div>
            <div className="text-2xl font-bold text-[#065F46] tabular-nums mt-1">{stats.publishers}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-semibold text-slate-600">Writer Berita Aktif</div>
            <div className="text-2xl font-bold text-[#1D4ED8] tabular-nums mt-1">{stats.writers}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-semibold text-slate-600">Akun Nonaktif</div>
            <div className="text-2xl font-bold text-[#78350F] tabular-nums mt-1">{stats.inactive}</div>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5 shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <UserPlus className="w-5 h-5 text-slate-900 shrink-0" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900">Tambah Akun Staf Baru</h2>
          </div>

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 [&>div]:min-w-0">
              <div className="space-y-1.5">
                <label htmlFor="team-new-fullname" className="block text-sm font-semibold text-slate-800">
                  Nama Lengkap &amp; Gelar <span className="text-red-700" aria-hidden="true">*</span>
                </label>
                <input
                  id="team-new-fullname"
                  type="text"
                  required
                  placeholder="Contoh: Siti Nurhaliza, S.Pd."
                  value={newForm.fullName}
                  onChange={(e) => handleFullNameChange(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="team-new-username" className="block text-sm font-semibold text-slate-800">
                  Username Login <span className="text-red-700" aria-hidden="true">*</span>
                </label>
                <input
                  id="team-new-username"
                  type="text"
                  required
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="contoh: sitinurhaliza"
                  value={newForm.username}
                  onChange={(e) =>
                    setNewForm((p) => ({
                      ...p,
                      username: normalizeStaffUsername(e.target.value, ''),
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="team-new-email" className="block text-sm font-semibold text-slate-800">
                  Email (opsional)
                </label>
                <input
                  id="team-new-email"
                  type="email"
                  placeholder={
                    newForm.username
                      ? buildDefaultStaffEmail(newForm.username)
                      : 'nama@smpit-thoriquljannah.sch.id'
                  }
                  value={newForm.email}
                  onChange={(e) => setNewForm((p) => ({ ...p, email: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="team-new-cms-role" className="block text-sm font-semibold text-slate-800">
                  Peran Studio CMS
                </label>
                <select
                  id="team-new-cms-role"
                  value={newForm.cmsRole}
                  onChange={(e) =>
                    setNewForm((p) => ({ ...p, cmsRole: e.target.value as CmsRoleOption }))
                  }
                  className={SELECT_CLASS}
                >
                  <option value="writer">Writer (Hanya Tulis Draft Artikel &amp; Profil)</option>
                  <option value="publisher">Publisher (Akses Penuh &amp; Terbitkan Berita)</option>
                  <option value="none">Tidak Ada Akses Studio CMS</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="team-new-spmb-role" className="block text-sm font-semibold text-slate-800">
                  Peran Panitia SPMB (Opsional)
                </label>
                <select
                  id="team-new-spmb-role"
                  value={newForm.spmbRole}
                  onChange={(e) =>
                    setNewForm((p) => ({ ...p, spmbRole: e.target.value as SpmbRoleOption }))
                  }
                  className={SELECT_CLASS}
                >
                  <option value="none">Tidak Ada Akses SPMB</option>
                  <option value="PELAYANAN">PELAYANAN (Verifikasi Pendaftar &amp; Berkas)</option>
                  <option value="BENDAHARA">BENDAHARA (Verifikasi Pembayaran)</option>
                  <option value="ADMIN">ADMIN (Kontrol Penuh SPMB)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="team-new-title" className="block text-sm font-semibold text-slate-800">
                  Jabatan Tampil
                </label>
                <input
                  id="team-new-title"
                  type="text"
                  placeholder="Contoh: Jurnalis Sekolah / Operator"
                  value={newForm.title}
                  onChange={(e) => setNewForm((p) => ({ ...p, title: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="team-new-wa" className="block text-sm font-semibold text-slate-800">
                  Nomor WhatsApp (untuk kirim akses)
                </label>
                <input
                  id="team-new-wa"
                  type="tel"
                  inputMode="tel"
                  placeholder="08..."
                  value={newForm.waNumber}
                  onChange={(e) => setNewForm((p) => ({ ...p, waNumber: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor="team-new-password" className="block text-sm font-semibold text-slate-800">
                  Kata Sandi Awal (kosongkan untuk acak otomatis minimal 8 karakter)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="team-new-password"
                    type="text"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="Kosongkan untuk generator otomatis"
                    value={newForm.password}
                    onChange={(e) => setNewForm((p) => ({ ...p, password: e.target.value }))}
                    className={INPUT_CLASS}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setNewForm((p) => ({ ...p, password: generateReadableStaffPassword(12) }))
                    }
                    className="min-h-12 px-4 rounded-xl border border-slate-500 bg-slate-50 text-slate-900 text-sm font-semibold whitespace-nowrap hover:bg-slate-100 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                  >
                    Acak Sandi
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
              <button
                type="submit"
                disabled={busyAction}
                className="min-h-12 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2"
              >
                <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{busyAction ? 'Menyimpan Akun...' : 'Buat Akun Staf'}</span>
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter daftar akun">
              {(
                [
                  { key: 'ALL', label: `Semua (${stats.total})` },
                  { key: 'publisher', label: `Publisher (${stats.publishers})` },
                  { key: 'writer', label: `Writer (${stats.writers})` },
                  { key: 'inactive', label: `Nonaktif (${stats.inactive})` },
                ] as Array<{ key: FilterKey; label: string }>
              ).map((tab) => {
                const active = filter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key)}
                    aria-pressed={active}
                    className={`min-h-12 px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-50 text-slate-800 border border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="w-full lg:w-72">
              <label htmlFor="team-search" className="sr-only">
                Cari akun berdasarkan nama, username, atau email
              </label>
              <input
                id="team-search"
                type="search"
                placeholder="Cari nama, username, email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-slate-600">
              Memuat daftar pengguna dari Supabase Auth...
            </div>
          ) : filteredMembers.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-600">
              Tidak ada akun staf yang cocok dengan filter saat ini.
            </div>
          ) : (
            <>
              <div className="space-y-3 lg:hidden">
                {filteredMembers.map((m) => {
                  const isSelf = m.userId === currentUserId;
                  return (
                    <article
                      key={m.userId}
                      className="rounded-xl border border-slate-200 bg-[#FAFAFA] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 break-words">
                            {m.fullName} {isSelf ? '(Anda)' : ''}
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5 break-all">
                            @{m.username} · {m.email}
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">
                            {m.title} · Login: {formatDateTime(m.lastSignInAt)}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${
                            m.isActive
                              ? 'bg-[#ECFDF5] text-[#065F46]'
                              : 'bg-[#FEF2F2] text-[#991B1B]'
                          }`}
                        >
                          {m.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
                        {m.cmsRole !== 'none' ? (
                          <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                            CMS: {m.cmsRole}
                          </span>
                        ) : null}
                        {m.spmbRole !== 'none' ? (
                          <span className="px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#78350F]">
                            SPMB: {m.spmbRole}
                          </span>
                        ) : null}
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          disabled={busyAction}
                          className="min-h-12 px-3 rounded-xl border border-slate-500 bg-white text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit Peran</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleResetPassword(m)}
                          disabled={busyAction}
                          className="min-h-12 px-3 rounded-xl border border-slate-500 bg-white text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reset Sandi</span>
                        </button>
                        {!isSelf ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleToggleActive(m)}
                              disabled={busyAction}
                              className="min-h-12 px-3 rounded-xl border border-slate-500 bg-white text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              {m.isActive ? (
                                <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>{m.isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMember(m)}
                              disabled={busyAction}
                              className="min-h-12 px-3 rounded-xl border border-red-300 bg-[#FEF2F2] text-[#991B1B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          </>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-600 bg-slate-50">
                      <th className="py-3.5 px-4">Staf &amp; Akun Login</th>
                      <th className="py-3.5 px-4">Peran Aktif</th>
                      <th className="py-3.5 px-4">Status &amp; Login Terakhir</th>
                      <th className="py-3.5 px-4 text-right">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredMembers.map((m) => {
                      const isSelf = m.userId === currentUserId;
                      return (
                        <tr key={m.userId} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900">
                              {m.fullName} {isSelf ? '(Anda)' : ''}
                            </div>
                            <div className="text-xs text-slate-600">
                              Username: <span className="font-mono font-semibold">{m.username}</span> ·{' '}
                              {m.email}
                            </div>
                            <div className="text-xs text-slate-600">
                              {m.title}
                              {m.waNumber ? ` · WA: ${m.waNumber}` : ''}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
                              {m.cmsRole !== 'none' ? (
                                <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                                  CMS: {m.cmsRole}
                                </span>
                              ) : null}
                              {m.spmbRole !== 'none' ? (
                                <span className="px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#78350F]">
                                  SPMB: {m.spmbRole}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                                m.isActive
                                  ? 'bg-[#ECFDF5] text-[#065F46]'
                                  : 'bg-[#FEF2F2] text-[#991B1B]'
                              }`}
                            >
                              {m.isActive ? 'Aktif' : 'Nonaktif'}
                            </span>
                            <div className="text-xs text-slate-600 mt-1">
                              {formatDateTime(m.lastSignInAt)}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openEditModal(m)}
                                disabled={busyAction}
                                className="min-h-11 px-3 rounded-xl border border-slate-500 bg-white text-slate-900 text-xs font-semibold hover:bg-slate-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleResetPassword(m)}
                                disabled={busyAction}
                                className="min-h-11 px-3 rounded-xl border border-slate-500 bg-white text-slate-900 text-xs font-semibold hover:bg-slate-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                              >
                                Reset Sandi
                              </button>
                              {!isSelf ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleToggleActive(m)}
                                    disabled={busyAction}
                                    className="min-h-11 px-3 rounded-xl border border-slate-500 bg-white text-slate-900 text-xs font-semibold hover:bg-slate-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                                  >
                                    {m.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteMember(m)}
                                    disabled={busyAction}
                                    aria-label={`Hapus akun ${m.fullName}`}
                                    className="min-h-11 px-3 rounded-xl border border-red-300 bg-[#FEF2F2] text-[#991B1B] text-xs font-semibold hover:bg-red-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                                  >
                                    Hapus
                                  </button>
                                </>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      {credentialModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cred-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#065F46]">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Kredensial Sekali Tampil</span>
                </div>
                <h2 id="cred-modal-title" className="text-lg font-bold text-slate-900">
                  Akses Login {credentialModal.fullName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCredentialModal(null)}
                aria-label="Tutup dialog kredensial"
                className="min-h-11 min-w-11 rounded-xl border border-slate-300 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-sm text-slate-600">
              Kata sandi ini tidak disimpan di database. Salin atau kirimkan ke staf sebelum dialog ditutup.
            </p>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
              <div>
                <span className="text-slate-600">Halaman Login: </span>
                <code className="font-mono font-semibold text-slate-900 break-all">{loginUrlForModal}</code>
              </div>
              <div>
                <span className="text-slate-600">Username: </span>
                <code className="font-mono font-semibold text-slate-900">{credentialModal.username}</code>
              </div>
              <div>
                <span className="text-slate-600">Email: </span>
                <code className="font-mono font-semibold text-slate-900">{credentialModal.email}</code>
              </div>
              <div>
                <span className="text-slate-600">Kata Sandi: </span>
                <code className="font-mono font-bold text-[#1D4ED8] bg-white px-2 py-0.5 rounded border border-slate-300">
                  {credentialModal.password}
                </code>
              </div>
              <div>
                <span className="text-slate-600">Peran: </span>
                <strong className="text-slate-900">
                  {formatRoleSummary(credentialModal.cmsRole, credentialModal.spmbRole)}
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => void handleCopyCredential()}
                className="min-h-12 px-4 rounded-xl border border-slate-500 bg-white text-slate-900 text-sm font-semibold inline-flex items-center gap-2 hover:bg-slate-100 cursor-pointer"
              >
                {copiedCredential ? (
                  <Check className="w-4 h-4 text-[#065F46]" aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{copiedCredential ? 'Tersalin' : 'Salin Akses'}</span>
              </button>

              {waDispatchUrl ? (
                <a
                  href={waDispatchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-12 px-4 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-blue-800"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Kirim via WhatsApp</span>
                </a>
              ) : null}

              <button
                type="button"
                onClick={() => setCredentialModal(null)}
                className="min-h-12 px-4 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {editingMember ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-member-title"
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="edit-member-title" className="text-lg font-bold text-slate-900">
                Edit Peran &amp; Profil Staf
              </h2>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                aria-label="Tutup dialog edit"
                className="min-h-11 min-w-11 rounded-xl border border-slate-300 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="edit-fullname" className="block text-sm font-semibold text-slate-800">
                  Nama Lengkap &amp; Gelar
                </label>
                <input
                  id="edit-fullname"
                  type="text"
                  required
                  value={editDraft.fullName}
                  onChange={(e) => setEditDraft((p) => ({ ...p, fullName: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit-username" className="block text-sm font-semibold text-slate-800">
                  Username
                </label>
                <input
                  id="edit-username"
                  type="text"
                  required
                  value={editDraft.username}
                  onChange={(e) =>
                    setEditDraft((p) => ({
                      ...p,
                      username: normalizeStaffUsername(e.target.value, ''),
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="edit-cms-role" className="block text-sm font-semibold text-slate-800">
                    Peran CMS
                  </label>
                  <select
                    id="edit-cms-role"
                    value={editDraft.cmsRole}
                    disabled={editingMember.userId === currentUserId}
                    onChange={(e) =>
                      setEditDraft((p) => ({ ...p, cmsRole: e.target.value as CmsRoleOption }))
                    }
                    className={SELECT_CLASS}
                  >
                    <option value="writer">Writer</option>
                    <option value="publisher">Publisher</option>
                    <option value="none">Tidak Ada</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="edit-spmb-role" className="block text-sm font-semibold text-slate-800">
                    Peran SPMB
                  </label>
                  <select
                    id="edit-spmb-role"
                    value={editDraft.spmbRole}
                    onChange={(e) =>
                      setEditDraft((p) => ({ ...p, spmbRole: e.target.value as SpmbRoleOption }))
                    }
                    className={SELECT_CLASS}
                  >
                    <option value="none">Tidak Ada</option>
                    <option value="PELAYANAN">PELAYANAN</option>
                    <option value="BENDAHARA">BENDAHARA</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="edit-title" className="block text-sm font-semibold text-slate-800">
                    Jabatan
                  </label>
                  <input
                    id="edit-title"
                    type="text"
                    value={editDraft.title}
                    onChange={(e) => setEditDraft((p) => ({ ...p, title: e.target.value }))}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="edit-wa" className="block text-sm font-semibold text-slate-800">
                    No. WhatsApp
                  </label>
                  <input
                    id="edit-wa"
                    type="tel"
                    value={editDraft.waNumber}
                    onChange={(e) => setEditDraft((p) => ({ ...p, waNumber: e.target.value }))}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="min-h-12 px-4 rounded-xl border border-slate-500 bg-white text-slate-900 text-sm font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busyAction}
                className="min-h-12 px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                {busyAction ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {confirmDeleteMember ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-member-title"
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 space-y-4 shadow-xl">
            <h2 id="delete-member-title" className="text-lg font-bold text-[#991B1B]">
              Hapus Akun {confirmDeleteMember.fullName}?
            </h2>
            <p className="text-sm text-slate-700">
              Akun <code className="font-mono font-semibold">{confirmDeleteMember.email}</code> akan
              dihapus permanen dari Supabase Auth. Artikel dan data sekolah yang pernah dibuat tetap aman.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteMember(null)}
                className="min-h-12 px-4 rounded-xl border border-slate-500 bg-white text-slate-900 text-sm font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={busyAction}
                className="min-h-12 px-5 rounded-xl bg-[#991B1B] text-white text-sm font-semibold hover:bg-red-900 cursor-pointer disabled:opacity-50"
              >
                {busyAction ? 'Menghapus...' : 'Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
