// SPDX-License-Identifier: MIT

export interface ExcatStorageAdapter {
  readBytes(path: string): Promise<Uint8Array | null>;
  writeBytes(path: string, data: Uint8Array): Promise<void>;
  deletePath(path: string): Promise<void>;
  listDir(prefix: string): Promise<string[]>;
  exists(path: string): Promise<boolean>;
  readFile?(path: string): Promise<File | null>;
  writeBlob?(path: string, blob: Blob): Promise<void>;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function encodeUtf8(value: string): Uint8Array {
  return textEncoder.encode(value);
}

export function decodeUtf8(bytes: Uint8Array): string {
  return textDecoder.decode(bytes);
}

export function hashStringHex(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function normalizePath(path: string): string {
  return path.replace(/^\/+|\/+$/g, '').replace(/\/{2,}/g, '/');
}

export class MemoryStorageAdapter implements ExcatStorageAdapter {
  private readonly files = new Map<string, Uint8Array>();

  async readBytes(path: string): Promise<Uint8Array | null> {
    const found = this.files.get(normalizePath(path));
    return found ? new Uint8Array(found) : null;
  }

  async writeBytes(path: string, data: Uint8Array): Promise<void> {
    this.files.set(normalizePath(path), new Uint8Array(data));
  }

  async deletePath(path: string): Promise<void> {
    const key = normalizePath(path);
    this.files.delete(key);
    const prefix = `${key}/`;
    for (const k of [...this.files.keys()]) {
      if (k.startsWith(prefix)) this.files.delete(k);
    }
  }

  async listDir(prefix: string): Promise<string[]> {
    const clean = normalizePath(prefix);
    const matchPrefix = clean ? `${clean}/` : '';
    const out: string[] = [];
    for (const k of this.files.keys()) {
      if (k.startsWith(matchPrefix)) out.push(k);
    }
    return out.sort();
  }

  async exists(path: string): Promise<boolean> {
    return this.files.has(normalizePath(path));
  }
}

export class OpfsStorageAdapter implements ExcatStorageAdapter {
  private async resolveParent(path: string, createDirs: boolean): Promise<{ dir: FileSystemDirectoryHandle; name: string } | null> {
    const parts = normalizePath(path).split('/').filter(Boolean);
    if (parts.length === 0) return null;
    let dir = await navigator.storage.getDirectory();
    for (let i = 0; i < parts.length - 1; i += 1) {
      try {
        dir = await dir.getDirectoryHandle(parts[i], { create: createDirs });
      } catch {
        return null;
      }
    }
    return { dir, name: parts[parts.length - 1] };
  }

  async readFile(path: string): Promise<File | null> {
    const target = await this.resolveParent(path, false);
    if (!target) return null;
    try { return await (await target.dir.getFileHandle(target.name)).getFile(); } catch { return null; }
  }

  async readBytes(path: string): Promise<Uint8Array | null> {
    const file = await this.readFile(path);
    return file ? new Uint8Array(await file.arrayBuffer()) : null;
  }

  async writeBlob(path: string, blob: Blob): Promise<void> {
    const target = await this.resolveParent(path, true);
    if (!target) throw new Error(`Invalid storage path: ${path}`);
    const writable = await (await target.dir.getFileHandle(target.name, { create: true })).createWritable();
    await writable.write(blob);
    await writable.close();
  }

  async writeBytes(path: string, data: Uint8Array): Promise<void> {
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);
    await this.writeBlob(path, new Blob([copy]));
  }

  async deletePath(path: string): Promise<void> {
    const parts = normalizePath(path).split('/').filter(Boolean);
    if (parts.length === 0) return;
    let dir = await navigator.storage.getDirectory();
    for (let i = 0; i < parts.length - 1; i += 1) {
      try {
        dir = await dir.getDirectoryHandle(parts[i]);
      } catch {
        return;
      }
    }
    await dir.removeEntry(parts[parts.length - 1], { recursive: true }).catch(() => undefined);
  }

  async listDir(prefix: string): Promise<string[]> {
    const clean = normalizePath(prefix);
    const parts = clean ? clean.split('/') : [];
    let root = await navigator.storage.getDirectory();
    for (const p of parts) {
      try {
        root = await root.getDirectoryHandle(p);
      } catch {
        return [];
      }
    }
    const out: string[] = [];
    const walk = async (dir: FileSystemDirectoryHandle, cur: string): Promise<void> => {
      const iter = dir as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> };
      for await (const [name, entry] of iter.entries()) {
        const nextPath = cur ? `${cur}/${name}` : name;
        if (entry.kind === 'file') out.push(nextPath);
        else await walk(entry as FileSystemDirectoryHandle, nextPath);
      }
    };
    await walk(root, clean);
    return out.sort();
  }

  async exists(path: string): Promise<boolean> {
    return (await this.readFile(path)) !== null;
  }
}

export async function writeAtomic(storage: ExcatStorageAdapter, path: string, data: Uint8Array): Promise<void> {
  const clean = normalizePath(path);
  const tmpPath = `${clean}.tmp`;
  const prevPath = `${clean}.prev`;
  await storage.writeBytes(tmpPath, data);
  const verified = await storage.readBytes(tmpPath);
  if (!verified || verified.byteLength !== data.byteLength) {
    await storage.deletePath(tmpPath);
    throw new Error(`Atomic write verification failed for ${clean}`);
  }
  const existing = await storage.readBytes(clean);
  if (existing) await storage.writeBytes(prevPath, existing);
  await storage.writeBytes(clean, data);
  await storage.deletePath(tmpPath);
}
