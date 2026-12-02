'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { LogIn, ShieldCheck } from 'lucide-react';

export default function AdminLogin() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      const data = (await res.json()) as { success?: boolean; message?: string };

      if (!res.ok || !data.success) {
        setError(data.message || 'Autentikasi Studio CMS gagal.');
        return;
      }

      // Hard navigate so SSR AdminLayout re-reads fresh Supabase session cookies cleanly.
      window.location.assign('/admin/artikel');
    } catch {
      setError('Terjadi kesalahan jaringan saat menghubungi server autentikasi.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-[100dvh] w-full bg-[#FAFAFA] flex items-center justify-center px-4 py-10 z-[3000]">
      <div className="relative z-20 w-full max-w-md p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-[0_8px_30px_rgba(15,23,42,0.06)] space-y-6">
        <div className="space-y-2">
          <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center shadow-sm">
            <span className="font-heading font-bold text-sm text-white tracking-widest">TJ</span>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 pt-1">
            <ShieldCheck className="w-4 h-4 text-slate-700" aria-hidden="true" />
            <span>Studio CMS SMP IT Thoriqul Jannah</span>
          </div>
          <h1 className="font-sans font-bold text-xl sm:text-2xl tracking-tight text-slate-900">
            Masuk ke Studio Konten
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Gunakan akun Supabase Auth internal ber-role <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">publisher</code> atau <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">writer</code>.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-cms-identifier" className="block text-sm font-semibold text-slate-800">
              Email atau Username CMS <span className="text-red-700" aria-hidden="true">*</span>
            </label>
            <input
              id="admin-cms-identifier"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="username atau email@smpit-thoriquljannah.sch.id"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full min-h-12 bg-white border border-slate-500 rounded-xl px-4 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus:border-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-cms-password" className="block text-sm font-semibold text-slate-800">
              Kata Sandi <span className="text-red-700" aria-hidden="true">*</span>
            </label>
            <input
              id="admin-cms-password"
              type="password"
              autoComplete="current-password"
              placeholder="Masukkan kata sandi akun"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-12 bg-white border border-slate-500 rounded-xl px-4 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus:border-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2"
              required
            />
          </div>

          {error ? (
            <div
              role="alert"
              className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-red-800 text-sm font-medium"
            >
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full min-h-12 rounded-xl bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2"
          >
            <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isLoading ? 'Memverifikasi Sesi...' : 'Masuk Studio CMS'}</span>
          </button>
        </form>

        <div className="pt-3 border-t border-slate-200 flex items-center justify-center text-xs sm:text-sm">
          <Link
            href="/"
            className="min-h-12 inline-flex items-center text-slate-700 underline hover:text-slate-900 font-medium focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            Beranda Sekolah
          </Link>
        </div>
      </div>
    </div>
  );
}
