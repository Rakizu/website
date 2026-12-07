'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Check, FolderOpen, Search, X } from 'lucide-react';
import { CMS_MEDIA_DOMAINS, type CmsMediaDomain } from '@/lib/cloudinary/naming';
import { getDomainStudioProfile, WRITER_MEDIA_DOMAINS } from '@/lib/studio/core/domain-profiles';
import { formatBytesReadable } from '@/lib/studio/io/webp-exporter';
import type { CmsMediaAssetRecord } from '@/lib/cms/media-repository';

interface CmsMediaPickerModalProps {
  isOpen: boolean;
  defaultDomain: CmsMediaDomain;
  onClose: () => void;
  onSelect: (asset: CmsMediaAssetRecord) => void;
}

export function CmsMediaPickerModal({
  isOpen,
  defaultDomain,
  onClose,
  onSelect,
}: CmsMediaPickerModalProps) {
  const [role, setRole] = useState<'publisher' | 'writer'>('writer');
  const [domainOverride, setDomainOverride] = useState<string | null>(null);
  const selectedDomain = domainOverride ?? defaultDomain;
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<CmsMediaAssetRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const fetchMedia = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '48' });
      if (selectedDomain) params.set('domain', selectedDomain);
      if (query.trim()) params.set('q', query.trim());
      const res = await fetch(`/api/media?${params.toString()}`, { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.message || 'Gagal memuat pustaka media.');
      setRole(json.role === 'publisher' ? 'publisher' : 'writer');
      setItems(Array.isArray(json.data) ? json.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat pustaka.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedDomain, query]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(fetchMedia, 180);
    return () => window.clearTimeout(timer);
  }, [isOpen, fetchMedia]);

  if (!isOpen) return null;
  const allowedDomains = role === 'publisher' ? CMS_MEDIA_DOMAINS : WRITER_MEDIA_DOMAINS;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pilih Foto dari Pustaka Studio"
      className="fixed inset-0 z-[170] bg-[#040A1A]/70 flex items-center justify-center p-3 sm:p-6"
    >
      <div className="w-full max-w-4xl max-h-[88vh] rounded-xl border border-[#0B1E4D]/20 bg-[#F8F7F4] flex flex-col overflow-hidden shadow-2xl">
        <header className="px-5 py-3.5 bg-[#FDFCFA] border-b border-[#0B1E4D]/12 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0B1E4D]">Pustaka Hasil Studio Foto</h2>
            <p className="text-xs text-[#4D5B7C]">Pilih foto berstandar WebP yang sudah diedit di Studio Foto.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup pustaka media" className="w-9 h-9 rounded-lg border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] cursor-pointer">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <div className="px-5 py-3 bg-[#FDFCFA] border-b border-[#0B1E4D]/12 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-sm">
            <label htmlFor="picker-search" className="sr-only">Cari nama aset foto</label>
            <Search className="w-4 h-4 text-[#4D5B7C] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input id="picker-search" type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama subjek atau path..." className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#0B1E4D]/20 bg-[#F8F7F4] text-xs font-medium text-[#141D33]" />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="picker-domain" className="text-xs font-semibold text-[#4D5B7C]">Modul:</label>
            <select id="picker-domain" value={selectedDomain} onChange={(e) => setDomainOverride(e.target.value)} className="py-2 px-3 rounded-lg border border-[#0B1E4D]/20 bg-[#F8F7F4] text-xs font-semibold text-[#141D33] cursor-pointer">
              <option value="all">Semua Modul Diizinkan</option>
              {allowedDomains.map((d) => (
                <option key={d} value={d}>{getDomainStudioProfile(d).label} ({d})</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {isLoading ? (
            <div className="py-12 text-center text-xs font-semibold text-[#4D5B7C]">Memuat aset dari pustaka media sekolah...</div>
          ) : error ? (
            <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />{error}</span>
              <button type="button" onClick={fetchMedia} className="px-3 py-1.5 rounded-lg bg-white border border-red-300 font-bold cursor-pointer">Coba Lagi</button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-14 text-center space-y-2 text-[#4D5B7C]">
              <FolderOpen className="w-8 h-8 mx-auto text-[#A8B4CC]" aria-hidden="true" />
              <p className="text-sm font-bold text-[#141D33]">Belum ada foto tersimpan di filter ini</p>
              <p className="text-xs max-w-md mx-auto">Edit foto lewat menu Studio Foto atau klik Pilih &amp; Edit di formulir ini.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {items.map((asset) => {
                const leaf = asset.publicId.split('/').pop() || asset.entitySlug;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => {
                      onSelect(asset);
                      onClose();
                    }}
                    className="group text-left rounded-xl border border-[#0B1E4D]/15 bg-[#FDFCFA] hover:border-[#1B45B4] overflow-hidden flex flex-col cursor-pointer transition-colors"
                  >
                    <div className="w-full aspect-[4/3] bg-[#E6EAF2] relative overflow-hidden">
                      <img src={asset.optimizedUrl} alt={asset.entitySlug || leaf} className="w-full h-full object-cover" />
                      <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#0B1E4D]/85 text-white text-[10px] font-bold uppercase">{asset.format}</span>
                    </div>
                    <div className="p-2.5 space-y-1 flex-1 w-full">
                      <div className="text-xs font-bold text-[#141D33] truncate">{leaf}</div>
                      <div className="text-[11px] text-[#4D5B7C] flex items-center justify-between gap-1">
                        <span>{formatBytesReadable(asset.sizeBytes)}</span>
                        {asset.width && asset.height && <span>{asset.width}x{asset.height}</span>}
                      </div>
                      <div className="pt-1 text-[11px] font-bold text-[#1B45B4] inline-flex items-center gap-1">
                        <Check className="w-3 h-3" aria-hidden="true" /><span>Pakai Foto Ini</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
