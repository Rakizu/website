// SPDX-License-Identifier: MIT

export const TICKS_PER_SECOND = 705_600_000;

export type Tick = number & { readonly __tick: unique symbol };
export type TickLen = number & { readonly __len: unique symbol };

export interface FrameRate {
  readonly num: number;
  readonly den: number;
}

export const FPS_PRESETS: readonly FrameRate[] = [
  { num: 24000, den: 1001 },
  { num: 24, den: 1 },
  { num: 25, den: 1 },
  { num: 30000, den: 1001 },
  { num: 30, den: 1 },
  { num: 48, den: 1 },
  { num: 50, den: 1 },
  { num: 60000, den: 1001 },
  { num: 60, den: 1 },
  { num: 90, den: 1 },
  { num: 100, den: 1 },
  { num: 120, den: 1 },
];

const SUPPORTED_SAMPLE_RATES = new Set([22050, 44100, 48000, 88200, 96000]);

export function asTick(value: number): Tick {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`Tick must be a non-negative safe integer, got ${value}`);
  }
  return value as Tick;
}

export function asLen(value: number): TickLen {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`TickLen must be a non-negative safe integer, got ${value}`);
  }
  return value as TickLen;
}

export function rescale(value: number, mul: number, div: number): number {
  if (!Number.isSafeInteger(value) || !Number.isSafeInteger(mul) || !Number.isSafeInteger(div) || div === 0) {
    throw new RangeError(`rescale requires safe integers and non-zero divisor (${value}, ${mul}, ${div})`);
  }
  const prod = value * mul;
  if (Number.isSafeInteger(prod)) {
    const absDiv = Math.abs(div);
    const sameSign = (prod >= 0 && div > 0) || (prod < 0 && div < 0);
    const absNum = Math.abs(prod);
    const q = Math.floor((absNum + Math.floor(absDiv / 2)) / absDiv);
    return sameSign ? (q === 0 ? 0 : q) : (q === 0 ? 0 : -q);
  }
  // Fall back to BigInt when intermediate value*mul exceeds 53-bit precision.
  const bNum = BigInt(value) * BigInt(mul);
  const bDiv = BigInt(div);
  const negative = (bNum < BigInt(0)) !== (bDiv < BigInt(0));
  const absN = bNum < BigInt(0) ? -bNum : bNum;
  const absD = bDiv < BigInt(0) ? -bDiv : bDiv;
  const rounded = (absN + absD / BigInt(2)) / absD;
  const signed = negative ? -rounded : rounded;
  const numOut = Number(signed);
  if (!Number.isSafeInteger(numOut)) {
    throw new RangeError('rescale result exceeds safe integer range');
  }
  return numOut === 0 ? 0 : numOut;
}

export function ticksPerFrame(rate: FrameRate): TickLen {
  if (!Number.isSafeInteger(rate.num) || !Number.isSafeInteger(rate.den) || rate.num <= 0 || rate.den <= 0) {
    throw new RangeError(`Invalid frame rate ${rate.num}/${rate.den}`);
  }
  const prod = TICKS_PER_SECOND * rate.den;
  if (prod % rate.num !== 0) {
    throw new RangeError(`Frame rate ${rate.num}/${rate.den} does not divide TICKS_PER_SECOND`);
  }
  return asLen(prod / rate.num);
}

export function secondsToTicks(seconds: number): Tick {
  if (!Number.isFinite(seconds) || seconds < 0) {
    throw new RangeError(`secondsToTicks expects finite non-negative seconds, got ${seconds}`);
  }
  return asTick(Math.round(seconds * TICKS_PER_SECOND));
}

export function ticksToSeconds(ticks: Tick | TickLen): number {
  return ticks / TICKS_PER_SECOND;
}

export function frameToTicks(frame: number, rate: FrameRate): Tick {
  if (!Number.isSafeInteger(frame) || frame < 0) {
    throw new RangeError(`frame must be a non-negative safe integer, got ${frame}`);
  }
  return asTick(frame * ticksPerFrame(rate));
}

export function ticksToFrame(ticks: Tick | TickLen, rate: FrameRate): number {
  return Math.floor(ticks / ticksPerFrame(rate));
}

export function snapToFrame(ticks: Tick, rate: FrameRate): Tick {
  const fLen = ticksPerFrame(rate);
  const idx = rescale(ticks, 1, fLen);
  return asTick(idx * fLen);
}

export function sampleToTicks(sample: number, sampleRate: number): Tick {
  if (!SUPPORTED_SAMPLE_RATES.has(sampleRate) || TICKS_PER_SECOND % sampleRate !== 0) {
    throw new RangeError(`Unsupported audio sample rate ${sampleRate}`);
  }
  if (!Number.isSafeInteger(sample) || sample < 0) {
    throw new RangeError(`sample must be a non-negative safe integer, got ${sample}`);
  }
  return asTick(sample * (TICKS_PER_SECOND / sampleRate));
}

export function ticksToSample(ticks: Tick | TickLen, sampleRate: number): number {
  if (!SUPPORTED_SAMPLE_RATES.has(sampleRate) || TICKS_PER_SECOND % sampleRate !== 0) {
    throw new RangeError(`Unsupported audio sample rate ${sampleRate}`);
  }
  return rescale(ticks, 1, TICKS_PER_SECOND / sampleRate);
}

export function formatTimecode(ticks: Tick | TickLen, rate: FrameRate): string {
  const nominalFps = Math.max(1, Math.round(rate.num / rate.den));
  const totalFrames = Math.floor(ticks / ticksPerFrame(rate));
  const ff = totalFrames % nominalFps;
  const totalSecs = Math.floor(totalFrames / nominalFps);
  const ss = totalSecs % 60;
  const totalMins = Math.floor(totalSecs / 60);
  const mm = totalMins % 60;
  const hh = Math.floor(totalMins / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}:${pad(ff)}`;
}
