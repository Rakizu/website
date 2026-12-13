// SPDX-License-Identifier: MIT

import {
  clearAssetRamCache,
  getAssetRamCache,
  getAssetRamCacheStats,
  putAssetRamCache,
  RAM_CACHE_MAX_ITEM_BYTES,
  RAM_CACHE_MAX_TOTAL_BYTES,
} from './asset-ram-lru';
import {
  validateCanonicalAssetManifest,
  type ExcatAssetDomain,
  type ExcatAssetManifest,
  type ExcatCanonicalAsset,
} from './asset-naming-contract';
import { evictOpfsCacheIfNeeded, recordOpfsCacheAccess } from './opfs-quota-lru';
import {
  getActiveVaultHandle,
  readVaultAssetFile,
  readVaultMeta,
  writeVaultAssetBlob,
  type VaultDirHandleLike,
} from './shared-asset-vault';
import type { ExcatStorageAdapter } from './storage';

export { RAM_CACHE_MAX_ITEM_BYTES, RAM_CACHE_MAX_TOTAL_BYTES };

export interface FetchAssetOptions {
  readonly storage?: ExcatStorageAdapter;
  readonly vaultHandle?: VaultDirHandleLike | null;
}

let manifestCache: ExcatAssetManifest | null = null;

export function setCanonicalAssetManifestForTests(manifest: ExcatAssetManifest | null): void {
  manifestCache = manifest;
}

export function clearAssetLoaderCachesForTests(): void {
  manifestCache = null;
  clearAssetRamCache();
}

export const getRamCacheStatsForTests = getAssetRamCacheStats;

function normalizeOpts(arg?: FetchAssetOptions | ExcatStorageAdapter): { readonly storage?: ExcatStorageAdapter; readonly vaultHandle: VaultDirHandleLike | null } {
  if (!arg) return { vaultHandle: getActiveVaultHandle() };
  if ('readBytes' in arg && typeof arg.readBytes === 'function') {
    return { storage: arg, vaultHandle: getActiveVaultHandle() };
  }
  const o = arg as FetchAssetOptions;
  return { storage: o.storage, vaultHandle: o.vaultHandle !== undefined ? o.vaultHandle : getActiveVaultHandle() };
}

function opfsKeyForAsset(asset: ExcatCanonicalAsset): string {
  return `cache/assets/${asset.etag || asset.id.replace(/[:/]/g, '_')}`;
}

export async function loadCanonicalAssetManifest(): Promise<ExcatAssetManifest> {
  if (manifestCache) return manifestCache;
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    throw new Error('Cannot fetch canonical asset manifest outside browser context');
  }
  const res = await fetch('/excat-assets-manifest.json', { cache: 'default' });
  if (!res.ok) throw new Error(`Canonical manifest HTTP ${res.status}`);
  const parsed = validateCanonicalAssetManifest(await res.json());
  if (!parsed.ok) throw new Error(`Invalid canonical manifest: ${parsed.errors[0]}`);
  manifestCache = parsed.manifest;
  return manifestCache;
}

export function filterCanonicalAssets(manifest: ExcatAssetManifest, domain?: ExcatAssetDomain, subcategory?: string): readonly ExcatCanonicalAsset[] {
  return manifest.assets.filter((a) => (!domain || a.domain === domain) && (!subcategory || subcategory === 'all' || a.subcategory === subcategory));
}

export function findCanonicalAsset(manifest: ExcatAssetManifest, idOrLegacy: string): ExcatCanonicalAsset | null {
  return manifest.assets.find((a) => a.id === idOrLegacy || a.legacyId === idOrLegacy || a.legacyAliases?.includes(idOrLegacy)) ?? null;
}

const MIME_MAP: Record<string, string> = {
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/mp4', wav: 'audio/wav',
  mp4: 'video/mp4', webm: 'video/webm', webp: 'image/webp', png: 'image/png', cube: 'text/plain', xmp: 'text/plain',
};

export function mimeForAsset(asset: ExcatCanonicalAsset): string {
  return MIME_MAP[asset.format.toLowerCase()] ?? 'application/octet-stream';
}

export function buildCloudinaryThumbUrl(asset: ExcatCanonicalAsset): string {
  if (asset.previewUrl) return asset.previewUrl;
  if (asset.resourceType === 'image') return asset.url.replace('/image/upload/', '/image/upload/w_240,c_limit,f_auto,q_auto/');
  if (asset.resourceType === 'video' && asset.domain !== 'sfx') {
    return asset.url.replace('/video/upload/', '/video/upload/so_0.2,w_240,c_limit,f_webp,q_auto/').replace(/\.[a-z0-9]+$/i, '.webp');
  }
  return asset.url;
}

export async function scanCachedAssetIds(manifest: ExcatAssetManifest, optsOrStorage?: FetchAssetOptions | ExcatStorageAdapter): Promise<Set<string>> {
  const { storage, vaultHandle } = normalizeOpts(optsOrStorage);
  const cached = new Set<string>();
  if (vaultHandle) {
    const meta = await readVaultMeta(vaultHandle);
    for (const a of manifest.assets) {
      const m = meta.files[a.publicId];
      if (m && m.etag === a.etag && m.bytes > 0) cached.add(a.id);
    }
    return cached;
  }
  if (storage) {
    const existing = new Set(await storage.listDir('cache/assets'));
    for (const a of manifest.assets) {
      if (existing.has(opfsKeyForAsset(a))) cached.add(a.id);
    }
  }
  return cached;
}

function bytesToFile(bytes: Uint8Array, asset: ExcatCanonicalAsset): File {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new File([copy], `${asset.id.split(':')[2] ?? 'asset'}.${asset.format}`, { type: mimeForAsset(asset) });
}

export async function fetchCanonicalAssetFile(asset: ExcatCanonicalAsset, optsOrStorage?: FetchAssetOptions | ExcatStorageAdapter): Promise<File> {
  const ramHit = getAssetRamCache(asset.id);
  if (ramHit) return bytesToFile(ramHit, asset);

  const { storage, vaultHandle } = normalizeOpts(optsOrStorage);
  const opfsKey = opfsKeyForAsset(asset);
  if (vaultHandle) {
    const vf = await readVaultAssetFile(vaultHandle, asset);
    if (vf) {
      if (vf.size <= RAM_CACHE_MAX_ITEM_BYTES) putAssetRamCache(asset.id, new Uint8Array(await vf.arrayBuffer()));
      return vf;
    }
  } else if (storage) {
    const of = storage.readFile ? await storage.readFile(opfsKey) : null;
    if (of && of.size > 0) {
      if (of.size <= RAM_CACHE_MAX_ITEM_BYTES) putAssetRamCache(asset.id, new Uint8Array(await of.arrayBuffer()));
      return of;
    }
    const ob = !storage.readFile && (await storage.exists(opfsKey)) ? await storage.readBytes(opfsKey) : null;
    if (ob && ob.byteLength > 0) { putAssetRamCache(asset.id, ob); return bytesToFile(ob, asset); }
  }

  let lastErr: Error | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch(asset.url, { mode: 'cors' });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${asset.id}`);
      const blob = await res.blob();
      if (blob.size === 0) throw new Error(`Empty response for ${asset.id}`);
      if (vaultHandle) {
        await writeVaultAssetBlob(vaultHandle, asset, blob).catch(() => undefined);
      } else if (storage) {
        if (storage.writeBlob) await storage.writeBlob(opfsKey, blob).catch(() => undefined);
        else await storage.writeBytes(opfsKey, new Uint8Array(await blob.arrayBuffer())).catch(() => undefined);
        await recordOpfsCacheAccess(storage, '_global_assets', opfsKey, blob.size).catch(() => undefined);
        await evictOpfsCacheIfNeeded(storage, '_global_assets').catch(() => undefined);
      }
      if (blob.size <= RAM_CACHE_MAX_ITEM_BYTES) putAssetRamCache(asset.id, new Uint8Array(await blob.arrayBuffer()));
      return new File([blob], `${asset.id.split(':')[2] ?? 'asset'}.${asset.format}`, { type: mimeForAsset(asset) });
    } catch (err) { lastErr = err instanceof Error ? err : new Error(String(err)); }
  }
  throw lastErr ?? new Error(`Failed loading canonical asset ${asset.id}`);
}

export async function fetchCanonicalAssetBytes(asset: ExcatCanonicalAsset, optsOrStorage?: FetchAssetOptions | ExcatStorageAdapter): Promise<Uint8Array> {
  const ramHit = getAssetRamCache(asset.id);
  if (ramHit) return ramHit;
  const file = await fetchCanonicalAssetFile(asset, optsOrStorage);
  return new Uint8Array(await file.arrayBuffer());
}

export async function fetchCanonicalAssetText(asset: ExcatCanonicalAsset, optsOrStorage?: FetchAssetOptions | ExcatStorageAdapter): Promise<string> {
  return (await fetchCanonicalAssetFile(asset, optsOrStorage)).text();
}
