import React from 'react';
import { Check, Copy, Download, Scissors, Trash2 } from 'lucide-react';
import { formatBytesReadable } from '@/lib/studio/io/webp-exporter';
import type { CmsMediaAssetRecord } from '@/lib/cms/media-repository';
import type { SessionRole } from '@/lib/auth/session';

interface StudioLibraryCardProps {
  asset: CmsMediaAssetRecord;
  role: SessionRole;
  copied: boolean;
  onEdit: (asset: CmsMediaAssetRecord) => void;
  onCopy: (asset: CmsMediaAssetRecord) => void;
  onDelete: (asset: CmsMediaAssetRecord) => void;
}

export function StudioLibraryCard({
  asset,
  role,
  copied,
  onEdit,
  onCopy,
  onDelete,
}: StudioLibraryCardProps) {
  const leaf = asset.publicId.split('/').pop() || asset.entitySlug;

  return (
    <article className="rounded-xl border border-[#0B1E4D]/15 bg-[#FDFCFA] overflow-hidden flex flex-col">
      <div className="relative w-full aspect-[4/3] bg-[#E6EAF2]">
        <img
          src={asset.optimizedUrl}
          alt={asset.entitySlug || leaf}
          className="w-full h-full object-cover"
        />
        <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#0B1E4D]/90 text-white text-[10px] font-bold">
          {asset.domain}
        </span>
        <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-[#FDFCFA]/95 text-[#0B1E4D] text-[10px] font-bold uppercase">
          {asset.format}
        </span>
      </div>

      <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
        <div>
          <h3 className="text-xs font-bold text-[#141D33] truncate" title={asset.publicId}>
            {leaf}
          </h3>
          <p className="text-[11px] font-mono text-[#4D5B7C] truncate">{asset.folder}</p>
          <p className="text-[11px] text-[#4D5B7C] mt-0.5">
            {formatBytesReadable(asset.sizeBytes)}
            {asset.width && asset.height ? ` · ${asset.width}x${asset.height}px` : ''}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => onEdit(asset)}
            className="py-1.5 px-2 rounded-lg bg-[#1B45B4] hover:bg-[#1C429E] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Scissors className="w-3 h-3" aria-hidden="true" />
            <span>Edit Lagi</span>
          </button>

          <button
            type="button"
            onClick={() => onCopy(asset)}
            className="py-1.5 px-2 rounded-lg border border-[#0B1E4D]/20 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-[#141D33] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            {copied ? (
              <Check className="w-3 h-3 text-[#1B45B4]" aria-hidden="true" />
            ) : (
              <Copy className="w-3 h-3" aria-hidden="true" />
            )}
            <span>{copied ? 'Tersalin' : 'Salin URL'}</span>
          </button>

          <a
            href={asset.secureUrl}
            download={`${leaf}.${asset.format || 'webp'}`}
            target="_blank"
            rel="noreferrer"
            className="py-1.5 px-2 rounded-lg border border-[#0B1E4D]/15 bg-[#FDFCFA] hover:bg-[#E6EAF2] text-[#141D33] text-[11px] font-semibold inline-flex items-center justify-center gap-1"
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            <span>Unduh</span>
          </a>

          {role === 'publisher' && (
            <button
              type="button"
              onClick={() => onDelete(asset)}
              className="py-1.5 px-2 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
              <span>Hapus</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
