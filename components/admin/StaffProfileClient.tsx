'use client';

import React, { useState } from 'react';
import { KeyRound, Save, UserCheck } from 'lucide-react';
import type { SessionRole } from '@/lib/auth/session';

interface StaffProfileClientProps {
  initialProfile: {
    userId: string;
    email: string;
    username: string;
    fullName: string;
    title: string;
    waNumber: string;
    role: SessionRole;
    hasSpmbAccess: boolean;
  };
}

const INPUT_CLASS =
  'w-full min-h-12 bg-white border border-slate-500 rounded-xl px-4 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus:border-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2';

export function StaffProfileClient({ initialProfile }: StaffProfileClientProps) {
  const [fullName, setFullName] = useState(initialProfile.fullName);
  const [title, setTitle] = useState(initialProfile.title);
  const [waNumber, setWaNumber] = useState(initialProfile.waNumber);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (newPassword && newPassword !== confirmPassword) {
      setFeedback({ type: 'err', text: 'Konfirmasi kata sandi baru tidak cocok.' });
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        fullName,
        title,
        waNumber,
      };
      if (newPassword.trim()) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }

      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        success?: boolean;
        passwordUpdated?: boolean;
        message?: string;
      };
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal memperbarui profil.');
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({
        type: 'ok',
        text: json.passwordUpdated
          ? 'Profil dan kata sandi baru berhasil diperbarui.'
          : 'Biodata profil penulis berhasil diperbarui.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full flex-1 px-4 sm:px-6 lg:px-8 py-6 md:py-8 font-sans text-slate-900">
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Profil &amp; Keamanan Akun</h1>
          <p className="text-sm text-slate-600 mt-1">
            Nama dan jabatan ini otomatis digunakan sebagai identitas penulis saat Anda membuat artikel baru.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Akun Terautentikasi Supabase
              </div>
              <div className="font-bold text-base text-slate-900 mt-0.5">
                @{initialProfile.username} · {initialProfile.email}
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{initialProfile.role === 'publisher' ? 'Publisher (Admin)' : 'Writer (Penulis)'}</span>
              </span>
              {initialProfile.hasSpmbAccess ? (
                <span className="px-3 py-1 rounded-full bg-[#ECFDF5] text-[#065F46]">
                  Akses Panitia SPMB Aktif
                </span>
              ) : null}
            </div>
          </div>
        </div>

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

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)]"
        >
          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-2">
              Identitas Penulis &amp; Kontak
            </h2>

            <div className="space-y-1.5">
              <label htmlFor="profile-fullname" className="block text-sm font-semibold text-slate-800">
                Nama Lengkap &amp; Gelar <span className="text-red-700" aria-hidden="true">*</span>
              </label>
              <input
                id="profile-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="profile-title" className="block text-sm font-semibold text-slate-800">
                  Jabatan <span className="text-red-700" aria-hidden="true">*</span>
                </label>
                <input
                  id="profile-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="profile-wa" className="block text-sm font-semibold text-slate-800">
                  Nomor WhatsApp
                </label>
                <input
                  id="profile-wa"
                  type="tel"
                  inputMode="tel"
                  placeholder="08..."
                  value={waNumber}
                  onChange={(e) => setWaNumber(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          <div className="space-y-4 pt-2 border-t border-slate-200">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
              <h2>Ganti Kata Sandi (Opsional)</h2>
            </div>
            <p className="text-xs text-slate-600">
              Biarkan kosong jika Anda tidak ingin mengubah kata sandi saat ini.
            </p>

            <div className="space-y-1.5">
              <label htmlFor="profile-current-pwd" className="block text-sm font-semibold text-slate-800">
                Kata Sandi Saat Ini
              </label>
              <input
                id="profile-current-pwd"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="profile-new-pwd" className="block text-sm font-semibold text-slate-800">
                  Kata Sandi Baru (min. 8 karakter)
                </label>
                <input
                  id="profile-new-pwd"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="profile-confirm-pwd" className="block text-sm font-semibold text-slate-800">
                  Ulangi Kata Sandi Baru
                </label>
                <input
                  id="profile-confirm-pwd"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="min-h-12 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Profil'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
