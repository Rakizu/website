// SPDX-License-Identifier: MIT

export interface ParticleRenderConfig {
  readonly effectId: string;
  readonly density: number;
  readonly speed: number;
  readonly particleSize: number;
  readonly windAngleDeg: number;
  readonly densityScale?: number;
}

function hashUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Deterministic PRNG 2D particle renderer (scrub-safe, driven strictly by frame timeSec). */
export function renderNatureParticlesCanvas2D(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  cfg: ParticleRenderConfig
): void {
  const density = Math.max(0, Math.min(100, cfg.density));
  const speedScale = Math.max(0.1, (cfg.speed / 50) * 1.0);
  const sizeBase = Math.max(1, (cfg.particleSize / 35) * (Math.min(w, h) * 0.008));
  const windRad = (Math.max(-45, Math.min(45, cfg.windAngleDeg)) * Math.PI) / 180;
  const scaleMul = Math.max(0.25, Math.min(2.0, cfg.densityScale ?? 1));
  const count = Math.round((density / 100) * 110 * scaleMul);
  if (count <= 0 && cfg.effectId !== 'vfx:fog' && cfg.effectId !== 'vfx:lightning') return;

  ctx.save();
  if (cfg.effectId === 'vfx:fog') {
    const grad = ctx.createLinearGradient(0, h * 0.35, 0, h);
    const drift = 0.08 * Math.sin(timeSec * speedScale);
    grad.addColorStop(0, 'rgba(215, 226, 240, 0)');
    grad.addColorStop(1, `rgba(215, 226, 240, ${Math.min(0.65, (density / 100) * (0.45 + drift))})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    return;
  }

  if (cfg.effectId === 'vfx:lightning') {
    const flashBucket = Math.floor(timeSec * 3 * speedScale);
    if (hashUnit(flashBucket + 19) > 0.72) {
      ctx.strokeStyle = 'rgba(220, 240, 255, 0.92)';
      ctx.lineWidth = Math.max(2, sizeBase * 0.9);
      ctx.beginPath();
      let lx = hashUnit(flashBucket) * w;
      let ly = 0;
      ctx.moveTo(lx, ly);
      for (let s = 1; s <= 6; s += 1) {
        lx += (hashUnit(flashBucket * 13 + s) - 0.5) * w * 0.14;
        ly = (s / 6) * h * 0.8;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  const vx = Math.sin(windRad) * 0.35 * speedScale;
  const vy = cfg.effectId === 'vfx:fire-sparks' ? -0.35 * speedScale : (cfg.effectId === 'vfx:rain' ? 1.45 : 0.38) * speedScale;

  for (let i = 0; i < count; i += 1) {
    const x0 = hashUnit(i * 3 + 1);
    const y0 = hashUnit(i * 7 + 2);
    const pScale = 0.55 + hashUnit(i * 11 + 3) * 0.95;
    let px = ((x0 + vx * timeSec * pScale) % 1 + 1) % 1;
    let py = ((y0 + vy * timeSec * pScale) % 1 + 1) % 1;
    if (cfg.effectId === 'vfx:fireflies') {
      px = ((x0 + Math.sin(timeSec * speedScale + i) * 0.04) % 1 + 1) % 1;
      py = ((y0 + Math.cos(timeSec * speedScale * 0.8 + i) * 0.04) % 1 + 1) % 1;
    }

    const sx = px * w;
    const sy = py * h;
    if (cfg.effectId === 'vfx:rain') {
      ctx.strokeStyle = 'rgba(186, 224, 255, 0.52)';
      ctx.lineWidth = Math.max(1, sizeBase * 0.35);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.sin(windRad) * 14, sy + Math.cos(windRad) * 18);
      ctx.stroke();
    } else if (cfg.effectId === 'vfx:fire-sparks' || cfg.effectId === 'vfx:fireflies') {
      ctx.fillStyle = cfg.effectId === 'vfx:fire-sparks' ? 'rgba(255, 162, 56, 0.88)' : 'rgba(232, 255, 128, 0.85)';
      ctx.beginPath();
      ctx.arc(sx, sy, sizeBase * pScale * 0.7, 0, Math.PI * 2);
      ctx.fill();
    } else if (cfg.effectId === 'vfx:cherry-petals') {
      ctx.fillStyle = 'rgba(255, 182, 208, 0.85)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, sizeBase * 1.2, sizeBase * 0.65, timeSec * 1.5 + i, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(sx, sy, sizeBase * pScale * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
