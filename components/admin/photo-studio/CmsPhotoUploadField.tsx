'use client';

import React, { useRef, useState } from 'react';
import { FolderOpen, Loader2, Scissors, Trash2, Upload } from 'lucide-react';
import type { CmsMediaDomain } from '@/lib/cloudinary/naming';
import { quickUploadRawFileToCms } from '@/lib/studio/io/cms-uploader';
import { PhotoStudioModal } from './PhotoStudioModal';
import { CmsMediaPickerModal } from './CmsMediaPickerModal';

interface CmsPhotoUploadFieldProps {
  value: string;
  onChange: (newUrl: string) => void;
  domain: CmsMediaDomain;
  entitySlug: string;
  slot?: string;
  year?: string;
  aspectClass?: string;
  emptyLabel?: string;
  disabled?: boolean;
  containPreview?: boolean;
}

const CHECKERBOARD_BG =
  'linear-gradient(45deg, #CBD5E1 25%, #FFFFFF 25%), linear-gradient(-45deg, #CBD5E1 25%, #FFFFFF 25%), linear-gradient(45deg, transparent 75%, #CBD5E1 75%), linear-gradient(-45deg, transparent 75%, #CBD5E1 75%)';

export function CmsPhotoUploadField({
  value,
  onChange,
  domain,
  entitySlug,
  slot,
  year,
  aspectClass = 'aspect-[16/10]',
  emptyLabel = 'Pilih foto dari perangkat atau Studio',
  disabled = false,
  containPreview = false,
}: CmsPhotoUploadFieldProps) {
  const studioFileRef = useRef<HTMLInputElement>(null);
  const quickFileRef = useRef<HTMLInputElement>(null);
  const [studioSource, setStudioSource] = useState<File | string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [isQuickUploading, setIsQuickUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleQuickUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsQuickUploading(true);
    setError(null);
    try {
      const uploaded = await quickUploadRawFileToCms(file, { domain, entitySlug, slot, year });
      onChange(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      setIsQuickUploading(false);
    }
  };

  return (
    <div className="space-y-3">
      <input ref={studioFileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={disabled} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setStudioSource(f); }} />
      <input ref={quickFileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={disabled} onChange={handleQuickUpload} />

      {value ? (
        <div
          className={`relative w-full ${aspectClass} rounded-xl overflow-hidden border border-[#0B1E4D]/15 bg-[#E6EAF2]`}
          style={containPreview ? { backgroundImage: CHECKERBOARD_BG, backgroundSize: '12px 12px' } : undefined}
        >
          <img
            src={value}
            alt={entitySlug || 'Pratinjau foto'}
            className={`w-full h-full ${containPreview ? 'object-contain p-2' : 'object-cover'}`}
          />
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => studioFileRef.current?.click()}
          className={`w-full ${aspectClass} rounded-xl border-2 border-dashed border-[#0B1E4D]/25 bg-[#F8F7F4] hover:bg-[#E6EAF2]/60 flex flex-col items-center justify-center p-4 text-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          <Scissors className="w-6 h-6 text-[#1B45B4]" aria-hidden="true" />
          <span className="text-xs font-bold text-[#141D33]">{emptyLabel}</span>
          <span className="text-[11px] text-[#4D5B7C]">Otomatis standar WebP ringan</span>
        </button>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {value && (
          <button
            type="button"
            disabled={disabled || isQuickUploading}
            onClick={() => setStudioSource(value)}
            className="min-h-10 px-3 py-1.5 rounded-lg bg-[#1B45B4] hover:bg-[#1C429E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Edit di Studio</span>
          </button>
        )}
        <button
          type="button"
          disabled={disabled || isQuickUploading}
          onClick={() => studioFileRef.current?.click()}
          className="min-h-10 px-3 py-1.5 rounded-lg border border-[#0B1E4D]/20 bg-[#FDFCFA] hover:bg-[#E6EAF2] text-xs font-semibold text-[#141D33] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Upload className="w-3.5 h-3.5 text-[#1B45B4]" aria-hidden="true" />
          <span>{value ? 'Ganti & Edit' : 'Pilih & Edit'}</span>
        </button>
        <button
          type="button"
          disabled={disabled || isQuickUploading}
          onClick={() => setPickerOpen(true)}
          className="min-h-10 px-3 py-1.5 rounded-lg border border-[#0B1E4D]/20 bg-[#FDFCFA] hover:bg-[#E6EAF2] text-xs font-semibold text-[#141D33] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <FolderOpen className="w-3.5 h-3.5 text-[#8C6419]" aria-hidden="true" />
          <span>Dari Pustaka</span>
        </button>
        <button
          type="button"
          disabled={disabled || isQuickUploading}
          onClick={() => quickFileRef.current?.click()}
          className="min-h-10 px-3 py-1.5 rounded-lg border border-[#0B1E4D]/20 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-xs font-semibold text-[#4D5B7C] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          {isQuickUploading && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
          <span>{isQuickUploading ? 'Mengonversi WebP...' : 'Unggah Cepat'}</span>
        </button>
        {value && !disabled && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Hapus foto terpasang"
            className="min-h-10 px-3 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-xs font-semibold text-red-700 inline-flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hapus</span>
          </button>
        )}
      </div>

      <PhotoStudioModal
        isOpen={Boolean(studioSource)}
        source={studioSource}
        domain={domain}
        entitySlug={entitySlug}
        slot={slot}
        year={year}
        onClose={() => setStudioSource(null)}
        onSave={(newUrl) => onChange(newUrl)}
      />
      <CmsMediaPickerModal
        isOpen={pickerOpen}
        defaultDomain={domain}
        onClose={() => setPickerOpen(false)}
        onSelect={(asset) => onChange(asset.optimizedUrl)}
      />
    </div>
  );
}
