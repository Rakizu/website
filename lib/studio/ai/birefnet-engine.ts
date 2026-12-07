'use client';

import type { BgRemovalProgress } from './bg-remover';
import { detectStudioDeviceProfile } from './device-runtime';

const RMBG_MODEL_ID = 'briaai/RMBG-1.4';
const MAX_FEED_EDGE_PX = 2048;

interface LoadedRmbgModel {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  model: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  processor: any;
  device: 'webgpu' | 'wasm';
}

let cachedModelPromise: Promise<LoadedRmbgModel> | null = null;

/**
 * Normalizes model output tensor values to [0..255], applying sigmoid ONLY when raw logits are returned.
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

function resolveModelInputKey(model: LoadedRmbgModel['model']): string {
  const sessions = model?.sessions ? Object.values(model.sessions) : [];
  for (const s of sessions) {
    const names = (s as { inputNames?: string[] })?.inputNames;
    if (names && names.length > 0) return names[0];
  }
  return 'input';
}

function buildOpaqueFeedCanvas(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  const maxEdge = Math.max(sw, sh);
  const scale = maxEdge > MAX_FEED_EDGE_PX ? MAX_FEED_EDGE_PX / maxEdge : 1;
  const fw = Math.max(1, Math.round(sw * scale));
  const fh = Math.max(1, Math.round(sh * scale));

  const feed = document.createElement('canvas');
  feed.width = fw;
  feed.height = fh;
  const ctx = feed.getContext('2d');
  if (!ctx) return sourceCanvas;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, fw, fh);
  ctx.drawImage(sourceCanvas, 0, 0, fw, fh);
  return feed;
}

async function loadRmbgModel(
  onProgress?: (p: BgRemovalProgress) => void,
  forceWasm = false
): Promise<LoadedRmbgModel> {
  if (cachedModelPromise && !forceWasm) return cachedModelPromise;
  if (forceWasm) cachedModelPromise = null;

  cachedModelPromise = (async () => {
    const tf = await import('@huggingface/transformers');
    tf.env.allowLocalModels = false;
    const profile = await detectStudioDeviceProfile();
    const useWebGpu = !forceWasm && profile.preferredDevice === 'webgpu';

    let lastPct = 10;
    const progressCb = (info: { status?: string; progress?: number }) => {
      if (info.status === 'progress' && typeof info.progress === 'number') {
        const pct = Math.min(82, Math.max(lastPct, Math.round(12 + info.progress * 0.68)));
        lastPct = pct;
        onProgress?.({ label: 'Mengunduh model BRIA RMBG-1.4 Pro...', percent: pct });
      }
    };

    const processor = await tf.AutoProcessor.from_pretrained(RMBG_MODEL_ID, {
      progress_callback: progressCb,
    });

    if (useWebGpu) {
      try {
        const model = await tf.AutoModel.from_pretrained(RMBG_MODEL_ID, {
          device: 'webgpu',
          dtype: 'fp16',
          progress_callback: progressCb,
        });
        return { model, processor, device: 'webgpu' as const };
      } catch {
        // Fall back to universal 42MB WASM q8 below.
      }
    }

    const model = await tf.AutoModel.from_pretrained(RMBG_MODEL_ID, {
      device: 'wasm',
      dtype: 'q8',
      progress_callback: progressCb,
    });
    return { model, processor, device: 'wasm' as const };
  })().catch((err) => {
    cachedModelPromise = null;
    throw err;
  });

  return cachedModelPromise;
}

async function runInferencePass(
  loaded: LoadedRmbgModel,
  feedCanvas: HTMLCanvasElement
): Promise<{ data: ArrayLike<number>; width: number; height: number }> {
  const tf = await import('@huggingface/transformers');
  const rawImg = tf.RawImage.fromCanvas(feedCanvas);
  const { pixel_values } = await loaded.processor(rawImg);
  const inputKey = resolveModelInputKey(loaded.model);
  const outputs = await loaded.model({ [inputKey]: pixel_values });
  const predTensor =
    outputs.output || outputs.output_image || outputs.preds || Object.values(outputs)[0];
  if (!predTensor) throw new Error('Model RMBG-1.4 tidak mengembalikan tensor mask.');
  const tensor0 = predTensor[0];
  const dims = tensor0.dims as number[];
  return {
    data: tensor0.data as ArrayLike<number>,
    height: dims[dims.length - 2],
    width: dims[dims.length - 1],
  };
}

export async function runBiRefNetMask(
  sourceCanvas: HTMLCanvasElement,
  onProgress?: (p: BgRemovalProgress) => void
): Promise<Uint8ClampedArray> {
  onProgress?.({ label: 'Menyiapkan engine BRIA RMBG-1.4 Pro...', percent: 10 });
  const tf = await import('@huggingface/transformers');
  const feedCanvas = buildOpaqueFeedCanvas(sourceCanvas);

  let loaded = await loadRmbgModel(onProgress, false);
  let pred;
  try {
    onProgress?.({ label: 'Menghitung alpha matte & detail tepi...', percent: 90 });
    pred = await runInferencePass(loaded, feedCanvas);
  } catch (err) {
    if (loaded.device !== 'webgpu') throw err;
    onProgress?.({ label: 'Beralih ke mesin WASM kompatibel semua device...', percent: 45 });
    loaded = await loadRmbgModel(onProgress, true);
    onProgress?.({ label: 'Menghitung alpha matte & detail tepi...', percent: 90 });
    pred = await runInferencePass(loaded, feedCanvas);
  }

  const alphaBytes = normalizeModelAlphaTensor(pred.data);
  const rawMask = new tf.RawImage(alphaBytes, pred.width, pred.height, 1);
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  const resizedMask = await rawMask.resize(sw, sh);
  const channels = resizedMask.channels || 1;
  const alpha = new Uint8ClampedArray(sw * sh);
  for (let i = 0; i < sw * sh; i += 1) {
    alpha[i] = resizedMask.data[i * channels];
  }
  return alpha;
}
