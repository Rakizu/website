// SPDX-License-Identifier: MIT

export interface StorageBenchResult {
  readonly slowStorage: boolean;
  readonly seqMBps: number;
  readonly p50ReadMs: number;
  readonly measured: boolean;
}

const SEQ_BYTES = 16 * 1024 * 1024;
const RAND_CHUNK = 64 * 1024;
const RAND_SAMPLES = 32;
const BENCH_FILE = '.excat-storage-bench.tmp';

interface OpfsDirLike {
  getFileHandle(name: string, opts?: { create?: boolean }): Promise<{
    createWritable?(): Promise<{ write(d: BufferSource): Promise<void>; close(): Promise<void> }>;
    getFile(): Promise<Blob>;
  }>;
  removeEntry(name: string): Promise<void>;
}

export async function measureStorageSpeed(): Promise<StorageBenchResult> {
  const fallback: StorageBenchResult = { slowStorage: false, seqMBps: 0, p50ReadMs: 0, measured: false };
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return fallback;
    const root = (await navigator.storage.getDirectory()) as unknown as OpfsDirLike;
    const fh = await root.getFileHandle(BENCH_FILE, { create: true });
    if (typeof fh.createWritable !== 'function') {
      await root.removeEntry(BENCH_FILE).catch(() => undefined);
      return fallback;
    }

    const payload = new Uint8Array(SEQ_BYTES);
    payload[0] = 0x5a;
    payload[SEQ_BYTES - 1] = 0xa5;
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const tWrite0 = now();
    const w = await fh.createWritable();
    await w.write(payload);
    await w.close();
    const writeSec = Math.max(0.001, (now() - tWrite0) / 1000);
    const seqMBps = (SEQ_BYTES / (1024 * 1024)) / writeSec;

    const file = await fh.getFile();
    const readMs: number[] = [];
    for (let i = 0; i < RAND_SAMPLES; i += 1) {
      const off = ((i * 2654435761) >>> 0) % Math.max(1, SEQ_BYTES - RAND_CHUNK);
      const t0 = now();
      await file.slice(off, off + RAND_CHUNK).arrayBuffer();
      readMs.push(now() - t0);
    }
    readMs.sort((a, b) => a - b);
    const p50ReadMs = readMs[Math.floor(readMs.length / 2)] ?? 0;
    await root.removeEntry(BENCH_FILE).catch(() => undefined);

    return {
      slowStorage: seqMBps < 150 || p50ReadMs > 4,
      seqMBps: Math.round(seqMBps * 10) / 10,
      p50ReadMs: Math.round(p50ReadMs * 100) / 100,
      measured: true,
    };
  } catch {
    return fallback;
  }
}
