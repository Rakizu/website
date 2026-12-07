'use client';

import React, { useRef, useState } from 'react';
import { Check, Copy, FolderOpen, Scissors, Upload } from 'lucide-react';
import type { CmsMediaDomain } from '@/lib/cloudinary/naming';
import type { CmsMediaAssetRecord } from '@/lib/cms/media-repository';
import type { UploadedStudioResult } from '@/lib/studio/core/types';
import type { SessionRole } from '@/lib/auth/session';
import { PhotoStudioWorkspace } from './PhotoStudioWorkspace';
import { CanonicalTargetBar } from './CanonicalTargetBar';
import { StudioLibraryTab } from './StudioLibraryTab';

export function StandalonePhotoStudioClient({ role }: { role: SessionRole }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<'editor' | 'library'>('editor');
  const [source, setSource] = useState<File | string | null>(null);
  const [domain, setDomain] = useState<CmsMediaDomain>(role === 'publisher' ? 'guru' : 'artikel-cover');
  const [entitySlug, setEntitySlug] = useState('aset-studio');
  const [slot, setSlot] = useState('hero');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [lastSaved, setLastSaved] = useState<UploadedStudioResult | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const handleSaved = (result: UploadedStudioResult) => {
    setLastSaved(result);
    setRefreshToken((n) => n + 1);
  };

  const handleCopySaved = async () => {
    if (!lastSaved) return;
    await navigator.clipboard.writeText(lastSaved.url).catch(() => {});
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0B1E4D]">Studio Foto CMS</h1>
          <p className="text-xs sm:text-sm text-[#4D5B7C]">
            Hapus Background, penamaan kanonik Cloudinary, dan standar WebP ringan siap pakai di CMS.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#0B1E4D]/15 bg-[#FDFCFA] p-1 gap-1 self-start">
          <button
            type="button"
            onClick={() => setTab('editor')}
            aria-pressed={tab === 'editor'}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${tab === 'editor' ? 'bg-[#0B1E4D] text-white' : 'text-[#4D5B7C] hover:text-[#141D33]'}`}
          >
            <Scissors className="w-3.5 h-3.5" aria-hidden="true" /><span>Studio Editor</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('library')}
            aria-pressed={tab === 'library'}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${tab === 'library' ? 'bg-[#0B1E4D] text-white' : 'text-[#4D5B7C] hover:text-[#141D33]'}`}
          >
            <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" /><span>Pustaka Hasil Studio</span>
          </button>
        </div>
      </div>

      {lastSaved && (
        <div role="status" className="rounded-xl border border-[#0B1E4D]/20 bg-[#FDFCFA] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#0B1E4D]">
              Tersimpan &amp; muncul otomatis di tombol Dari Pustaka ({lastSaved.publicId})
            </div>
            <div className="text-[11px] font-mono text-[#4D5B7C] truncate">{lastSaved.url}</div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={handleCopySaved} className="px-3 py-1.5 rounded-lg border border-[#0B1E4D]/20 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-xs font-bold text-[#141D33] inline-flex items-center gap-1 cursor-pointer">
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#1B45B4]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedUrl ? 'Tersalin' : 'Salin URL'}</span>
            </button>
            <button type="button" onClick={() => setTab('library')} className="px-3 py-1.5 rounded-lg bg-[#1B45B4] text-white text-xs font-bold cursor-pointer">
              Lihat di Pustaka
            </button>
          </div>
        </div>
      )}

      {tab === 'library' ? (
        <StudioLibraryTab
          role={role}
          refreshToken={refreshToken}
          onEditAsset={(asset: CmsMediaAssetRecord) => {
            setDomain(asset.domain);
            setEntitySlug(asset.entitySlug || 'aset-studio');
            setSource(asset.secureUrl);
            setTab('editor');
          }}
        />
      ) : (
        <div className="rounded-xl border border-[#0B1E4D]/20 bg-[#FDFCFA] overflow-hidden shadow-sm">
          <CanonicalTargetBar
            role={role}
            domain={domain}
            entitySlug={entitySlug}
            slot={slot}
            year={year}
            onChangeDomain={setDomain}
            onChangeSlug={setEntitySlug}
            onChangeSlot={setSlot}
            onChangeYear={setYear}
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) {
                setSource(f);
                const cleanBase = f.name.replace(/\.[^.]+$/, '');
                if (entitySlug === 'aset-studio' && cleanBase) setEntitySlug(cleanBase);
              }
            }}
          />

          {!source ? (
            <div className="py-16 px-6 text-center space-y-4">
              <div className="max-w-md mx-auto space-y-2">
                <h2 className="text-base font-bold text-[#0B1E4D]">Pilih Foto untuk Mulai Mengedit</h2>
                <p className="text-xs text-[#4D5B7C] leading-relaxed">
                  Tentukan modul tujuan dan nama aset di atas. Hasil edit tersimpan dengan penamaan kanonik dan langsung tersedia di seluruh form CMS.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <button type="button" onClick={() => fileRef.current?.click()} className="min-h-11 px-5 py-2.5 rounded-xl bg-[#1B45B4] hover:bg-[#1C429E] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" aria-hidden="true" /><span>Pilih Foto dari Perangkat</span>
                </button>
                <button type="button" onClick={() => setTab('library')} className="min-h-11 px-4 py-2.5 rounded-xl border border-[#0B1E4D]/20 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-xs font-bold text-[#141D33] inline-flex items-center gap-2 cursor-pointer">
                  <FolderOpen className="w-4 h-4" aria-hidden="true" /><span>Buka dari Pustaka</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="h-[calc(100vh-220px)] min-h-[600px] flex flex-col">
              <div className="px-4 py-1.5 bg-[#E6EAF2]/60 border-b border-[#0B1E4D]/12 flex items-center justify-between text-xs">
                <span className="text-[#4D5B7C]">Ingin mengganti bahan foto?</span>
                <button type="button" onClick={() => fileRef.current?.click()} className="font-bold text-[#1B45B4] hover:underline cursor-pointer">Pilih File Lain</button>
              </div>
              <div className="flex-1 min-h-0">
                <PhotoStudioWorkspace
                  source={source}
                  domain={domain}
                  entitySlug={entitySlug}
                  slot={domain === 'identitas' || domain === 'konten' ? slot : undefined}
                  year={domain === 'prestasi' ? year : undefined}
                  mode="standalone"
                  onSaved={handleSaved}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
