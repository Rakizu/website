// SPDX-License-Identifier: MIT
import 'server-only';
import crypto from 'crypto';
import { CANONICAL_PUBLIC_ID_RE, type ExcatResourceType } from '@/lib/excat/host/asset-naming-contract';
import { readCloudinaryConfig } from './server';

export interface CloudinaryUsageSnapshot {
  readonly usedPercent: number;
  readonly creditsUsage: number;
  readonly creditsLimit: number;
  readonly storageMb: number;
  readonly resources: number;
}

export interface ExcatCloudinaryUploadResult {
  readonly publicId: string;
  readonly secureUrl: string;
  readonly etag: string;
  readonly bytes: number;
  readonly format: string;
  readonly width?: number;
  readonly height?: number;
  readonly durationSec?: number;
}

function signParams(params: Record<string, string>, apiSecret: string): string {
  const joined = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${joined}${apiSecret}`).digest('hex');
}

function basicAuthHeader(apiKey: string, apiSecret: string): string {
  return `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}`;
}

export async function ensureExcatCloudinaryFolders(folders: readonly string[]): Promise<void> {
  const cfg = readCloudinaryConfig();
  if (!cfg) throw new Error('Cloudinary credentials missing');
  const auth = basicAuthHeader(cfg.apiKey, cfg.apiSecret);
  for (const folder of folders) {
    const clean = folder.replace(/^\/+|\/+$/g, '');
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/folders/${clean}`,
      { method: 'POST', headers: { Authorization: auth } }
    );
    if (!res.ok && res.status !== 409) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Failed creating Cloudinary folder ${clean}: HTTP ${res.status} ${txt}`);
    }
  }
}

export async function readCloudinaryUsagePercent(): Promise<CloudinaryUsageSnapshot> {
  const cfg = readCloudinaryConfig();
  if (!cfg) throw new Error('Cloudinary credentials missing');
  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/usage`, {
    headers: { Authorization: basicAuthHeader(cfg.apiKey, cfg.apiSecret) },
  });
  if (!res.ok) throw new Error(`Cloudinary /usage HTTP ${res.status}`);
  const j = (await res.json()) as {
    credits?: { usage?: number; limit?: number; used_percent?: number };
    storage?: { usage?: number };
    resources?: number;
  };
  return {
    usedPercent: Number(j.credits?.used_percent ?? 0),
    creditsUsage: Number(j.credits?.usage ?? 0),
    creditsLimit: Number(j.credits?.limit ?? 25),
    storageMb: Math.round(Number(j.storage?.usage ?? 0) / 1_048_576),
    resources: Number(j.resources ?? 0),
  };
}

async function postCloudinaryUpload(opts: {
  readonly file: string | Blob;
  readonly filename?: string;
  readonly publicId: string;
  readonly resourceType: ExcatResourceType;
  readonly format?: string;
  readonly transformation?: string;
  readonly tags?: string;
}): Promise<ExcatCloudinaryUploadResult> {
  const cfg = readCloudinaryConfig();
  if (!cfg) throw new Error('Cloudinary credentials missing');
  if (!CANONICAL_PUBLIC_ID_RE.test(opts.publicId)) {
    throw new Error(`Non-canonical publicId rejected: ${opts.publicId}`);
  }
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signable: Record<string, string> = {
    invalidate: 'true',
    overwrite: 'true',
    public_id: opts.publicId,
    tags: opts.tags ?? 'excat,v1',
    timestamp,
    unique_filename: 'false',
    ...(opts.format ? { format: opts.format } : {}),
    ...(opts.transformation ? { transformation: opts.transformation } : {}),
  };
  const signature = signParams(signable, cfg.apiSecret);
  const form = new FormData();
  if (typeof opts.file === 'string') {
    form.append('file', opts.file);
  } else {
    form.append('file', opts.file, opts.filename ?? 'asset.bin');
  }
  form.append('api_key', cfg.apiKey);
  form.append('signature', signature);
  for (const [k, v] of Object.entries(signable)) form.append(k, v);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${opts.resourceType}/upload`;
  const res = await fetch(endpoint, { method: 'POST', body: form });
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok || !data || typeof data.secure_url !== 'string' || typeof data.public_id !== 'string') {
    const errMsg = (data?.error as { message?: string } | undefined)?.message || `HTTP ${res.status}`;
    throw new Error(`Cloudinary upload failed (${opts.publicId}): ${errMsg}`);
  }
  return {
    publicId: data.public_id,
    secureUrl: data.secure_url,
    etag: String(data.etag || ''),
    bytes: Number(data.bytes || 0),
    format: String(data.format || opts.format || 'bin'),
    ...(typeof data.width === 'number' ? { width: data.width } : {}),
    ...(typeof data.height === 'number' ? { height: data.height } : {}),
    ...(typeof data.duration === 'number' ? { durationSec: data.duration } : {}),
  };
}

export function uploadExcatRemoteToCloudinary(opts: {
  readonly remoteUrl: string;
  readonly publicId: string;
  readonly resourceType: ExcatResourceType;
  readonly format?: string;
  readonly transformation?: string;
  readonly tags?: string;
}): Promise<ExcatCloudinaryUploadResult> {
  return postCloudinaryUpload({ ...opts, file: opts.remoteUrl });
}

export function uploadExcatBufferToCloudinary(opts: {
  readonly buffer: Buffer;
  readonly mimeType: string;
  readonly filename: string;
  readonly publicId: string;
  readonly resourceType: ExcatResourceType;
  readonly format?: string;
  readonly tags?: string;
}): Promise<ExcatCloudinaryUploadResult> {
  return postCloudinaryUpload({ ...opts, file: new Blob([new Uint8Array(opts.buffer)], { type: opts.mimeType }) });
}

export async function destroyExcatCloudinaryAsset(publicId: string, resourceType: ExcatResourceType): Promise<boolean> {
  const cfg = readCloudinaryConfig();
  if (!cfg || !publicId) return false;
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signable = { invalidate: 'true', public_id: publicId, timestamp };
  const form = new FormData();
  form.append('public_id', publicId);
  form.append('invalidate', 'true');
  form.append('timestamp', timestamp);
  form.append('api_key', cfg.apiKey);
  form.append('signature', signParams(signable, cfg.apiSecret));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${resourceType}/destroy`, {
    method: 'POST',
    body: form,
  });
  const j = (await res.json().catch(() => null)) as { result?: string } | null;
  return res.ok && (j?.result === 'ok' || j?.result === 'not found');
}
