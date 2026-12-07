'use client';

import React, { useEffect } from 'react';
import { resolveCmsMediaDomain, type CmsMediaDomain } from '@/lib/cloudinary/naming';
import type { UploadedStudioResult } from '@/lib/studio/core/types';
import { PhotoStudioWorkspace } from './PhotoStudioWorkspace';

interface PhotoStudioModalProps {
  isOpen: boolean;
  source: File | string | null;
  domain?: CmsMediaDomain | string;
  entitySlug?: string;
  slot?: string;
  year?: string;
  onClose: () => void;
  onSave: (url: string, meta?: UploadedStudioResult) => void;
}

export function PhotoStudioModal({
  isOpen,
  source,
  domain,
  entitySlug = 'aset',
  slot,
  year,
  onClose,
  onSave,
}: PhotoStudioModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !source) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Studio Foto CMS"
      className="fixed inset-0 z-[180] bg-[#040A1A]/75 flex items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full h-full sm:max-w-[1320px] sm:h-[92vh] sm:rounded-xl border border-[#0B1E4D]/25 bg-[#F8F7F4] overflow-hidden shadow-2xl">
        <PhotoStudioWorkspace
          source={source}
          domain={resolveCmsMediaDomain(domain)}
          entitySlug={entitySlug}
          slot={slot}
          year={year}
          mode="modal"
          onCancel={onClose}
          onSaved={(result) => {
            onSave(result.url, result);
            onClose();
          }}
        />
      </div>
    </div>
  );
}
