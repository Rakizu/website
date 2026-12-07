// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ticksToSeconds, type FrameRate, type Tick } from '@/lib/excat/core/ticks';
import type { ExcatDocument } from '@/lib/excat/core/types';
import { computeSequenceDuration } from '@/lib/excat/export/video-exporter';
import type { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { ExcatPlaybackClock, type PlaybackSnapshot } from '@/lib/excat/media/playback-clock';
import { renderFramePlanCanvas2D } from '@/lib/excat/render/canvas2d-compositor';
import { planFrame, type PlannedLayer } from '@/lib/excat/render/frame-planner';

export function useExcatTransport(
  doc: ExcatDocument,
  framePool: MediaFramePool,
  canvasRef: React.RefObject<HTMLCanvasElement | null>
) {
  const [store] = useState(() => {
    const clock = new ExcatPlaybackClock({ restingDelayMs: 180 });
    let cached: PlaybackSnapshot = clock.getSnapshot();
    const getStableSnapshot = (): PlaybackSnapshot => {
      const next = clock.getSnapshot();
      if (
        next.playing === cached.playing &&
        next.playhead === cached.playhead &&
        next.shuttleRate === cached.shuttleRate &&
        next.resting === cached.resting
      ) {
        return cached;
      }
      cached = next;
      return cached;
    };
    return { clock, getStableSnapshot };
  });

  const snap = useSyncExternalStore(
    store.clock.subscribe,
    store.getStableSnapshot,
    store.getStableSnapshot
  );
  const durationTicks = computeSequenceDuration(doc);
  const renderTokenRef = useRef(0);

  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const cur = store.clock.advance(durationTicks);
      if (cur.playing || !cur.resting) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    if (snap.playing || !snap.resting) {
      rafId = window.requestAnimationFrame(tick);
    }
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [store, durationTicks, snap.playing, snap.resting]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const plan = planFrame(doc, snap.playhead);
    if (canvas.width !== plan.width) canvas.width = plan.width;
    if (canvas.height !== plan.height) canvas.height = plan.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const myToken = ++renderTokenRef.current;
    const mode = snap.resting ? 'original' : 'proxy';
    void (async () => {
      const sources = new Map<string, CanvasImageSource>();
      for (const layer of plan.layers) {
        if (layer.kind === 'media' && layer.mediaId) {
          const img = await framePool.getFrame(layer.mediaId, ticksToSeconds(layer.sourceTime), mode);
          if (img) sources.set(layer.clipId, img);
        }
      }
      if (renderTokenRef.current !== myToken) return;
      renderFramePlanCanvas2D(ctx, plan, (layer: PlannedLayer) => sources.get(layer.clipId) ?? null);
    })();
  }, [canvasRef, doc, framePool, snap.playhead, snap.resting]);

  const play = useCallback(() => store.clock.play(), [store]);
  const pause = useCallback(() => store.clock.pause(), [store]);
  const toggle = useCallback(() => store.clock.toggle(), [store]);
  const seek = useCallback((at: Tick) => store.clock.seek(at), [store]);
  const stepFrame = useCallback((delta: number, rate: FrameRate) => store.clock.stepFrame(delta, rate), [store]);
  const shuttle = useCallback((dir: -1 | 0 | 1) => store.clock.shuttle(dir), [store]);

  return {
    ...snap,
    durationTicks,
    clock: store.clock,
    play,
    pause,
    toggle,
    seek,
    stepFrame,
    shuttle,
  };
}
