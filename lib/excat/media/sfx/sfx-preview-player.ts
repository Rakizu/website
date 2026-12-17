// SPDX-License-Identifier: MIT

import { computeWaveformPeaks } from '../../host/waveform-filmstrip';
import { fetchSfxBytes, type SfxLoadableItem } from '../organic-sfx-loader';

export interface SfxPlaybackState {
  readonly activeId: string | null;
  readonly progress01: number;
  readonly loadingId: string | null;
}

const PEAK_BINS = 36;
const PEAK_STORAGE_KEY = 'excat_sfx_peaks_v1';
const peaksCache = new Map<string, Float32Array>();
const decodedBufferCache = new Map<string, AudioBuffer>();
let storageLoaded = false;

let sharedCtx: AudioContext | null = null;
let activeSource: AudioBufferSourceNode | null = null;
let activeAbort: AbortController | null = null;
let activeRaf = 0;
let activeId: string | null = null;
let activeListener: ((st: SfxPlaybackState) => void) | null = null;

function hashUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Deterministic 36-bin physics-calibrated acoustic envelope matching SFX category & defaultTuning. */
export function synthesizeAcousticEnvelope36(item: SfxLoadableItem): Float32Array {
  const out = new Float32Array(PEAK_BINS);
  const cat = item.category;
  const seedBase = item.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const tun = (item as { readonly defaultTuning?: { readonly fadeInSec?: number; readonly fadeOutSec?: number; readonly lowBoostPct?: number } }).defaultTuning;
  const fadeIn = Math.min(0.45, (tun?.fadeInSec ?? 0.03) / Math.max(0.25, item.durationSec));
  const fadeOut = Math.min(0.55, (tun?.fadeOutSec ?? 0.12) / Math.max(0.25, item.durationSec));

  for (let i = 0; i < PEAK_BINS; i += 1) {
    const u = i / (PEAK_BINS - 1);
    const jitter = 0.8 + 0.35 * hashUnit(seedBase + i * 7);
    let env = 0.55;
    if (item.id.includes('riser') || item.id.includes('swell')) env = Math.pow(u, 1.8) * (u > 0.92 ? 0.3 : 1);
    else if (cat === 'transition') env = Math.exp(-Math.pow((u - 0.48) / 0.24, 2));
    else if (cat === 'impact' || cat === 'action') env = u < 0.08 ? 0.95 : Math.exp(-(u - 0.08) * 3.8) * 0.92;
    else if (cat === 'cinematic') env = Math.max(0.22, Math.exp(-u * 2.2) * (item.id.includes('boom') || item.id.includes('braam') ? 1 : 0.78));
    else if (cat === 'ambience' || cat === 'traffic') env = 0.42 + 0.24 * Math.sin(u * Math.PI * 3 + seedBase) + 0.18 * hashUnit(seedBase + i * 13);
    else if (cat === 'horror') env = 0.35 + 0.55 * Math.exp(-Math.pow((u - 0.25) / 0.18, 2)) + 0.22 * hashUnit(seedBase + i * 5);
    else env = (hashUnit(seedBase + i * 11) > 0.48 ? 0.85 : 0.28) * Math.exp(-u * 1.4);

    if (u < fadeIn && fadeIn > 0.01) env *= u / fadeIn;
    if (u > 1 - fadeOut && fadeOut > 0.01) env *= (1 - u) / fadeOut;
    out[i] = Math.max(0.08, Math.min(1, env * jitter));
  }
  return out;
}

function hydratePeakStorage(): void {
  if (storageLoaded) return;
  storageLoaded = true;
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = JSON.parse(localStorage.getItem(PEAK_STORAGE_KEY) || '{}') as Record<string, number[]>;
    for (const [id, arr] of Object.entries(raw)) {
      if (Array.isArray(arr) && arr.length === PEAK_BINS) peaksCache.set(id, Float32Array.from(arr, (v) => Math.max(0.05, Math.min(1, v / 255))));
    }
  } catch { /* ignore storage corruption */ }
}

function persistPeaks(id: string, peaks: Float32Array): void {
  peaksCache.set(id, peaks);
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = JSON.parse(localStorage.getItem(PEAK_STORAGE_KEY) || '{}') as Record<string, number[]>;
    raw[id] = Array.from(peaks, (v) => Math.max(12, Math.min(255, Math.round(v * 255))));
    const keys = Object.keys(raw);
    if (keys.length > 220) delete raw[keys[0]];
    localStorage.setItem(PEAK_STORAGE_KEY, JSON.stringify(raw));
  } catch { /* quota exceeded */ }
}

export function getSfxWaveformInfo(item: SfxLoadableItem): { readonly peaks: Float32Array; readonly isRealPcm: boolean } {
  hydratePeakStorage();
  const real = peaksCache.get(item.id);
  if (real) return { peaks: real, isRealPcm: true };
  return { peaks: synthesizeAcousticEnvelope36(item), isRealPcm: false };
}

export function stopPreviewSfx(): void {
  activeAbort?.abort();
  activeAbort = null;
  if (activeRaf) cancelAnimationFrame(activeRaf);
  activeRaf = 0;
  if (activeSource) {
    try { activeSource.onended = null; activeSource.stop(); activeSource.disconnect(); } catch { /* noop */ }
    activeSource = null;
  }
  activeId = null;
  activeListener?.({ activeId: null, progress01: 0, loadingId: null });
}

/** Singleton AudioContext preview with 1:1 defaultTuning DSP (volumeDb, fadeIn/Out, highPassHz) + real PCM peak capture. */
export async function togglePreviewSfx(
  item: SfxLoadableItem,
  onState?: (st: SfxPlaybackState) => void,
  onPeaksUpdated?: (id: string, peaks: Float32Array) => void
): Promise<void> {
  if (activeId === item.id) { stopPreviewSfx(); return; }
  stopPreviewSfx();
  activeListener = onState ?? null;
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return;

  const ctrl = new AbortController();
  activeAbort = ctrl;
  if (!sharedCtx || sharedCtx.state === 'closed') sharedCtx = new AudioContext();
  if (sharedCtx.state === 'suspended') void sharedCtx.resume().catch(() => undefined);

  let decoded = decodedBufferCache.get(item.id) ?? null;
  if (decoded) {
    decodedBufferCache.delete(item.id);
    decodedBufferCache.set(item.id, decoded);
  } else {
    onState?.({ activeId: null, progress01: 0, loadingId: item.id });
    const asset = await fetchSfxBytes(item);
    if (ctrl.signal.aborted) return;
    if (sharedCtx.state === 'suspended') await sharedCtx.resume().catch(() => undefined);
    decoded = await sharedCtx.decodeAudioData(asset.bytes.slice().buffer);
    if (ctrl.signal.aborted) return;
    if (decodedBufferCache.size >= 24) {
      const oldest = decodedBufferCache.keys().next().value;
      if (oldest) decodedBufferCache.delete(oldest);
    }
    decodedBufferCache.set(item.id, decoded);
    if (!peaksCache.has(item.id)) {
      const realPeaks = computeWaveformPeaks(decoded.getChannelData(0), PEAK_BINS);
      persistPeaks(item.id, realPeaks);
      onPeaksUpdated?.(item.id, realPeaks);
    }
  }

  const tun = (item as { readonly defaultTuning?: { readonly volumeDb?: number; readonly fadeInSec?: number; readonly fadeOutSec?: number; readonly highPassHz?: number; readonly lowBoostPct?: number } }).defaultTuning;
  const src = sharedCtx.createBufferSource();
  src.buffer = decoded;
  const hp = sharedCtx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = Math.max(20, Math.min(300, tun?.highPassHz ?? 20));
  const lowShelf = sharedCtx.createBiquadFilter();
  lowShelf.type = 'lowshelf';
  lowShelf.frequency.value = 110;
  lowShelf.gain.value = ((tun?.lowBoostPct ?? 0) / 100) * 6;
  const gain = sharedCtx.createGain();
  const baseGain = Math.min(1.5, Math.pow(10, (tun?.volumeDb ?? -4) / 20));
  const now = sharedCtx.currentTime;
  const dur = Math.max(0.05, decoded.duration);
  const fadeIn = Math.min(dur * 0.4, tun?.fadeInSec ?? 0.02);
  const fadeOut = Math.min(dur * 0.45, tun?.fadeOutSec ?? 0.08);
  gain.gain.setValueAtTime(fadeIn > 0.005 ? 0.001 : baseGain, now);
  if (fadeIn > 0.005) gain.gain.linearRampToValueAtTime(baseGain, now + fadeIn);
  gain.gain.setValueAtTime(baseGain, Math.max(now + fadeIn, now + dur - fadeOut));
  if (fadeOut > 0.005) gain.gain.linearRampToValueAtTime(0.001, now + dur);

  src.connect(hp); hp.connect(lowShelf); lowShelf.connect(gain); gain.connect(sharedCtx.destination);
  activeSource = src;
  activeId = item.id;

  const tick = () => {
    if (activeId !== item.id || !sharedCtx) return;
    const p01 = Math.max(0, Math.min(1, (sharedCtx.currentTime - now) / dur));
    onState?.({ activeId: item.id, progress01: p01, loadingId: null });
    if (p01 < 1) activeRaf = requestAnimationFrame(tick);
  };
  src.onended = () => {
    if (activeId === item.id) stopPreviewSfx();
  };
  src.start(now);
  activeRaf = requestAnimationFrame(tick);
}
