// SPDX-License-Identifier: MIT
'use client';

import type { TemporalEffectStateStore } from '@/lib/excat/ai/temporal-state';
import { ticksToFrame, type Tick } from '@/lib/excat/core/ticks';
import type { ExcatDocument } from '@/lib/excat/core/types';
import type { ExcatPlaybackClock } from '@/lib/excat/media/playback-clock';
import type { ExcatCompositorBridge } from '@/lib/excat/render/compositor-bridge';
import type { FramePlan, PlannedLayer } from '@/lib/excat/render/frame-planner';
import type { RenderTelemetryReporter } from './transport-adaptive';
import type { ExcatFramePacer } from './transport-pacer';

export interface TransportDrawContext {
  readonly clock: ExcatPlaybackClock;
  readonly compositor: ExcatCompositorBridge;
  readonly temporalStore: TemporalEffectStateStore;
  readonly telemetry: RenderTelemetryReporter;
  readonly pacer: ExcatFramePacer;
}

export function drawPlanToCanvas(
  store: TransportDrawContext,
  canvas: HTMLCanvasElement | null,
  curDoc: ExcatDocument,
  target: Tick,
  plan: FramePlan,
  sources: ReadonlyMap<string, CanvasImageSource>,
  tRender0: number,
  capLongSide = 0,
  gpuCanvas: HTMLCanvasElement | null = null
): void {
  if (!canvas) return;
  const legacy = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('excatPresent') === 'legacy';
  const directGpuCanvas = legacy ? null : gpuCanvas;
  store.compositor.attachDisplayCanvas(directGpuCanvas);
  const seq = curDoc.sequences[curDoc.activeSequenceId];
  store.pacer.ensureStableCanvasSize(canvas, seq?.frame.width ?? plan.width, seq?.frame.height ?? plan.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const frameIndex = seq ? ticksToFrame(target, seq.frame.rate) : 0;
  store.compositor.render(ctx, plan, (layer: PlannedLayer) => sources.get(layer.clipId) ?? null, {
    temporalStore: store.temporalStore,
    frameIndex,
    targetLongSide: capLongSide,
    allowDirectPresent: Boolean(directGpuCanvas),
  });
  store.pacer.markDrawn(tRender0, target, seq?.frame.rate ?? { num: 30, den: 1 });
  store.telemetry.recordFrame(
    performance.now() - tRender0,
    capLongSide > 0 ? capLongSide : Math.max(plan.width, plan.height),
    store.clock.getDroppedFrameCount(),
    store.clock.getSnapshot().playing
  );
}
