// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useRef } from 'react';
import { applyColorEffectsToRgba, applyStylizeEffectsToRgba, evaluateClipMotion, resolveEffectParams, type EffectDescriptor } from '@/lib/excat/effects/index';

interface ExcatEffectHoverCanvasProps {
  readonly descriptor: EffectDescriptor;
  readonly active: boolean;
}

function paintSampleScene(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const sky = ctx.createLinearGradient(0, 0, w, h);
  sky.addColorStop(0, '#1B45B4');
  sky.addColorStop(0.55, '#0EA5E9');
  sky.addColorStop(1, '#C79A45');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(w * 0.76, h * 0.28, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(w * 0.34, h * 0.52, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(w * 0.24, h * 0.65, w * 0.2, h * 0.35);
}

export function ExcatEffectHoverCanvas({ descriptor, active }: ExcatEffectHoverCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 120, h = 68;
    const resolved = { instanceId: 'prev', effectId: descriptor.id, category: descriptor.category, params: resolveEffectParams(descriptor, {}) };
    const startMs = performance.now();

    const drawFrame = () => {
      const tSec = ((performance.now() - startMs) / 1000) % 1.4;
      ctx.save();
      ctx.clearRect(0, 0, w, h);
      if (descriptor.category === 'transition' || descriptor.category === 'animation') {
        const mod = evaluateClipMotion(tSec, 1.4, [resolved]);
        ctx.globalAlpha = Math.max(0.08, mod.opacityMul);
        if (mod.wipeLeft > 0) {
          ctx.beginPath();
          ctx.rect(w * Math.min(1, mod.wipeLeft), 0, w, h);
          ctx.clip();
        }
        ctx.translate(w * (0.5 + mod.dx), h * (0.5 + mod.dy));
        ctx.rotate((mod.rotationDelta * Math.PI) / 180);
        ctx.scale(mod.scaleMul, mod.scaleMul);
        ctx.translate(-w * 0.5, -h * 0.5);
        paintSampleScene(ctx, w, h);
        if (mod.dipColor && mod.dipAmount > 0.01) {
          ctx.fillStyle = mod.dipColor;
          ctx.globalAlpha = Math.min(1, mod.dipAmount);
          ctx.fillRect(0, 0, w, h);
        }
      } else {
        paintSampleScene(ctx, w, h);
        const img = ctx.getImageData(0, 0, w, h);
        if (descriptor.category === 'color' || descriptor.category === 'lut') applyColorEffectsToRgba(img.data, w, h, [resolved]);
        else applyStylizeEffectsToRgba(img.data, w, h, [{ ...resolved, params: { ...resolved.params, _timeSec: tSec } }]);
        ctx.putImageData(img, 0, 0);
      }
      ctx.restore();
    };

    drawFrame();
    const id = window.setInterval(drawFrame, 66);
    return () => window.clearInterval(id);
  }, [active, descriptor]);

  if (!active) return null;
  return <canvas ref={canvasRef} width={120} height={68} className="absolute inset-0 w-full h-full object-cover rounded" />;
}
