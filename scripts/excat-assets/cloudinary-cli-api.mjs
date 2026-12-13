// SPDX-License-Identifier: MIT
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const ROOT_DIR = path.resolve(process.cwd());
export const CANONICAL_PUBLIC_ID_RE =
  /^excat\/v1\/(audio\/sfx|lut\/(cube|xmp)|overlay|greenscreen|background|sticker)\/[a-z0-9-]+\/[a-z0-9-]{1,40}-[a-f0-9]{8}(\.(cube|xmp))?$/;

export function loadCloudinaryEnv() {
  const envPath = path.join(ROOT_DIR, '.env.local');
  const map = { ...process.env };
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !map[m[1]]) map[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
  const cloudName = (map.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (map.CLOUDINARY_API_KEY || map.CLOUDINARY_API || '').trim();
  const apiSecret = (map.CLOUDINARY_API_SECRET || '').trim();
  if (!cloudName || !apiKey || !apiSecret) throw new Error('Missing Cloudinary env vars in .env.local');
  return { cloudName, apiKey, apiSecret };
}

function authHeader(cfg) {
  return `Basic ${Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString('base64')}`;
}

function signParams(params, apiSecret) {
  const joined = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${joined}${apiSecret}`).digest('hex');
}

export async function provisionFolders(cfg, folders) {
  const headers = { Authorization: authHeader(cfg) };
  let created = 0;
  for (const folder of folders) {
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/folders/${folder}`,
      { method: 'POST', headers }
    );
    if (!res.ok && res.status !== 409) {
      throw new Error(`POST /folders/${folder} failed: HTTP ${res.status}`);
    }
    created += 1;
  }
  const check = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/folders/excat/v1`,
    { headers }
  );
  const sub = await check.json().catch(() => ({ folders: [] }));
  return { provisioned: created, excatV1Roots: (sub.folders || []).map((f) => f.name) };
}

export async function getUsage(cfg) {
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/usage`,
    { headers: { Authorization: authHeader(cfg) } }
  );
  if (!res.ok) throw new Error(`GET /usage HTTP ${res.status}`);
  const j = await res.json();
  return {
    usedPercent: Number(j.credits?.used_percent ?? 0),
    creditsUsage: Number(j.credits?.usage ?? 0),
    creditsLimit: Number(j.credits?.limit ?? 25),
    storageMb: Math.round(Number(j.storage?.usage ?? 0) / 1_048_576),
    resources: Number(j.resources ?? 0),
  };
}

export async function uploadAsset(cfg, opts) {
  if (!CANONICAL_PUBLIC_ID_RE.test(opts.publicId)) {
    throw new Error(`Invalid canonical publicId: ${opts.publicId}`);
  }
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signable = {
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
    if (opts.localPath) {
      const buf = fs.readFileSync(opts.localPath);
      form.append('file', new Blob([buf]), path.basename(opts.localPath));
    } else {
      form.append('file', opts.remoteUrl);
    }
    form.append('api_key', cfg.apiKey);
    form.append('signature', signature);
    for (const [k, v] of Object.entries(signable)) form.append(k, v);

    const url = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${opts.resourceType}/upload`;
    const res = await fetch(url, { method: 'POST', body: form });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.secure_url && data?.public_id) {
      return {
        publicId: data.public_id,
        secureUrl: data.secure_url,
        etag: String(data.etag || ''),
        bytes: Number(data.bytes || 0),
        format: String(data.format || opts.format || 'bin'),
        width: typeof data.width === 'number' ? data.width : undefined,
        height: typeof data.height === 'number' ? data.height : undefined,
        durationSec: typeof data.duration === 'number' ? data.duration : undefined,
      };
    }
    const errMsg = data?.error?.message || `HTTP ${res.status}`;
    if ((res.status === 429 || res.status >= 500) && attempt < 2) {
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1) * 2));
      continue;
    }
    throw new Error(`${errMsg}`);
  }
}

export async function destroyAsset(cfg, publicId, resourceType) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const form = new FormData();
  form.append('public_id', publicId);
  form.append('invalidate', 'true');
  form.append('timestamp', timestamp);
  form.append('api_key', cfg.apiKey);
  form.append('signature', signParams({ invalidate: 'true', public_id: publicId, timestamp }, cfg.apiSecret));
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${resourceType}/destroy`,
    { method: 'POST', body: form }
  );
  return res.ok;
}
