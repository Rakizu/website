// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import type { EffectDescriptor } from '@/lib/excat/effects/index';
import { renderDescriptorThumbnailToCtx, type CustomThumbPair } from '@/lib/excat/render/thumbnail-renderer';
import { THUMB_H, THUMB_W } from '@/lib/excat/render/thumbnail-scenes';
import { useDescriptorPoster } from '@/hooks/excat/useThumbnailPosterQueue';

interface ExcatEffectThumbBoxProps {
  readonly descriptor: EffectDescriptor;
  readonly tagLabel: string;
  readonly liveActive: boolean;
  readonly isTouchLayout?: boolean;
  readonly customKey?: string;
  readonly customPair?: CustomThumbPair | null;
  readonly onToggleLivePreview?: () => void;
  readonly onDoubleTapApply?: () => void;
}

export function ExcatEffectThumbBox({
  descriptor,
  tagLabel,
  liveActive,
  isTouchLayout,
  customKey = 'ref',
  customPair,
  onToggleLivePreview,
  onDoubleTapApply,
}: ExcatEffectThumbBoxProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (visible) return;
    const el = boxRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      const id = window.setTimeout(() => setVisible(true), 0);
      return () => window.clearTimeout(id);
    }
    const obs = new IntersectionObserver(
      (entries) => { if (entries.some((e) => e.isIntersecting)) { setVisible(true); obs.disconnect(); } },
      { rootMargin: '140px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visible]);

  const posterUrl = useDescriptorPoster(descriptor, visible, customKey, customPair);

  useEffect(() => {
    if (!liveActive) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const cycleMs = descriptor.category === 'transition' ? 1400 : 1600;
    const startMs = performance.now();
    let lastDraw = 0;
    let raf = 0;

    const step = (now: number) => {
      if (typeof document !== 'undefined' && document.hidden) { raf = requestAnimationFrame(step); return; }
      if (now - lastDraw >= 48 || lastDraw === 0) {
        lastDraw = now;
        const p01 = ((now - startMs) % cycleMs) / cycleMs;
        ctx.clearRect(0, 0, THUMB_W, THUMB_H);
        renderDescriptorThumbnailToCtx(ctx, descriptor, p01, customPair);
        if (progRef.current) progRef.current.style.width = `${Math.round(p01 * 100)}%`;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [liveActive, descriptor, customPair]);

  return (
    <div
      ref={boxRef}
      role={isTouchLayout ? 'button' : undefined}
      tabIndex={isTouchLayout ? 0 : undefined}
      aria-label={isTouchLayout ? `Preview ${descriptor.name}` : undefined}
      onClick={isTouchLayout ? (e) => { e.stopPropagation(); onToggleLivePreview?.(); } : undefined}
      onDoubleClick={onDoubleTapApply ? (e) => { e.stopPropagation(); onDoubleTapApply(); } : undefined}
      onKeyDown={isTouchLayout ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggleLivePreview?.(); } } : undefined}
      className="relative h-14 rounded bg-[#14151B] border border-white/10 overflow-hidden flex items-center justify-center cursor-pointer"
    >
      {posterUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={posterUrl} alt="" loading="lazy" className="w-full h-full object-cover select-none pointer-events-none" />
      ) : (
        <span className="text-[9px] font-mono text-white/60 uppercase tracking-wider">{tagLabel}</span>
      )}

      {liveActive && (
        <>
          <canvas ref={canvasRef} width={THUMB_W} height={THUMB_H} className="absolute inset-0 w-full h-full object-cover" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-black/50">
            <div ref={progRef} className="h-full bg-[#00D4DA]" style={{ width: '0%' }} />
          </div>
        </>
      )}

      <span className="pointer-events-none absolute top-1 left-1 px-1 py-0.5 rounded bg-black/65 text-[8px] font-mono font-bold text-[#E4E4E7] uppercase">
        {tagLabel}
      </span>

      {isTouchLayout && !liveActive && (
        <span className="pointer-events-none absolute bottom-1 right-1 w-4 h-4 rounded-full bg-black/65 text-white/90 inline-flex items-center justify-center">
          <Play className="w-2.5 h-2.5" aria-hidden="true" />
        </span>
      )}
    </div>
  );
}
