// SPDX-License-Identifier: MIT

export interface JobProgress {
  readonly slot: string;
  readonly percent: number;
  readonly stage: string;
}

export interface JobContext {
  readonly signal: AbortSignal;
  readonly report: (percent: number, stage: string) => void;
}

export class SingleFlightRunner {
  private readonly active = new Map<string, AbortController>();

  isBusy(slot: string): boolean {
    return this.active.has(slot);
  }

  cancel(slot: string): void {
    const ctrl = this.active.get(slot);
    if (ctrl) ctrl.abort();
  }

  async run<T>(
    slot: string,
    task: (ctx: JobContext) => Promise<T>,
    onProgress?: (progress: JobProgress) => void
  ): Promise<T> {
    if (this.active.has(slot)) {
      throw new Error(`Job slot busy: ${slot}`);
    }
    const controller = new AbortController();
    this.active.set(slot, controller);
    let maxPercent = 0;

    const report = (rawPercent: number, stage: string): void => {
      const clamped = Math.max(0, Math.min(100, Math.round(rawPercent)));
      if (clamped >= maxPercent) {
        maxPercent = clamped;
        onProgress?.({ slot, percent: maxPercent, stage });
      } else {
        onProgress?.({ slot, percent: maxPercent, stage });
      }
    };

    try {
      report(0, 'Mulai');
      const result = await task({ signal: controller.signal, report });
      if (!controller.signal.aborted && maxPercent < 100) {
        report(100, 'Selesai');
      }
      return result;
    } finally {
      this.active.delete(slot);
    }
  }
}
