import 'server-only';
import crypto from 'crypto';
import { destroyCloudinaryAsset, readCloudinaryConfig } from './server';

export class CloudinaryBgRemovalError extends Error {
  status: number;
  quotaOrBilling: boolean;

  constructor(message: string, status = 502, quotaOrBilling = false) {
    super(message);
    this.name = 'CloudinaryBgRemovalError';
    this.status = status;
    this.quotaOrBilling = quotaOrBilling;
  }
}

function signParams(params: Record<string, string>, apiSecret: string): string {
  const payload = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${payload}${apiSecret}`).digest('hex');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function removeBackgroundViaCloudinary(options: {
  buffer: Buffer;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
}): Promise<Buffer> {
  const cfg = readCloudinaryConfig();
  if (!cfg) {
    throw new CloudinaryBgRemovalError('Konfigurasi Cloudinary belum aktif di server.', 503);
  }

  const timestamp = String(Math.floor(Date.now() / 1000));
  const leafId = `studio-bg-${crypto.randomBytes(6).toString('hex')}`;
  const folder = `${cfg.rootFolder}/tmp-bg-studio`;
  const signable: Record<string, string> = {
    folder,
    overwrite: 'true',
    public_id: leafId,
    tags: 'studio-tmp-bg',
    timestamp,
  };

  const ext = options.mimeType === 'image/png' ? 'png' : options.mimeType === 'image/webp' ? 'webp' : 'jpg';
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(options.buffer)], { type: options.mimeType }), `${leafId}.${ext}`);
  form.append('api_key', cfg.apiKey);
  form.append('timestamp', timestamp);
  form.append('signature', signParams(signable, cfg.apiSecret));
  form.append('folder', folder);
  form.append('public_id', leafId);
  form.append('overwrite', 'true');
  form.append('tags', 'studio-tmp-bg');

  const upRes = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`,
    { method: 'POST', body: form }
  );
  const upJson = (await upRes.json().catch(() => null)) as {
    public_id?: string;
    version?: number;
    error?: { message?: string };
  } | null;

  if (!upRes.ok || !upJson?.public_id || !upJson?.version) {
    const quota = upRes.status === 402 || upRes.status === 420;
    throw new CloudinaryBgRemovalError(
      upJson?.error?.message || `Gagal mengunggah sementara ke Cloudinary (${upRes.status}).`,
      quota ? 429 : 502,
      quota
    );
  }

  const fullPublicId = upJson.public_id;
  const derivedUrl = `https://res.cloudinary.com/${encodeURIComponent(
    cfg.cloudName
  )}/image/upload/e_background_removal,f_png/v${upJson.version}/${fullPublicId}.png`;

  try {
    const maxAttempts = 18;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const res = await fetch(derivedUrl, { cache: 'no-store' });
      if (res.status === 200) {
        return Buffer.from(await res.arrayBuffer());
      }
      if (res.status === 423) {
        const delayMs = attempt <= 4 ? 900 : attempt <= 10 ? 1200 : 1500;
        await sleep(delayMs);
        continue;
      }
      const cldErr = res.headers.get('x-cld-error') || '';
      const isQuota = res.status === 402 || res.status === 420 || /limit|quota|credit/i.test(cldErr);
      throw new CloudinaryBgRemovalError(
        cldErr || `Cloudinary AI mengembalikan status ${res.status}.`,
        isQuota ? 429 : 502,
        isQuota
      );
    }
    throw new CloudinaryBgRemovalError(
      'Proses Cloudinary AI melebihi batas waktu. Beralih ke AI Lokal.',
      504
    );
  } finally {
    await destroyCloudinaryAsset(fullPublicId).catch(() => false);
  }
}
