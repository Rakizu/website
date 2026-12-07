import type { CmsMediaDomain } from '@/lib/cloudinary/naming';
import { getDomainStudioProfile } from '@/lib/studio/core/domain-profiles';
import type {
  StudioAssets,
  StudioEditState,
  UploadedStudioResult,
} from '@/lib/studio/core/types';
import { composeStudioCanvas } from '@/lib/studio/passes/compose-render';
import { exportCanvasStandardized } from './webp-exporter';

export async function renderAndExportStudioAssets(
  assets: StudioAssets,
  state: StudioEditState,
  target: { domain: CmsMediaDomain; entitySlug: string; slot?: string; year?: string }
) {
  const profile = getDomainStudioProfile(target.domain, target.slot);
  const outCanvas = document.createElement('canvas');
  composeStudioCanvas(outCanvas, assets, state, profile.maxEdgePx);
  const hasTransparency =
    state.background.mode === 'transparent' && Boolean(assets.cutoutCanvas);

  return exportCanvasStandardized(outCanvas, {
    format: state.output.format,
    qualityPreset: state.output.qualityPreset,
    hasTransparency,
    baseQuality: profile.defaultWebpQuality,
    domain: target.domain,
    entitySlug: target.entitySlug,
    slot: target.slot,
    year: target.year,
  });
}

export async function uploadStudioBlobToCms(
  exported: { blob: Blob; fileName: string; mimeType: string; width: number; height: number; bytes: number },
  target: { domain: CmsMediaDomain; entitySlug: string; slot?: string; year?: string }
): Promise<UploadedStudioResult> {
  const body = new FormData();
  const file = new File([exported.blob], exported.fileName, { type: exported.mimeType });
  body.append('file', file);
  body.append('domain', target.domain);
  body.append('entitySlug', target.entitySlug || 'aset-studio');
  if (target.slot) body.append('slot', target.slot);
  if (target.year && /^\d{4}$/.test(target.year.trim())) {
    body.append('year', target.year.trim());
  }

  const res = await fetch('/api/upload', { method: 'POST', body });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success || !json?.url) {
    throw new Error(json?.message || 'Gagal mengunggah gambar hasil Studio ke Cloudinary.');
  }

  return {
    url: json.url,
    secureUrl: json.secureUrl || json.url,
    publicId: json.publicId || '',
    folder: json.folder || '',
    domain: json.domain || target.domain,
    entitySlug: target.entitySlug,
    width: json.width ?? exported.width,
    height: json.height ?? exported.height,
    bytes: exported.bytes,
  };
}

export async function quickUploadRawFileToCms(
  file: File,
  target: { domain: CmsMediaDomain; entitySlug: string; slot?: string; year?: string }
): Promise<UploadedStudioResult> {
  const { convertRawFileToWebP } = await import('./webp-exporter');
  const webpFile = await convertRawFileToWebP(
    file,
    target.domain,
    target.entitySlug,
    target.slot,
    target.year
  );
  return uploadStudioBlobToCms(
    {
      blob: webpFile,
      fileName: webpFile.name,
      mimeType: webpFile.type,
      width: 0,
      height: 0,
      bytes: webpFile.size,
    },
    target
  );
}
