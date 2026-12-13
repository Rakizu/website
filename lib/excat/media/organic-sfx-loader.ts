// SPDX-License-Identifier: MIT

import {
  fetchCanonicalAssetBytes,
  findCanonicalAsset,
  loadCanonicalAssetManifest,
  mimeForAsset,
} from '../host/asset-manifest-loader';
import { getActiveVaultHandle, loadSavedVaultState } from '../host/shared-asset-vault';
import { OpfsStorageAdapter, type ExcatStorageAdapter } from '../host/storage';
import { SFX_CATALOG, type SfxPresetItem } from './sfx-library';

const bytesCache = new Map<string, { readonly bytes: Uint8Array; readonly mime: string }>();

function defaultStorage(): ExcatStorageAdapter | undefined {
  if (typeof navigator !== 'undefined' && typeof navigator.storage?.getDirectory === 'function') return new OpfsStorageAdapter();
  return undefined;
}

function mimeFromUrl(url: string): string {
  if (url.endsWith('.mp3')) return 'audio/mpeg';
  if (url.endsWith('.m4a')) return 'audio/mp4';
  if (url.endsWith('.ogg')) return 'audio/ogg';
  if (url.endsWith('.wav')) return 'audio/wav';
  return 'audio/mpeg';
}

export type SfxLoadableItem = Pick<SfxPresetItem, 'id' | 'nameId' | 'nameEn' | 'durationSec' | 'file' | 'license' | 'source'> & {
  readonly category: string;
};

async function fetchSfxBytes(item: SfxLoadableItem): Promise<{ readonly bytes: Uint8Array; readonly mime: string }> {
  const hit = bytesCache.get(item.id);
  if (hit) return hit;

  const storage = defaultStorage();
  try {
    const manifest = await loadCanonicalAssetManifest();
    const asset = findCanonicalAsset(manifest, item.id);
    if (asset) {
      if (!getActiveVaultHandle()) await loadSavedVaultState().catch(() => null);
      const bytes = await fetchCanonicalAssetBytes(asset, { storage, vaultHandle: getActiveVaultHandle() });
      const entry = { bytes, mime: mimeForAsset(asset) };
      bytesCache.set(item.id, entry);
      return entry;
    }
  } catch { /* fall through to direct canonical URL */ }

  const fallback = SFX_CATALOG.find((s) => s.id === item.id);
  const url = item.file || fallback?.file;
  if (!url || !url.startsWith('https://res.cloudinary.com/') || typeof fetch !== 'function') {
    throw new Error(`Organic SFX unavailable: ${item.id}`);
  }
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) throw new Error(`Failed loading organic SFX ${item.id}: HTTP ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  const entry = { bytes, mime: mimeFromUrl(url) };
  bytesCache.set(item.id, entry);
  return entry;
}

export async function loadOrganicSfxFile(item: SfxLoadableItem, label: string): Promise<File> {
  const safeBase = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || item.id;
  const asset = await fetchSfxBytes(item);
  const ext = asset.mime === 'audio/mp4' ? 'm4a' : asset.mime === 'audio/mpeg' ? 'mp3' : asset.mime === 'audio/ogg' ? 'ogg' : 'wav';
  const copy = new Uint8Array(asset.bytes.byteLength);
  copy.set(asset.bytes);
  return new File([copy], `${safeBase}.${ext}`, { type: asset.mime });
}

export async function previewOrganicSfx(item: SfxLoadableItem): Promise<void> {
  const asset = await fetchSfxBytes(item);
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return;
  const ctx = new AudioContext();
  const copy = asset.bytes.slice().buffer;
  const decoded = await ctx.decodeAudioData(copy);
  const src = ctx.createBufferSource();
  src.buffer = decoded;
  src.connect(ctx.destination);
  src.onended = () => { void ctx.close().catch(() => undefined); };
  src.start();
}
