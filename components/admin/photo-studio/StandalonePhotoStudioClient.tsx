'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Upload, X } from 'lucide-react';
import type { CmsMediaDomain } from '@/lib/cloudinary/naming';
import type { CmsMediaAssetRecord } from '@/lib/cms/media-repository';
import type { UploadedStudioResult } from '@/lib/studio/core/types';
import type { SessionRole } from '@/lib/auth/session';
import { PhotoStudioWorkspace } from './PhotoStudioWorkspace';
import { CanonicalTargetBar } from './CanonicalTargetBar';
import { StudioLibraryTab } from './StudioLibraryTab';
import { StudioTopNavControls } from './StudioTopNavControls';
import { StudioUploadDropzone } from './StudioUploadDropzone';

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
  const [targetOpen, setTargetOpen] = useState(false);

  const loadFile = useCallback((f: File) => {
    setSource(f);
    const cleanBase = f.name.replace(/\.[^.]+$/, '');
    if (entitySlug === 'aset-studio' && cleanBase) setEntitySlug(cleanBase);
  }, [entitySlug]);

  useEffect(() => {
    if (tab !== 'editor') return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) { loadFile(f); break; }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [tab, loadFile]);

  const handleCopySaved = async () => {
    if (!lastSaved) return;
    await navigator.clipboard.writeText(lastSaved.url).catch(() => {});
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  const navControls = (
    <StudioTopNavControls
      tab={tab}
      hasSource={Boolean(source)}
      domain={domain}
      entitySlug={entitySlug}
      targetOpen={targetOpen}
      onSelectTab={setTab}
      onToggleTarget={() => setTargetOpen((v) => !v)}
      onPickFile={() => fileRef.current?.click()}
    />
  );

  const savedBanner = lastSaved ? (
    <div role="status" className="px-3 py-1.5 bg-[#E6EAF2] border-b border-[#0B1E4D]/15 flex items-center justify-between gap-2 text-xs shrink-0">
      <div className="min-w-0 flex items-center gap-2">
        <span className="font-bold text-[#0B1E4D] shrink-0">Tersimpan:</span>
        <span className="font-mono text-[11px] text-[#4D5B7C] truncate">{lastSaved.publicId}</span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button type="button" onClick={handleCopySaved} className="h-7 px-2.5 rounded-md border border-[#0B1E4D]/20 bg-[#FDFCFA] hover:bg-[#F8F7F4] text-[11px] font-bold text-[#141D33] inline-flex items-center gap-1 cursor-pointer">
          {copiedUrl ? <Check className="w-3 h-3 text-[#1B45B4]" /> : <Copy className="w-3 h-3" />}
          <span>{copiedUrl ? 'Tersalin' : 'Salin URL'}</span>
        </button>
        <button type="button" onClick={() => setTab('library')} className="h-7 px-2.5 rounded-md bg-[#1B45B4] text-white text-[11px] font-bold cursor-pointer">
          Pustaka
        </button>
        <button type="button" onClick={() => setLastSaved(null)} aria-label="Tutup notifikasi tersimpan" className="w-7 h-7 rounded-md hover:bg-[#0B1E4D]/10 inline-flex items-center justify-center text-[#4D5B7C] cursor-pointer">
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  ) : null;

  return (
    <div className="w-full h-[100dvh] flex flex-col bg-[#F8F7F4] text-[#141D33] overflow-hidden">
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) loadFile(f); }} />

      {tab === 'editor' && source ? (
        <div className="flex-1 min-h-0">
          <PhotoStudioWorkspace
            source={source}
            domain={domain}
            entitySlug={entitySlug}
            slot={domain === 'identitas' || domain === 'konten' ? slot : undefined}
            year={domain === 'prestasi' ? year : undefined}
            mode="standalone"
            menuLeadingSlot={navControls}
            topSlot={<>{targetOpen && <CanonicalTargetBar role={role} domain={domain} entitySlug={entitySlug} slot={slot} year={year} onChangeDomain={setDomain} onChangeSlug={setEntitySlug} onChangeSlot={setSlot} onChangeYear={setYear} />}{savedBanner}</>}
            onSaved={(r) => { setLastSaved(r); setRefreshToken((n) => n + 1); }}
          />
        </div>
      ) : (
        <>
          <header className="h-11 px-2.5 bg-[#FDFCFA] border-b border-[#0B1E4D]/12 flex items-center justify-between gap-2 shrink-0">
            {navControls}
            {tab === 'editor' ? (
              <button type="button" onClick={() => fileRef.current?.click()} className="h-8 px-3 rounded-md bg-[#1B45B4] hover:bg-[#1C429E] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pilih Foto</span>
              </button>
            ) : (
              <span className="text-xs font-semibold text-[#4D5B7C] px-2 shrink-0">Pustaka Media CMS</span>
            )}
          </header>

          {savedBanner}

          {tab === 'library' ? (
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4">
              <div className="max-w-[1520px] mx-auto">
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
              </div>
            </div>
          ) : (
            <>
              {targetOpen && (
                <CanonicalTargetBar role={role} domain={domain} entitySlug={entitySlug} slot={slot} year={year} onChangeDomain={setDomain} onChangeSlug={setEntitySlug} onChangeSlot={setSlot} onChangeYear={setYear} />
              )}
              <div className="flex-1 min-h-0 flex items-center justify-center overflow-y-auto p-4 bg-[#E6EAF2]/45">
                <StudioUploadDropzone onPickDeviceFile={() => fileRef.current?.click()} onDropFile={loadFile} onOpenLibrary={() => setTab('library')} />
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
