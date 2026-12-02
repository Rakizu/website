import 'server-only';
import crypto from 'crypto';
import {
  buildCloudinaryTarget,
  normalizeCloudinaryRootFolder,
  toOptimizedCloudinaryUrl,
  type CmsMediaDomain,
} from '@/lib/cloudinary/naming';

export interface CloudinaryEnvConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  rootFolder: string;
}

export function readCloudinaryConfig(): CloudinaryEnvConfig | null {
  const rawUrl = (process.env.CLOUDINARY_URL || '').trim();
  const rootFolder = normalizeCloudinaryRootFolder(process.env.CLOUDINARY_ROOT_FOLDER);

  if (rawUrl.startsWith('cloudinary://')) {
    try {
      const parsed = new URL(rawUrl);
      const cloudName = decodeURIComponent(parsed.hostname || '');
      const apiKey = decodeURIComponent(parsed.username || '');
      const apiSecret = decodeURIComponent(parsed.password || '');
      if (cloudName && apiKey && apiSecret) {
        return { cloudName, apiKey, apiSecret, rootFolder };
      }
    } catch {
      // Fall through to split environment keys.
    }
  }

  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || process.env.CLOUDINARY_API || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();

  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }

  return { cloudName, apiKey, apiSecret, rootFolder };
}

export function isCloudinaryConfigured(): boolean {
  return readCloudinaryConfig() !== null;
}

function signCloudinaryParams(params: Record<string, string>, apiSecret: string): string {
  // Cloudinary signed requests hash sorted key=value pairs plus the raw API secret via SHA-1.
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');

  return crypto
    .createHash('sha1')
    .update(`${toSign}${apiSecret}`)
    .digest('hex');
}

export interface UploadedCloudinaryAsset {
  publicId: string;
  folder: string;
  secureUrl: string;
  optimizedUrl: string;
  format: string;
  width: number | null;
  height: number | null;
  bytes: number;
  sha256Hash: string;
  domain: CmsMediaDomain;
  entitySlug: string;
}

export async function uploadImageBufferToCloudinary(options: {
  buffer: Buffer;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  domain?: string | null;
  entitySlug?: string | null;
  slot?: string | null;
  yearOverride?: string;
}): Promise<UploadedCloudinaryAsset> {
  const cfg = readCloudinaryConfig();
  if (!cfg) {
    throw new Error(
      'Konfigurasi Cloudinary belum lengkap (wajib isi CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY atau CLOUDINARY_API, CLOUDINARY_API_SECRET).'
    );
  }

  const sha256Hash = crypto.createHash('sha256').update(options.buffer).digest('hex');
  const target = buildCloudinaryTarget({
    domain: options.domain,
    entitySlug: options.entitySlug,
    slot: options.slot,
    sha256Hex: sha256Hash,
    yearOverride: options.yearOverride,
    rootFolder: cfg.rootFolder,
  });

  const timestamp = String(Math.floor(Date.now() / 1000));
  const tags = ['smpit-thoriqul-jannah', 'web-cms', target.domain].join(',');

  const signable: Record<string, string> = {
    folder: target.folder,
    overwrite: 'false',
    public_id: target.leafPublicId,
    tags,
    timestamp,
    unique_filename: 'false',
  };

  const signature = signCloudinaryParams(signable, cfg.apiSecret);
  const form = new FormData();
  const ext = options.mimeType === 'image/png' ? 'png' : options.mimeType === 'image/webp' ? 'webp' : 'jpg';
  const blob = new Blob([new Uint8Array(options.buffer)], { type: options.mimeType });

  form.append('file', blob, `${target.leafPublicId}.${ext}`);
  form.append('api_key', cfg.apiKey);
  form.append('timestamp', timestamp);
  form.append('signature', signature);
  form.append('folder', target.folder);
  form.append('public_id', target.leafPublicId);
  form.append('overwrite', 'false');
  form.append('unique_filename', 'false');
  form.append('tags', tags);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`;
  const res = await fetch(endpoint, { method: 'POST', body: form });
  const payload = (await res.json().catch(() => null)) as {
    public_id?: string;
    secure_url?: string;
    format?: string;
    width?: number;
    height?: number;
    bytes?: number;
    error?: { message?: string };
  } | null;

  if (!res.ok || !payload?.secure_url || !payload?.public_id) {
    throw new Error(
      payload?.error?.message || `Cloudinary mengembalikan status ${res.status} saat mengunggah gambar.`
    );
  }

  return {
    publicId: payload.public_id,
    folder: target.folder,
    secureUrl: payload.secure_url,
    optimizedUrl: toOptimizedCloudinaryUrl(payload.secure_url),
    format: payload.format || ext,
    width: typeof payload.width === 'number' ? payload.width : null,
    height: typeof payload.height === 'number' ? payload.height : null,
    bytes: typeof payload.bytes === 'number' ? payload.bytes : options.buffer.byteLength,
    sha256Hash,
    domain: target.domain,
    entitySlug: target.entitySlug,
  };
}

export async function destroyCloudinaryAsset(publicId: string): Promise<boolean> {
  const cfg = readCloudinaryConfig();
  if (!cfg || !publicId) return false;

  const timestamp = String(Math.floor(Date.now() / 1000));
  const signable = {
    invalidate: 'true',
    public_id: publicId,
    timestamp,
  };
  const signature = signCloudinaryParams(signable, cfg.apiSecret);

  const form = new FormData();
  form.append('public_id', publicId);
  form.append('invalidate', 'true');
  form.append('timestamp', timestamp);
  form.append('api_key', cfg.apiKey);
  form.append('signature', signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/destroy`;
  const res = await fetch(endpoint, { method: 'POST', body: form });
  if (!res.ok) return false;

  const payload = (await res.json().catch(() => null)) as { result?: string } | null;
  return payload?.result === 'ok' || payload?.result === 'not found';
}
