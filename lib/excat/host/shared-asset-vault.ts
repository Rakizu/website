// SPDX-License-Identifier: MIT

import type { ExcatCanonicalAsset } from './asset-naming-contract';

export type VaultConnectionStatus = 'unsupported' | 'unmounted' | 'needs-reconnect' | 'mounted';
export type PersistentStorageStatus = 'persistent' | 'best-effort' | 'unsupported';

export interface VaultFileWritableLike {
  write(data: Blob | Uint8Array | string): Promise<void>;
  close(): Promise<void>;
}

export interface VaultFileHandleLike {
  getFile(): Promise<File>;
  createWritable(): Promise<VaultFileWritableLike>;
}

export interface VaultDirHandleLike {
  readonly name: string;
  getDirectoryHandle(name: string, options?: { readonly create?: boolean }): Promise<VaultDirHandleLike>;
  getFileHandle(name: string, options?: { readonly create?: boolean }): Promise<VaultFileHandleLike>;
  queryPermission?(desc?: { readonly mode?: 'read' | 'readwrite' }): Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?(desc?: { readonly mode?: 'read' | 'readwrite' }): Promise<'granted' | 'denied' | 'prompt'>;
}

export interface VaultMetaIndex {
  readonly version: 1;
  readonly files: Record<string, { readonly etag: string; readonly bytes: number }>;
}

const IDB_NAME = 'excat_vault_db';
const IDB_STORE = 'handles';
const IDB_KEY = 'active_vault';
const META_FILE = '.excat-vault-meta.json';

let activeVaultHandle: VaultDirHandleLike | null = null;
const metaCache = new WeakMap<VaultDirHandleLike, VaultMetaIndex>();

export function getActiveVaultHandle(): VaultDirHandleLike | null {
  return activeVaultHandle;
}

export function setActiveVaultHandle(handle: VaultDirHandleLike | null): void {
  activeVaultHandle = handle;
}

export function supportsLocalVault(): boolean {
  return typeof window !== 'undefined' && typeof (window as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

export async function checkPersistentStorageStatus(): Promise<PersistentStorageStatus> {
  if (typeof navigator === 'undefined' || !navigator.storage) return 'unsupported';
  try {
    if (typeof navigator.storage.persisted === 'function' && (await navigator.storage.persisted())) return 'persistent';
    if (typeof navigator.storage.persist === 'function') {
      return (await navigator.storage.persist()) ? 'persistent' : 'best-effort';
    }
    return 'best-effort';
  } catch {
    return 'best-effort';
  }
}

function idbOp<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE); };
    req.onerror = () => resolve(null);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(IDB_STORE, mode);
      const op = run(tx.objectStore(IDB_STORE));
      tx.oncomplete = () => { db.close(); resolve(op ? (op.result ?? null) : null); };
      tx.onerror = () => { db.close(); resolve(null); };
    };
  });
}

export async function loadSavedVaultState(): Promise<{ readonly status: VaultConnectionStatus; readonly handle: VaultDirHandleLike | null; readonly folderName: string | null }> {
  if (!supportsLocalVault()) return { status: 'unsupported', handle: null, folderName: null };
  const saved = await idbOp<VaultDirHandleLike>('readonly', (s) => s.get(IDB_KEY));
  if (!saved) return { status: 'unmounted', handle: null, folderName: null };
  const perm = saved.queryPermission ? await saved.queryPermission({ mode: 'readwrite' }).catch(() => 'prompt') : 'granted';
  if (perm === 'granted') {
    setActiveVaultHandle(saved);
    return { status: 'mounted', handle: saved, folderName: saved.name };
  }
  return { status: 'needs-reconnect', handle: saved, folderName: saved.name };
}

export async function pickVaultFolder(): Promise<{ readonly status: VaultConnectionStatus; readonly handle: VaultDirHandleLike | null; readonly folderName: string | null }> {
  if (!supportsLocalVault()) return { status: 'unsupported', handle: null, folderName: null };
  const picker = (window as unknown as { showDirectoryPicker: (o: unknown) => Promise<VaultDirHandleLike> }).showDirectoryPicker;
  const handle = await picker({ mode: 'readwrite' });
  await idbOp('readwrite', (s) => s.put(handle, IDB_KEY));
  setActiveVaultHandle(handle);
  return { status: 'mounted', handle, folderName: handle.name };
}

export async function reconnectVaultHandle(handle: VaultDirHandleLike): Promise<VaultConnectionStatus> {
  const perm = handle.requestPermission ? await handle.requestPermission({ mode: 'readwrite' }) : 'granted';
  if (perm === 'granted') { setActiveVaultHandle(handle); return 'mounted'; }
  return 'needs-reconnect';
}

export async function disconnectVault(): Promise<void> {
  if (activeVaultHandle) metaCache.delete(activeVaultHandle);
  setActiveVaultHandle(null);
  await idbOp('readwrite', (s) => s.delete(IDB_KEY));
}

async function resolveVaultParent(root: VaultDirHandleLike, relPath: string, create: boolean): Promise<{ dir: VaultDirHandleLike; name: string } | null> {
  const parts = relPath.split('/').filter(Boolean);
  if (parts.length === 0) return null;
  let dir = root;
  for (let i = 0; i < parts.length - 1; i += 1) {
    try { dir = await dir.getDirectoryHandle(parts[i], { create }); } catch { return null; }
  }
  return { dir, name: parts[parts.length - 1] };
}

export function vaultRelPathForAsset(asset: ExcatCanonicalAsset): string {
  const hasExt = /\.[a-z0-9]{1,8}$/i.test(asset.publicId);
  return hasExt ? asset.publicId : `${asset.publicId}.${asset.format}`;
}

export async function readVaultMeta(root: VaultDirHandleLike): Promise<VaultMetaIndex> {
  const cached = metaCache.get(root);
  if (cached) return cached;
  try {
    const f = await (await root.getFileHandle(META_FILE)).getFile();
    const parsed = JSON.parse(await f.text()) as Partial<VaultMetaIndex>;
    if (parsed.version === 1 && parsed.files && typeof parsed.files === 'object') {
      const idx: VaultMetaIndex = { version: 1, files: parsed.files };
      metaCache.set(root, idx);
      return idx;
    }
  } catch { /* missing or unreadable meta */ }
  const fresh: VaultMetaIndex = { version: 1, files: {} };
  metaCache.set(root, fresh);
  return fresh;
}

export async function writeVaultMeta(root: VaultDirHandleLike, meta: VaultMetaIndex): Promise<void> {
  metaCache.set(root, meta);
  const w = await (await root.getFileHandle(META_FILE, { create: true })).createWritable();
  await w.write(JSON.stringify(meta));
  await w.close();
}

export async function readVaultAssetFile(root: VaultDirHandleLike, asset: ExcatCanonicalAsset): Promise<File | null> {
  const meta = await readVaultMeta(root);
  const entry = meta.files[asset.publicId];
  if (!entry || entry.etag !== asset.etag || entry.bytes <= 0) return null;
  const parent = await resolveVaultParent(root, vaultRelPathForAsset(asset), false);
  if (!parent) return null;
  try {
    const file = await (await parent.dir.getFileHandle(parent.name)).getFile();
    if (file.size <= 0 || file.size !== entry.bytes) return null;
    if (asset.domain === 'lut' && asset.bytes > 0 && file.size !== asset.bytes) return null;
    return file;
  } catch {
    return null;
  }
}

export async function writeVaultAssetBlob(root: VaultDirHandleLike, asset: ExcatCanonicalAsset, blob: Blob): Promise<void> {
  if (blob.size <= 0) throw new Error(`Refusing empty write for ${asset.id}`);
  const parent = await resolveVaultParent(root, vaultRelPathForAsset(asset), true);
  if (!parent) throw new Error(`Invalid vault path: ${asset.publicId}`);
  const w = await (await parent.dir.getFileHandle(parent.name, { create: true })).createWritable();
  await w.write(blob);
  await w.close();
  const prev = await readVaultMeta(root);
  await writeVaultMeta(root, { version: 1, files: { ...prev.files, [asset.publicId]: { etag: asset.etag, bytes: blob.size } } });
}
