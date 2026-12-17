// SPDX-License-Identifier: MIT

import type { CoreExecutionProfile } from '../host/core-topology';
import { excatHardwareChannel } from '../host/hardware-channel';
import type { ExcatWorkerRequest, ExcatWorkerResponse } from './excat-worker-protocol';

export interface PoolWorkerLike {
  onmessage: ((ev: MessageEvent<ExcatWorkerResponse>) => void) | null;
  onerror: ((err: { message?: string }) => void) | null;
  postMessage(msg: ExcatWorkerRequest): void;
  terminate(): void;
}

interface WorkerSlot {
  readonly id: number;
  readonly worker: PoolWorkerLike;
  busy: boolean;
  activeTask: QueuedTask | null;
  preempted: boolean;
}

interface QueuedTask {
  readonly req: ExcatWorkerRequest;
  readonly signal?: AbortSignal;
  readonly onProgress?: (res: Extract<ExcatWorkerResponse, { type: 'progress' }>) => void;
  readonly resolve: (res: ExcatWorkerResponse) => void;
  readonly reject: (err: Error) => void;
}

export class ExcatWorkerPool {
  private readonly slots: WorkerSlot[] = [];
  private readonly queue: QueuedTask[] = [];
  private nextSlotId = 1;
  private warmCap = 1;
  private playbackCap = 0;
  private playing = false;
  private readonly createWorker: () => PoolWorkerLike;

  constructor(createWorker?: () => PoolWorkerLike) {
    this.createWorker = createWorker ?? (() => new Worker(new URL('./excat-media.worker.ts', import.meta.url), { type: 'module' }) as unknown as PoolWorkerLike);
  }

  private report(): void {
    const busyWorkers = this.slots.filter((s) => s.busy).length;
    excatHardwareChannel.recordCoreStats({ warmWorkers: this.slots.length, busyWorkers });
  }

  syncProfile(profile: Pick<CoreExecutionProfile, 'warmWorkerCount' | 'playbackWorkerCap'>): void {
    this.warmCap = Math.max(1, profile.warmWorkerCount);
    this.playbackCap = Math.max(0, profile.playbackWorkerCap);
    for (let i = this.slots.length - 1; i >= 0 && this.slots.length > this.warmCap; i -= 1) {
      if (!this.slots[i].busy) {
        this.slots[i].worker.terminate();
        this.slots.splice(i, 1);
      }
    }
    this.flush();
    this.report();
  }

  prewarm(count = 1): void {
    if (typeof Worker === 'undefined') return;
    const target = Math.min(this.warmCap, Math.max(0, count));
    while (this.slots.length < target) this.acquireSlot();
    this.report();
  }

  setPlaybackActive(playing: boolean): void {
    if (this.playing === playing) return;
    this.playing = playing;
    if (playing && this.playbackCap === 0) {
      for (const s of this.slots) {
        const t = s.activeTask?.req.type;
        if (s.busy && !s.preempted && (t === 'proxy-transcode' || t === 'filmstrip-extract')) {
          s.preempted = true;
          try { s.worker.postMessage({ type: 'abort' }); } catch { /* ignore */ }
        }
      }
    }
    if (!playing) this.flush();
  }

  getStats() {
    return { warmWorkers: this.slots.length, busyWorkers: this.slots.filter((s) => s.busy).length, queuedTasks: this.queue.length, warmCap: this.warmCap, playbackCap: this.playbackCap };
  }

  private activeConcurrencyLimit(): number {
    return this.playing ? Math.min(this.warmCap, this.playbackCap) : this.warmCap;
  }

  private acquireSlot(): WorkerSlot | null {
    const free = this.slots.find((s) => !s.busy);
    if (free) return free;
    if (this.slots.length < this.warmCap) {
      const slot: WorkerSlot = { id: this.nextSlotId++, worker: this.createWorker(), busy: false, activeTask: null, preempted: false };
      this.slots.push(slot);
      return slot;
    }
    return null;
  }

  private dispatchToSlot(slot: WorkerSlot, task: QueuedTask): void {
    slot.busy = true;
    slot.activeTask = task;
    slot.preempted = false;
    const onAbort = () => {
      try { slot.worker.postMessage({ type: 'abort' }); } catch { /* ignore */ }
    };
    task.signal?.addEventListener('abort', onAbort, { once: true });

    const finish = (dropSlot: boolean) => {
      task.signal?.removeEventListener('abort', onAbort);
      slot.worker.onmessage = null;
      slot.worker.onerror = null;
      slot.busy = false;
      slot.activeTask = null;
      slot.preempted = false;
      if (dropSlot) {
        const idx = this.slots.indexOf(slot);
        if (idx >= 0) this.slots.splice(idx, 1);
        try { slot.worker.terminate(); } catch { /* ignore */ }
      }
      this.flush();
      this.report();
    };

    slot.worker.onmessage = (ev) => {
      const msg = ev.data;
      if (msg.type === 'progress') { task.onProgress?.(msg); return; }
      if (msg.type === 'error') {
        const shouldRequeue = slot.preempted && !task.signal?.aborted;
        finish(false);
        if (shouldRequeue) { this.queue.unshift(task); this.flush(); }
        else task.reject(new Error(msg.message));
        return;
      }
      finish(false);
      task.resolve(msg);
    };
    slot.worker.onerror = (err) => {
      finish(true);
      task.reject(new Error(err?.message || 'Pool worker crashed'));
    };
    this.report();
    slot.worker.postMessage(task.req);
  }

  private flush(): void {
    const limit = this.activeConcurrencyLimit();
    while (this.queue.length > 0 && this.slots.filter((s) => s.busy).length < limit) {
      const task = this.queue.shift()!;
      if (task.signal?.aborted) { task.reject(new Error('Task aborted')); continue; }
      const slot = this.acquireSlot();
      if (!slot) { this.queue.unshift(task); break; }
      this.dispatchToSlot(slot, task);
    }
  }

  enqueue<TRes extends ExcatWorkerResponse>(
    req: ExcatWorkerRequest,
    opts?: { readonly signal?: AbortSignal; readonly onProgress?: (res: Extract<ExcatWorkerResponse, { type: 'progress' }>) => void }
  ): Promise<TRes> {
    if (opts?.signal?.aborted) return Promise.reject(new Error('Task aborted'));
    return new Promise<TRes>((resolve, reject) => {
      this.queue.push({ req, signal: opts?.signal, onProgress: opts?.onProgress, resolve: (r) => resolve(r as TRes), reject });
      this.flush();
    });
  }

  dispose(): void {
    while (this.queue.length > 0) this.queue.shift()?.reject(new Error('Worker pool disposed'));
    for (const slot of this.slots) try { slot.worker.terminate(); } catch { /* ignore */ }
    this.slots.length = 0;
    this.report();
  }
}

export const excatWorkerPool = new ExcatWorkerPool();
