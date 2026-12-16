// SPDX-License-Identifier: MIT

import { getCoreExecutionProfile } from '../core/device-tier';

interface Waiter {
  readonly resolve: () => void;
}

/** Coordinates background HDD/OPFS I/O so active playback and scrubbing never stall. */
export class ExcatIoScheduler {
  private paused = false;
  private active = 0;
  private readonly waiters: Waiter[] = [];

  isPaused(): boolean { return this.paused; }
  getActiveCount(): number { return this.active; }
  getQueuedCount(): number { return this.waiters.length; }

  pauseBackground(): void {
    this.paused = true;
  }

  resumeBackground(): void {
    if (!this.paused) return;
    this.paused = false;
    this.flushWaiters();
  }

  private flushWaiters(): void {
    const cap = Math.max(1, getCoreExecutionProfile().warmWorkerCount);
    while (!this.paused && this.active < cap && this.waiters.length > 0) {
      const next = this.waiters.shift();
      next?.resolve();
    }
  }

  async whenIdle(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) return;
    const cap = Math.max(1, getCoreExecutionProfile().warmWorkerCount);
    if (!this.paused && this.active < cap) return;
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        signal?.removeEventListener('abort', finish);
        resolve();
      };
      signal?.addEventListener('abort', finish, { once: true });
      this.waiters.push({ resolve: finish });
    });
  }

  async runScheduled<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    await this.whenIdle(signal);
    if (signal?.aborted) throw new Error('Background I/O aborted');
    this.active += 1;
    try {
      return await task();
    } finally {
      this.active = Math.max(0, this.active - 1);
      this.flushWaiters();
    }
  }
}

export const excatIoScheduler = new ExcatIoScheduler();

export async function yieldToMain(): Promise<void> {
  const sched = (globalThis as unknown as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (sched && typeof sched.yield === 'function') {
    await sched.yield();
    return;
  }
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}
