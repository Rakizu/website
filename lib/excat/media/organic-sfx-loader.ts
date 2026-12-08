// SPDX-License-Identifier: MIT

import { playPcmPreview } from './realtime-audio';
import { SFX_CATALOG, synthesizeSfxById, type SfxPresetItem } from './sfx-library';

export interface OrganicAudioManifestEntry {
  readonly id: string;
  readonly category: string;
  readonly nameId: string;
  readonly nameEn: string;
  readonly file: string;
  readonly durationSec: number;
  readonly bytes: number;
  readonly license: string;
  readonly author: string;
  readonly source: string;
  readonly sha256: string;
}

interface OrganicAudioManifest {
  readonly version: number;
  readonly license: string;
  readonly sounds: readonly OrganicAudioManifestEntry[];
}

let manifestCache: Map<string, OrganicAudioManifestEntry> | null = null;
const blobCache = new Map<string, { readonly bytes: Uint8Array; readonly mime: string }>();

function mimeFromUrl(url: string): string {
  if (url.endsWith('.wav')) return 'audio/wav';
  if (url.endsWith('.mp3')) return 'audio/mpeg';
  if (url.endsWith('.m4a')) return 'audio/mp4';
  if (url.endsWith('.ogg')) return 'audio/ogg';
  return 'audio/wav';
}

export async function loadOrganicAudioManifest(): Promise<Map<string, OrganicAudioManifestEntry>> {
  if (manifestCache) return manifestCache;
  const map = new Map<string, OrganicAudioManifestEntry>();
  if (typeof fetch !== 'function' || typeof window === 'undefined') {
    manifestCache = map;
    return map;
  }
  try {
    const res = await fetch('/excat-audio/manifest.json');
    if (res.ok) {
      const parsed = (await res.json()) as OrganicAudioManifest;
      for (const s of parsed.sounds ?? []) map.set(s.id, s);
    }
  } catch { /* fallback to catalog metadata */ }
  manifestCache = map;
  return map;
}

export type SfxLoadableItem = Pick<SfxPresetItem, 'id' | 'nameId' | 'nameEn' | 'durationSec' | 'file' | 'license' | 'source'> & {
  readonly category: string;
};

async function fetchSfxBytes(id: string, fallbackFile?: string): Promise<{ readonly bytes: Uint8Array; readonly mime: string } | null> {
  const hit = blobCache.get(id);
  if (hit) return hit;

  const manifest = await loadOrganicAudioManifest();
  const item = SFX_CATALOG.find((s) => s.id === id);
  const url = manifest.get(id)?.file ?? fallbackFile ?? item?.file;
  if (!url || typeof fetch !== 'function' || typeof window === 'undefined') return null;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    const entry = { bytes: buf, mime: mimeFromUrl(url) };
    blobCache.set(id, entry);
    return entry;
  } catch {
    return null;
  }
}

export async function loadOrganicSfxFile(item: SfxLoadableItem, label: string): Promise<File> {
  const safeBase = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || item.id;
  const asset = await fetchSfxBytes(item.id, item.file);
  if (asset) {
    const ext = asset.mime === 'audio/mp4' ? 'm4a' : asset.mime === 'audio/mpeg' ? 'mp3' : 'wav';
    const copy = new Uint8Array(asset.bytes.byteLength);
    copy.set(asset.bytes);
    return new File([copy], `${safeBase}.${ext}`, { type: asset.mime });
  }
  const pcm = synthesizeSfxById(item.id, 48_000);
  const { encodeStereoWav16 } = await import('../export/export-apart');
  const wav = encodeStereoWav16(pcm, pcm, 48_000);
  const copy = new Uint8Array(wav.byteLength);
  copy.set(wav);
  return new File([copy], `${safeBase}.wav`, { type: 'audio/wav' });
}

export async function previewOrganicSfx(item: SfxLoadableItem): Promise<void> {
  const asset = await fetchSfxBytes(item.id, item.file);
  if (asset && typeof window !== 'undefined' && typeof AudioContext !== 'undefined') {
    try {
      const ctx = new AudioContext();
      const copy = asset.bytes.slice().buffer;
      const decoded = await ctx.decodeAudioData(copy);
      const src = ctx.createBufferSource();
      src.buffer = decoded;
      src.connect(ctx.destination);
      src.onended = () => { void ctx.close().catch(() => undefined); };
      src.start();
      return;
    } catch { /* fall through to PCM preview */ }
  }
  playPcmPreview(synthesizeSfxById(item.id, 48_000));
}
