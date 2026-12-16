// SPDX-License-Identifier: MIT

export function playPcmPreview(pcm: Float32Array, sampleRate = 48_000): void {
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined' || pcm.length === 0) return;
  const ctx = new AudioContext();
  const buf = ctx.createBuffer(1, pcm.length, sampleRate);
  buf.copyToChannel(new Float32Array(pcm), 0);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  src.onended = () => { void ctx.close().catch(() => undefined); };
  src.start();
}
