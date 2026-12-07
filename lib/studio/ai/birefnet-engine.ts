'use client';

import type { BgRemovalProgress } from './bg-remover';

const BIREFNET_MODEL_ID = 'onnx-community/BiRefNet_lite-ONNX';

interface LoadedBiRefNet {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  model: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  processor: any;
}

let cachedBiRefNetPromise: Promise<LoadedBiRefNet> | null = null;

/**
 * Normalizes model output tensor values to [0..255], applying sigmoid ONLY when raw logits are returned.
 * Prevents double-sigmoid fog compression when ONNX exports already include a final Sigmoid node.
 */
export function normalizeModelAlphaTensor(values: ArrayLike<number>): Uint8ClampedArray {
  const n = values.length;
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < n; i += 1) {
    const v = values[i];
    if (v < min) min = v;
    if (v > max) max = v;
  }

  const alreadyProbability = min >= -0.05 && max <= 1.05;
  const out = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i += 1) {
    const raw = values[i];
    const p = alreadyProbability
      ? Math.max(0, Math.min(1, raw))
      : 1 / (1 + Math.exp(-Math.max(-24, Math.min(24, raw))));
    out[i] = Math.round(p * 255);
  }
  return out;
}

function letterboxToSquare(sourceCanvas: HTMLCanvasElement): {
  squareCanvas: HTMLCanvasElement;
  dx: number;
  dy: number;
  side: number;
} {
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  const side = Math.max(sw, sh);
  const squareCanvas = document.createElement('canvas');
  squareCanvas.width = side;
  squareCanvas.height = side;
  const ctx = squareCanvas.getContext('2d');
  if (!ctx) return { squareCanvas, dx: 0, dy: 0, side };

  const dx = Math.floor((side - sw) / 2);
  const dy = Math.floor((side - sh) / 2);

  // Edge-replicate padding prevents artificial #808080 borders from biasing edge matte predictions.
  if (dy > 0) {
    ctx.drawImage(sourceCanvas, 0, 0, sw, 1, dx, 0, sw, dy);
    ctx.drawImage(sourceCanvas, 0, sh - 1, sw, 1, dx, dy + sh, sw, side - (dy + sh));
  }
  if (dx > 0) {
    ctx.drawImage(sourceCanvas, 0, 0, 1, sh, 0, dy, dx, sh);
    ctx.drawImage(sourceCanvas, sw - 1, 0, 1, sh, dx + sw, dy, side - (dx + sw), sh);
  }
  ctx.drawImage(sourceCanvas, dx, dy, sw, sh);
  return { squareCanvas, dx, dy, side };
}

async function loadBiRefNet(
  onProgress?: (p: BgRemovalProgress) => void
): Promise<LoadedBiRefNet> {
  if (cachedBiRefNetPromise) return cachedBiRefNetPromise;

  cachedBiRefNetPromise = (async () => {
    const tf = await import('@huggingface/transformers');
    tf.env.allowLocalModels = false;

    const hasWebGpu = typeof navigator !== 'undefined' && 'gpu' in navigator;
    let lastPct = 10;
    const progressCb = (info: { status?: string; progress?: number }) => {
      if (info.status === 'progress' && typeof info.progress === 'number') {
        const pct = Math.min(82, Math.max(lastPct, Math.round(12 + info.progress * 0.68)));
        lastPct = pct;
        onProgress?.({ label: 'Mengunduh model BiRefNet (detail halus)...', percent: pct });
      }
    };

    const processor = await tf.AutoProcessor.from_pretrained(BIREFNET_MODEL_ID, {
      progress_callback: progressCb,
    });

    let model;
    if (hasWebGpu) {
      try {
        model = await tf.AutoModel.from_pretrained(BIREFNET_MODEL_ID, {
          device: 'webgpu',
          dtype: 'fp16',
          progress_callback: progressCb,
        });
      } catch {
        model = await tf.AutoModel.from_pretrained(BIREFNET_MODEL_ID, {
          device: 'wasm',
          dtype: 'q8',
          progress_callback: progressCb,
        });
      }
    } else {
      model = await tf.AutoModel.from_pretrained(BIREFNET_MODEL_ID, {
        device: 'wasm',
        dtype: 'q8',
        progress_callback: progressCb,
      });
    }

    return { model, processor };
  })().catch((err) => {
    cachedBiRefNetPromise = null;
    throw err;
  });

  return cachedBiRefNetPromise;
}

export async function runBiRefNetMask(
  sourceCanvas: HTMLCanvasElement,
  onProgress?: (p: BgRemovalProgress) => void
): Promise<Uint8ClampedArray> {
  onProgress?.({ label: 'Menyiapkan engine BiRefNet (standar studio)...', percent: 10 });
  const { model, processor } = await loadBiRefNet(onProgress);
  const tf = await import('@huggingface/transformers');

  onProgress?.({ label: 'Menyelaraskan proporsi foto (anti-distorsi)...', percent: 84 });
  const { squareCanvas, dx, dy, side } = letterboxToSquare(sourceCanvas);
  const rawImg = tf.RawImage.fromCanvas(squareCanvas);
  const { pixel_values } = await processor(rawImg);

  onProgress?.({ label: 'Menghitung alpha matte & detail rambut...', percent: 90 });
  const outputs = await model({ input_image: pixel_values });
  const predTensor = outputs.output_image || outputs.preds || Object.values(outputs)[0];
  if (!predTensor) {
    throw new Error('Model BiRefNet tidak mengembalikan tensor mask.');
  }

  const tensor0 = predTensor[0];
  const dims = tensor0.dims as number[];
  const mh = dims[dims.length - 2];
  const mw = dims[dims.length - 1];
  const alphaBytes = normalizeModelAlphaTensor(tensor0.data as ArrayLike<number>);
  const rawMask = new tf.RawImage(alphaBytes, mw, mh, 1);
  const squareMask = await rawMask.resize(side, side);

  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  const alpha = new Uint8ClampedArray(sw * sh);
  const channels = squareMask.channels || 1;

  for (let y = 0; y < sh; y += 1) {
    const sy = y + dy;
    for (let x = 0; x < sw; x += 1) {
      const sx = x + dx;
      alpha[y * sw + x] = squareMask.data[(sy * side + sx) * channels];
    }
  }

  return alpha;
}
