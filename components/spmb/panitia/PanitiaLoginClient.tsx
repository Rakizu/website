'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { LogIn, Shield } from 'lucide-react';
import {
  SPMB_INPUT_CLASS,
  SPMB_PRIMARY_BTN_CLASS,
  SpmbFieldShell,
} from '@/components/spmb/SpmbUi';
import { useSpmbPortalUrls } from '@/components/spmb/SpmbPortalShell';

export function PanitiaLoginClient() {
  const { spmbHref } = useSpmbPortalUrls();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!identifier.trim() || !password) {
      setErrorMsg('Masukkan email atau username serta kata sandi panitia terlebih dahulu.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/spmb/panitia/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
        }),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; message?: string } | null;

      if (!res.ok || !json?.ok) {
        throw new Error(
          json?.message || 'Email/Username atau kata sandi panitia tidak sesuai.'
        );
      }

      window.location.assign(spmbHref('/panitia'));
    } catch (err) {
      setErrorMsg((err as Error).message || 'Gagal masuk ke Portal Panitia.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12">
      <div className="rounded-2xl border border-[#0B1E4D]/20 bg-[#FDFCFA] p-6 sm:p-8 shadow-[0_18px_42px_-24px_rgba(11,30,77,0.28)] space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-heading font-bold uppercase tracking-wider text-[#8c6419]">
            <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Akses Internal Panitia SPMB</span>
          </div>
          <h1 className="font-heading font-bold text-2xl text-[#0B1E4D]">
            Masuk Konsol Panitia &amp; Bendahara
          </h1>
          <p className="text-sm text-[#4D5B7C] leading-relaxed">
            Gunakan email atau username akun panitia (ADMIN, PELAYANAN, atau BENDAHARA).
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <SpmbFieldShell id="panitia-identifier" label="Email atau Username" required>
            <input
              id="panitia-identifier"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="username atau panitia@smpit-thoriquljannah.sch.id"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          <SpmbFieldShell id="panitia-password" label="Kata Sandi" required>
            <input
              id="panitia-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              className={SPMB_INPUT_CLASS}
            />
          </SpmbFieldShell>

          {errorMsg ? (
            <div
              role="alert"
              className="rounded-xl border border-[#991B1B]/30 bg-[#FEF2F2] text-[#991B1B] px-3.5 py-2.5 text-sm font-medium"
            >
              {errorMsg}
            </div>
          ) : null}

          <button type="submit" disabled={loading} className={`${SPMB_PRIMARY_BTN_CLASS} w-full`}>
            <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{loading ? 'Memverifikasi Akun...' : 'Masuk Portal Panitia'}</span>
          </button>
        </form>

        <div className="pt-2 border-t border-[#0B1E4D]/10 text-xs sm:text-sm text-[#4D5B7C] flex items-center justify-center">
          <Link
            href="/spmb"
            className="min-h-12 inline-flex items-center underline text-[#0B1E4D] font-semibold focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
          >
            Kembali ke Formulir SPMB
          </Link>
        </div>
      </div>
    </div>
  );
}
