'use client';

import React from 'react';
import type { CmsMediaDomain } from '@/lib/cloudinary/naming';
import { PhotoStudioModal } from './photo-studio/PhotoStudioModal';

interface ImageEditorModalProps {
  isOpen: boolean;
  imageUrl: string;
  onClose: () => void;
  onSave: (newImageUrl: string) => void;
  uploadDomain?: CmsMediaDomain;
  uploadSlug?: string;
  uploadSlot?: string;
}

export function ImageEditorModal({
  isOpen,
  imageUrl,
  onClose,
  onSave,
  uploadDomain = 'artikel-cover',
  uploadSlug = 'artikel-cover',
  uploadSlot,
}: ImageEditorModalProps) {
  return (
    <PhotoStudioModal
      isOpen={isOpen}
      source={imageUrl}
      domain={uploadDomain}
      entitySlug={uploadSlug}
      slot={uploadSlot}
      onClose={onClose}
      onSave={(url) => onSave(url)}
    />
  );
}
