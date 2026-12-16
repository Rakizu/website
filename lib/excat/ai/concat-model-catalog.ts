// SPDX-License-Identifier: MIT

import { getTierBudget } from '../core/device-tier';

export type PermissiveSpdxLicense = 'MIT' | 'Apache-2.0' | 'BSD-3-Clause';

export interface ConcatModelEntry {
  readonly id: string;
  readonly family: 'voice-cleanup' | 'beat' | 'voice-isolate' | 'cutout' | 'depth' | 'enhance' | 'tts' | 'whisper';
  readonly label: string;
  readonly file: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly license: PermissiveSpdxLicense;
  readonly sourceUrl: string;
  readonly localUrl?: string;
  readonly bundledLocal: boolean;
  readonly runtime: 'onnx-webgpu' | 'onnx-wasm' | 'whisper-ggml';
}

export const CONCAT_PERMISSIVE_MODELS: readonly ConcatModelEntry[] = [
  { id: 'deepfilternet3-enc', family: 'voice-cleanup', label: 'DeepFilterNet3 Encoder (Voice Denoise)', file: 'deepfilternet3/enc.onnx', bytes: 1_954_042, sha256: '7c5399d3da8a50ebef1c1a0ae421b33376aa5e45d0e92df16da7e83c9c131916', license: 'MIT', localUrl: '/excat-models/deepfilternet3/enc.onnx', sourceUrl: '/excat-models/deepfilternet3/enc.onnx', bundledLocal: true, runtime: 'onnx-webgpu' },
  { id: 'deepfilternet3-erb', family: 'voice-cleanup', label: 'DeepFilterNet3 ERB Decoder', file: 'deepfilternet3/erb_dec.onnx', bytes: 3_292_397, sha256: 'ab669a1d10afe20911728b33053a452071042317a90581092b325da7b2f9d895', license: 'Apache-2.0', localUrl: '/excat-models/deepfilternet3/erb_dec.onnx', sourceUrl: '/excat-models/deepfilternet3/erb_dec.onnx', bundledLocal: true, runtime: 'onnx-webgpu' },
  { id: 'beat-this-small0', family: 'beat', label: 'Beat-This Small0 (Beat Tracker)', file: 'beat-this/small0.onnx', bytes: 10_318_025, sha256: '399dd34ffbaeea053c13edd3bcd4e76fb41e11acd6704bffdd54010bc8a45fcc', license: 'MIT', localUrl: '/excat-models/beat-this/small0.onnx', sourceUrl: '/excat-models/beat-this/small0.onnx', bundledLocal: true, runtime: 'onnx-webgpu' },
  { id: 'spleeter-2stems-vocals', family: 'voice-isolate', label: 'Spleeter 2-Stems Vocals (FP16 ONNX)', file: 'spleeter-2stems-vocals.fp16.onnx', bytes: 19_681_017, sha256: '24cef84aedcd1fe87c0b743ef3370ad34dc1fabf6c9014d6128a75a538c7b668', license: 'MIT', sourceUrl: 'https://huggingface.co/csukuangfj/sherpa-onnx-spleeter-2stems-fp16/resolve/93ba771920ade509f8cbd6825b1a90856c797e08/vocals.fp16.onnx', bundledLocal: false, runtime: 'onnx-webgpu' },
  { id: 'enhance-realesr-x4v3', family: 'enhance', label: 'RealESRGAN x4v3 Upscaler (ONNX)', file: 'realesr-general-x4v3.onnx', bytes: 4_866_417, sha256: '1940a93ee08283a0a7286183186357b1688fe9fa8ede74604b424586aaddf112', license: 'BSD-3-Clause', sourceUrl: 'https://huggingface.co/CoderViking/realesr-general-x4v3-onnx/resolve/c6a971706797c7502945a2b4c4274fce4900d4ab/realesr-general-x4v3.onnx', bundledLocal: false, runtime: 'onnx-webgpu' },
  { id: 'cutout-slimsam-encoder', family: 'cutout', label: 'SlimSAM-77 Brush Encoder', file: 'slimsam-77-encoder.onnx', bytes: 23_276_014, sha256: '9f8433273a6750b587779baa0cf5508111001bf7e7acfcf585d370139fd366d0', license: 'Apache-2.0', sourceUrl: 'https://huggingface.co/Xenova/slimsam-77-uniform/resolve/5850ab45f587c112167512ffef949107115e26a0/onnx/vision_encoder.onnx', bundledLocal: false, runtime: 'onnx-webgpu' },
  { id: 'cutout-isnet', family: 'cutout', label: 'IS-Net General Segmentation', file: 'isnet-general-use.onnx', bytes: 178_648_008, sha256: '60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a', license: 'Apache-2.0', sourceUrl: 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx', bundledLocal: false, runtime: 'onnx-webgpu' },
  { id: 'kokoro-82m-v1', family: 'tts', label: 'Kokoro-82M v1.0 Neural TTS', file: 'kokoro-82m-v1.0-model.onnx', bytes: 325_532_232, sha256: '8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb', license: 'Apache-2.0', sourceUrl: 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/onnx/model.onnx', bundledLocal: false, runtime: 'onnx-webgpu' },
  { id: 'whisper-tiny-ggml', family: 'whisper', label: 'Whisper Tiny (Multi-lang)', file: 'ggml-tiny.bin', bytes: 77_691_713, sha256: 'be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21', license: 'MIT', sourceUrl: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-tiny.bin', bundledLocal: false, runtime: 'whisper-ggml' },
];

export function isModelAllowed(entry: ConcatModelEntry): { readonly allowed: boolean; readonly reason?: string } {
  const budget = getTierBudget();
  if (entry.bundledLocal || entry.bytes <= budget.maxModelBytes) return { allowed: true };
  const mb = Math.round(entry.bytes / (1024 * 1024));
  const maxMb = Math.round(budget.maxModelBytes / (1024 * 1024));
  return { allowed: false, reason: `${mb} MB exceeds ${budget.tier} limit (${maxMb} MB)` };
}

async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return '';
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function isConcatModelCachedInOpfs(file: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return false;
  try {
    const root = await navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle('excat-models');
    await dir.getFileHandle(file.replace(/\//g, '__'));
    return true;
  } catch {
    return false;
  }
}

export async function fetchAndVerifyModelToOpfs(entry: ConcatModelEntry, onProgress?: (pct: number) => void): Promise<ArrayBuffer> {
  const gate = isModelAllowed(entry);
  if (!gate.allowed) throw new Error(gate.reason ?? 'Model blocked on low device tier');
  const safeName = entry.file.replace(/\//g, '__');
  if (typeof navigator !== 'undefined' && navigator.storage?.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle('excat-models', { create: true });
      const existing = await dir.getFileHandle(safeName).then((h) => h.getFile()).catch(() => null);
      if (existing && existing.size === entry.bytes) {
        onProgress?.(100);
        return existing.arrayBuffer();
      }
    } catch { /* fetch from source */ }
  }
  onProgress?.(10);
  const res = await fetch(entry.localUrl ?? entry.sourceUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${entry.file}`);
  const buf = await res.arrayBuffer();
  onProgress?.(85);
  const hash = await sha256Hex(buf);
  if (hash && hash !== entry.sha256) throw new Error(`SHA-256 mismatch for ${entry.file}`);
  if (typeof navigator !== 'undefined' && navigator.storage?.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle('excat-models', { create: true });
      const fh = await dir.getFileHandle(safeName, { create: true });
      const writable = await fh.createWritable();
      await writable.write(buf);
      await writable.close();
    } catch { /* ignore quota warnings */ }
  }
  onProgress?.(100);
  return buf;
}
