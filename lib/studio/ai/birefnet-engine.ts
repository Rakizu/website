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

function letterboxToSquare(sourceCanvas: HTMLCanvasElement): {
  squareCanvas: HTMLCanvasElement;
  dx: number;
  dy: number;
  scale: number;
  side: number;
} {
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  const side = Math.max(sw, sh);
  const squareCanvas = document.createElement('canvas');
  squareCanvas.width = side;
  squareCanvas.height = side;
  const ctx = squareCanvas.getContext('2d');
  if (!ctx) return { squareCanvas, dx: 0, dy: 0, scale: 1, side };

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, side, side);
  const dx = Math.floor((side - sw) / 2);
  const dy = Math.floor((side - sh) / 2);
  ctx.drawImage(sourceCanvas, dx, dy, sw, sh);
  return { squareCanvas, dx, dy, scale: 1, side };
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

  const squeezed = predTensor[0].sigmoid().mul(255).to('uint8');
  const squareMask = await tf.RawImage.fromTensor(squeezed).resize(side, side);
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
