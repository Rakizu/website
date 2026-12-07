'use client';

import React from 'react';
import { CMS_MEDIA_DOMAINS, type CmsMediaDomain } from '@/lib/cloudinary/naming';
import {
  buildCanonicalPreviewPath,
  getDomainStudioProfile,
  WRITER_MEDIA_DOMAINS,
} from '@/lib/studio/core/domain-profiles';
import type { SessionRole } from '@/lib/auth/session';

interface CanonicalTargetBarProps {
  role: SessionRole;
  domain: CmsMediaDomain;
  entitySlug: string;
  slot: string;
  year: string;
  onChangeDomain: (domain: CmsMediaDomain) => void;
  onChangeSlug: (slug: string) => void;
  onChangeSlot: (slot: string) => void;
  onChangeYear: (year: string) => void;
}

export function CanonicalTargetBar({
  role,
  domain,
  entitySlug,
  slot,
  year,
  onChangeDomain,
  onChangeSlug,
  onChangeSlot,
  onChangeYear,
}: CanonicalTargetBarProps) {
  const allowedDomains = role === 'publisher' ? CMS_MEDIA_DOMAINS : WRITER_MEDIA_DOMAINS;
  const showSlot = domain === 'identitas' || domain === 'konten';
  const showYear = domain === 'prestasi';
  const preview = buildCanonicalPreviewPath({
    domain,
    entitySlug,
    slot: showSlot ? slot : undefined,
    year: showYear ? year : undefined,
    format: 'image/webp',
  });

  return (
    <div className="px-4 py-2.5 bg-[#F8F7F4] border-b border-[#0B1E4D]/12 flex flex-wrap items-end gap-3 text-xs">
      <div className="min-w-[190px]">
        <label htmlFor="canonical-domain" className="block text-[11px] font-bold text-[#4D5B7C] mb-1">
          Tujuan Modul CMS
        </label>
        <select
          id="canonical-domain"
          value={domain}
          onChange={(e) => onChangeDomain(e.target.value as CmsMediaDomain)}
          className="w-full py-1.5 px-2.5 rounded-lg border border-[#0B1E4D]/20 bg-[#FDFCFA] font-semibold text-[#141D33] cursor-pointer"
        >
          {allowedDomains.map((d) => (
            <option key={d} value={d}>
              {getDomainStudioProfile(d).label} ({d})
            </option>
          ))}
        </select>
      </div>

      <div className="flex-1 min-w-[180px] max-w-xs">
        <label htmlFor="canonical-slug" className="block text-[11px] font-bold text-[#4D5B7C] mb-1">
          Nama Subjek / Aset (Penamaan File)
        </label>
        <input
          id="canonical-slug"
          type="text"
          value={entitySlug}
          onChange={(e) => onChangeSlug(e.target.value)}
          placeholder="mis. ustadz-ahmad atau lomba-tahfidz"
          className="w-full py-1.5 px-2.5 rounded-lg border border-[#0B1E4D]/20 bg-[#FDFCFA] font-medium text-[#141D33]"
        />
      </div>

      {showSlot && (
        <div className="w-[150px]">
          <label htmlFor="canonical-slot" className="block text-[11px] font-bold text-[#4D5B7C] mb-1">
            Slot Khusus
          </label>
          <select
            id="canonical-slot"
            value={slot}
            onChange={(e) => onChangeSlot(e.target.value)}
            className="w-full py-1.5 px-2.5 rounded-lg border border-[#0B1E4D]/20 bg-[#FDFCFA] font-semibold text-[#141D33] cursor-pointer"
          >
            {domain === 'identitas' ? (
              <>
                <option value="hero">Hero Beranda</option>
                <option value="logo">Logo Sekolah</option>
                <option value="pilar-sholeh">Pilar Sholeh</option>
                <option value="pilar-kreatif">Pilar Kreatif</option>
                <option value="pilar-mandiri">Pilar Mandiri</option>
                <option value="pilar-berprestasi">Pilar Berprestasi</option>
              </>
            ) : (
              <option value="visimisi">Foto Visi Misi</option>
            )}
          </select>
        </div>
      )}

      {showYear && (
        <div className="w-[96px]">
          <label htmlFor="canonical-year" className="block text-[11px] font-bold text-[#4D5B7C] mb-1">
            Tahun
          </label>
          <input
            id="canonical-year"
            type="text"
            maxLength={4}
            value={year}
            onChange={(e) => onChangeYear(e.target.value)}
            placeholder="2026"
            className="w-full py-1.5 px-2.5 rounded-lg border border-[#0B1E4D]/20 bg-[#FDFCFA] font-mono text-[#141D33]"
          />
        </div>
      )}

      <div className="flex-1 min-w-[240px]">
        <span className="block text-[11px] font-bold text-[#4D5B7C] mb-1">
          Path Kanonik Cloudinary &amp; Pustaka
        </span>
        <div className="py-1.5 px-2.5 rounded-lg border border-[#0B1E4D]/12 bg-[#E6EAF2] font-mono text-[11px] text-[#0B1E4D] truncate">
          {preview.fullPath}
        </div>
      </div>
    </div>
  );
}
