'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, FolderOpen, Search } from 'lucide-react';
import { CMS_MEDIA_DOMAINS } from '@/lib/cloudinary/naming';
import { getDomainStudioProfile, WRITER_MEDIA_DOMAINS } from '@/lib/studio/core/domain-profiles';
import type { CmsMediaAssetRecord } from '@/lib/cms/media-repository';
import type { SessionRole } from '@/lib/auth/session';
import { StudioLibraryCard } from './StudioLibraryCard';

interface StudioLibraryTabProps {
  role: SessionRole;
  refreshToken: number;
  onEditAsset: (asset: CmsMediaAssetRecord) => void;
}

export function StudioLibraryTab({
  role,
  refreshToken,
  onEditAsset,
}: StudioLibraryTabProps) {
  const [domain, setDomain] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<CmsMediaAssetRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadAssets = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (domain !== 'all') params.set('domain', domain);
      if (query.trim()) params.set('q', query.trim());
      params.set('limit', '60');

      const res = await fetch(`/api/media?${params.toString()}`, { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Gagal memuat pustaka media.');
      }
      setItems(Array.isArray(json.data) ? json.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat pustaka.');
    } finally {
      setIsLoading(false);
    }
  }, [domain, query]);

  useEffect(() => {
    const t = window.setTimeout(loadAssets, 160);
    return () => window.clearTimeout(t);
  }, [loadAssets, refreshToken]);

  const handleCopyUrl = async (asset: CmsMediaAssetRecord) => {
    await navigator.clipboard.writeText(asset.optimizedUrl).catch(() => {});
    setCopiedId(asset.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === asset.id ? null : prev)), 1800);
  };

  const handleDelete = async (asset: CmsMediaAssetRecord) => {
    if (!window.confirm(`Hapus aset kanonik "${asset.publicId}" dari pustaka dan Cloudinary?`)) {
      return;
    }
    const res = await fetch(`/api/media/${asset.id}`, { method: 'DELETE' });
    if (res.ok) {
      setItems((prev) => prev.filter((item) => item.id !== asset.id));
    }
  };

  const allowedDomains = role === 'publisher' ? CMS_MEDIA_DOMAINS : WRITER_MEDIA_DOMAINS;

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl border border-[#0B1E4D]/12 bg-[#FDFCFA] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <label htmlFor="lib-search" className="sr-only">Cari foto di pustaka</label>
          <Search className="w-4 h-4 text-[#4D5B7C] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            id="lib-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama subjek atau path Cloudinary..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#0B1E4D]/20 bg-[#F8F7F4] text-xs font-medium text-[#141D33]"
          />
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="lib-domain" className="text-xs font-semibold text-[#4D5B7C]">Filter Modul:</label>
          <select
            id="lib-domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            className="py-2 px-3 rounded-lg border border-[#0B1E4D]/20 bg-[#F8F7F4] text-xs font-semibold text-[#141D33] cursor-pointer"
          >
            <option value="all">Semua Modul Diizinkan</option>
            {allowedDomains.map((d) => (
              <option key={d} value={d}>
                {getDomainStudioProfile(d).label} ({d})
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="py-16 text-center text-xs font-semibold text-[#4D5B7C]">
          Memuat pustaka media terstandarisasi...
        </div>
      ) : error ? (
        <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : items.length === 0 ? (
        <div className="py-16 rounded-xl border border-[#0B1E4D]/12 bg-[#FDFCFA] text-center space-y-2 text-[#4D5B7C]">
          <FolderOpen className="w-8 h-8 mx-auto text-[#A8B4CC]" aria-hidden="true" />
          <p className="text-sm font-bold text-[#141D33]">Pustaka Studio masih kosong pada filter ini</p>
          <p className="text-xs">Edit lalu klik Simpan ke CMS di tab Studio Editor agar hasilnya muncul di sini.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((asset) => (
            <StudioLibraryCard
              key={asset.id}
              asset={asset}
              role={role}
              copied={copiedId === asset.id}
              onEdit={onEditAsset}
              onCopy={handleCopyUrl}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
