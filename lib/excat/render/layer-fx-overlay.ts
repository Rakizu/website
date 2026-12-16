// SPDX-License-Identifier: MIT

import { renderBodyEffectLayer } from '../ai/body-fx-renderer';
import { TemporalEffectStateStore } from '../ai/temporal-state';
import { computeBorderSaliencyMask } from '../ai/video-cutout-worker';
import { ticksToSeconds } from '../core/ticks';
import type { ExcatDocument } from '../core/types';
import { sampleSpectrumAtTime, type AudioSpectrumCache } from '../media/audio-spectrum-cache';
import { computeShapeBounds, findStickerEntry, renderShapeCanvas2D } from '../text/shape-renderer';
import { renderDeterministicSpectrumBars } from '../text/stickers/sticker-motion';
import type { PlannedLayer } from './frame-planner';
import { acquirePooledSurface } from './surface-pool';

export interface RenderLayerExtras {
  readonly temporalStore?: TemporalEffectStateStore;
  readonly frameIndex?: number;
  readonly spectrumCache?: AudioSpectrumCache;
  readonly targetLongSide?: number;
  readonly allowDirectPresent?: boolean;
}

const defaultTemporalStore = new TemporalEffectStateStore();
const PROXY_W = 256;
const PROXY_H = 144;

function deterministicFallbackBins(timeSec: number, bandCount = 24): Float32Array {
  const bins = new Float32Array(bandCount);
  for (let i = 0; i < bandCount; i += 1) {
    bins[i] = Math.max(0.12, Math.min(1, 0.35 + 0.45 * Math.abs(Math.sin(timeSec * 6.4 + i * 0.48))));
  }
  return bins;
}

export function renderBodyEffectsOverlay(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  planW: number,
  planH: number,
  layer: PlannedLayer,
  rawSrc: CanvasImageSource | null,
  extras?: RenderLayerExtras
): void {
  if (layer.bodyEffects.length === 0 || !rawSrc) return;
  const surface = acquirePooledSurface(PROXY_W, PROXY_H, `body_proxy_${layer.clipId}`);
  const sCtx = surface?.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!sCtx) return;

  sCtx.clearRect(0, 0, PROXY_W, PROXY_H);
  sCtx.drawImage(rawSrc, 0, 0, PROXY_W, PROXY_H);
  const img = sCtx.getImageData(0, 0, PROXY_W, PROXY_H);
  const rawMask = computeBorderSaliencyMask(img.data, PROXY_W, PROXY_H);
  const store = extras?.temporalStore ?? defaultTemporalStore;
  const frameIdx = extras?.frameIndex ?? Math.round(ticksToSeconds(layer.tInClip) * 30);
  const timeSec = ticksToSeconds(layer.tInClip);

  for (const fx of layer.bodyEffects) {
    const trailCount = Number(fx.params.trail_count ?? 4);
    const { smoothedAlpha, history } = store.prepareFrame(
      `${layer.clipId}:${fx.effectId}`,
      frameIdx,
      rawMask.alpha,
      img.data,
      PROXY_W,
      PROXY_H,
      trailCount
    );
    renderBodyEffectLayer(ctx, planW, planH, smoothedAlpha, history, PROXY_W, PROXY_H, {
      effectId: fx.effectId,
      strokeSize: Number(fx.params.stroke_size ?? fx.params.outline_width ?? 16),
      glow: Number(fx.params.glow ?? fx.params.opacity ?? 75),
      trailCount,
      mosaicSize: Number(fx.params.mosaic_size ?? 18),
      timeSec,
    });
  }
}

export function renderStickerShapeWithExtras(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  shapeId: string,
  planW: number,
  planH: number,
  layer: PlannedLayer,
  extras?: RenderLayerExtras
): void {
  const entry = findStickerEntry(shapeId);
  const tInClipSec = ticksToSeconds(layer.tInClip);

  if (entry.id === 'stk:audio-spectrum') {
    const bounds = computeShapeBounds(entry.spec, planW, planH);
    const bins = extras?.spectrumCache
      ? sampleSpectrumAtTime(extras.spectrumCache, tInClipSec)
      : deterministicFallbackBins(tInClipSec, 24);
    renderDeterministicSpectrumBars(ctx, bins, bounds.width, bounds.height, entry.spec.stroke);
    return;
  }
  renderShapeCanvas2D(ctx, entry.spec, planW, planH);
}

export function sequenceNeedsAudioSpectrum(doc: ExcatDocument, sequenceId?: string): boolean {
  const seq = doc.sequences[sequenceId ?? doc.activeSequenceId];
  if (!seq) return false;
  return Object.values(seq.clips).some((c) => c.kind === 'shape' && c.effects.some((e) => e.params.name === 'stk:audio-spectrum'));
}
