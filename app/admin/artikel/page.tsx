'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';

interface Artikel {
  id: string;
  judul: string;
  kategori: string;
  tanggal: string;
  excerpt?: string;
  penulis?: string;
  waktu_baca?: string;
  status?: string;
}

type StatusFilter = 'ALL' | 'Published' | 'Draft';

export default function AdminArtikelList() {
  const [articles, setArticles] = useState<Artikel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [userRole, setUserRole] = useState('writer');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [authRes, artRes] = await Promise.all([
          fetch('/api/auth/me'),
          fetch('/api/artikel'),
        ]);
        const authJson = await authRes.json().catch(() => null);
        const artJson = await artRes.json().catch(() => null);
        if (!active) return;
        if (authJson?.success && authJson.role) setUserRole(authJson.role);
        if (artJson?.success) setArticles(artJson.data || []);
      } catch (error) {
        console.error(error);
        if (active) setErrorBanner('Gagal memuat daftar artikel dari server.');
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((a) => {
      const normalizedStatus = a.status === 'Published' ? 'Published' : 'Draft';
      if (statusFilter !== 'ALL' && normalizedStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        a.judul.toLowerCase().includes(q) ||
        (a.kategori || '').toLowerCase().includes(q) ||
        (a.penulis || '').toLowerCase().includes(q)
      );
    });
  }, [articles, searchQuery, statusFilter]);

  const handleDelete = async (id: string, judul: string) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus "${judul}"?`)) return;
    setErrorBanner(null);

    try {
      const res = await fetch(`/api/artikel/${id}`, { method: 'DELETE' });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setArticles((prev) => prev.filter((a) => a.id !== id));
      } else {
        setErrorBanner(json?.message || 'Gagal menghapus artikel.');
      }
    } catch {
      setErrorBanner('Terjadi kesalahan jaringan saat menghapus artikel.');
    }
  };

  return (
    <div className="w-full flex-1 p-6 md:p-8 font-sans text-slate-900 max-w-[1400px] mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mb-1">Artikel &amp; Berita</h1>
          <p className="text-sm font-medium text-slate-500">
            Kelola publikasi materi wawasan dan kabar sekolah (Total: {articles.length} entri)
          </p>
        </div>
        <button
          type="button"
          onClick={() => router.push('/admin/artikel/editor/new')}
          className="min-h-[44px] flex items-center gap-2 px-6 py-2.5 bg-slate-900 text-white text-[13px] font-bold tracking-wide rounded-full hover:bg-slate-800 transition-colors shadow-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Tulis Baru
        </button>
      </div>

      {errorBanner && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
        >
          {errorBanner}
        </div>
      )}

      <div className="w-full bg-white border border-slate-200/80 rounded-t-[24px] p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <svg
            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="search"
            aria-label="Cari judul, kategori, atau penulis artikel"
            placeholder="Cari judul, kategori, atau penulis..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[44px] pl-10 pr-4 py-2 text-base sm:text-sm font-medium bg-slate-50 border border-slate-200 rounded-full outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 placeholder-slate-400 text-slate-800 transition-colors"
          />
        </div>

        <div
          role="group"
          aria-label="Filter status publikasi"
          className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-full self-start md:self-auto"
        >
          {(['ALL', 'Published', 'Draft'] as const).map((status) => {
            const active = statusFilter === status;
            const label = status === 'ALL' ? 'Semua' : status;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(status)}
                className={`min-h-[44px] px-4 rounded-full text-xs font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="w-full bg-white border-x border-b border-slate-200/80 rounded-b-[24px] shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="py-32 flex items-center justify-center text-slate-400 animate-pulse text-sm font-semibold tracking-widest uppercase">
            Memuat data...
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="py-24 px-6 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-4 border border-slate-100">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-slate-400" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
            </div>
            <p className="text-slate-700 text-sm font-semibold">
              {articles.length === 0
                ? 'Belum ada artikel tersimpan.'
                : 'Tidak ada artikel yang cocok dengan pencarian atau filter.'}
            </p>
            <p className="text-slate-500 text-xs mt-1 font-medium">
              {articles.length === 0
                ? 'Klik "Tulis Baru" untuk membuat artikel pertama Anda.'
                : 'Ubah kata kunci pencarian atau pilih filter "Semua".'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-200/80 text-[11px] text-slate-500 font-bold uppercase tracking-wider">
                  <th className="px-6 py-3.5 whitespace-nowrap w-2/5">Judul Dokumen</th>
                  <th className="px-6 py-3.5 whitespace-nowrap">Kategori</th>
                  <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                  <th className="px-6 py-3.5 whitespace-nowrap">Tanggal</th>
                  <th className="px-6 py-3.5 whitespace-nowrap text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredArticles.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/80 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-1">
                        {a.judul}
                      </div>
                      <div className="text-[13px] font-medium text-slate-500 mt-1 line-clamp-1">
                        {a.excerpt || 'Belum ada ringkasan'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest bg-slate-100 text-slate-700 border border-slate-200/80">
                        {a.kategori}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            a.status === 'Published' ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        <span className="text-[12px] font-semibold text-slate-700">{a.status}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-slate-500 text-[13px] font-medium">
                      {a.tanggal}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="flex justify-end gap-2">
                        {userRole === 'publisher' || a.status !== 'Published' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => router.push(`/admin/artikel/editor/${a.id}`)}
                              className="min-h-11 min-w-11 flex items-center justify-center text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-full transition-colors border border-transparent hover:border-blue-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                              aria-label={`Edit ${a.judul}`}
                              title="Edit Dokumen"
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                              </svg>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(a.id, a.judul)}
                              className="min-h-11 min-w-11 flex items-center justify-center text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-full transition-colors border border-transparent hover:border-red-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                              aria-label={`Hapus ${a.judul}`}
                              title="Hapus Dokumen"
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              </svg>
                            </button>
                          </>
                        ) : (
                          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-2">
                            Terkunci
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
