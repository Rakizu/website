// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ticksToSeconds, type FrameRate, type Tick } from '@/lib/excat/core/ticks';
import type { ExcatDocument } from '@/lib/excat/core/types';
import { computeSequenceDuration } from '@/lib/excat/export/video-exporter';
import type { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { ExcatPlaybackClock, type PlaybackSnapshot } from '@/lib/excat/media/playback-clock';
import { ExcatRealtimeAudioEngine, type StereoLevels } from '@/lib/excat/media/realtime-audio';
import type { TransientPlayheadListener } from '@/lib/excat/media/transient-store';
import { ExcatCompositorBridge, type CompositorBackendKind } from '@/lib/excat/render/compositor-bridge';
import { planFrame, type PlannedLayer } from '@/lib/excat/render/frame-planner';

export type PreviewQualityMode = 'auto' | 'full' | 'half' | 'proxy';

export function useExcatTransport(
  doc: ExcatDocument,
  framePool: MediaFramePool,
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  pcmMap?: Map<string, Float32Array>
) {
  const [store] = useState(() => {
    const audio = new ExcatRealtimeAudioEngine();
    const clock = new ExcatPlaybackClock({ restingDelayMs: 180, audioTimeSecProvider: () => audio.getOutputTimestampSec() });
    const compositor = new ExcatCompositorBridge();
    let cached: PlaybackSnapshot = clock.getSnapshot();
    const getStableSnapshot = (): PlaybackSnapshot => {
      const next = clock.getSnapshot();
      // Compare discrete state + playhead ONLY when paused/resting to keep 60fps playback zero-rerender.
      const discreteMatch = next.playing === cached.playing && next.shuttleRate === cached.shuttleRate && next.resting === cached.resting;
      if (discreteMatch && (next.playing || next.playhead === cached.playhead)) return cached;
      cached = next;
      return cached;
    };
    return { clock, audio, compositor, getStableSnapshot };
  });

  const [stereoLevels, setStereoLevels] = useState<StereoLevels>({ leftNorm: 0, rightNorm: 0 });
  const [previewQuality, setPreviewQuality] = useState<PreviewQualityMode>('auto');
  const [gpuBackend, setGpuBackend] = useState<CompositorBackendKind>('canvas2d');

  const snap = useSyncExternalStore(store.clock.subscribe, store.getStableSnapshot, store.getStableSnapshot);
  const durationTicks = computeSequenceDuration(doc);
  const latestRef = useRef({ doc, framePool, previewQuality, snap });
  useEffect(() => { latestRef.current = { doc, framePool, previewQuality, snap }; });

  const renderStateRef = useRef({ busy: false, pending: null as Tick | null });

  const renderAtPlayhead = useCallback(async (at: Tick) => {
    const state = renderStateRef.current;
    state.pending = at;
    if (state.busy) return;
    state.busy = true;
    try {
      while (state.pending !== null) {
        const target = state.pending;
        state.pending = null;
        const canvas = canvasRef.current;
        if (!canvas) continue;
        const { doc: curDoc, framePool: pool, previewQuality: pq, snap: curSnap } = latestRef.current;
        const rawPlan = planFrame(curDoc, target);
        const scale = pq === 'half' ? 0.5 : 1;
        const plan = { ...rawPlan, width: Math.max(160, Math.round(rawPlan.width * scale)), height: Math.max(90, Math.round(rawPlan.height * scale)) };
        if (canvas.width !== plan.width) canvas.width = plan.width;
        if (canvas.height !== plan.height) canvas.height = plan.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        const mode = pq === 'full' ? 'original' : pq === 'proxy' ? 'proxy' : curSnap.resting ? 'original' : 'proxy';
        const seq = curDoc.sequences[curDoc.activeSequenceId];
        const sources = new Map<string, CanvasImageSource>();
        for (const layer of plan.layers) {
          if (layer.kind === 'media' && layer.mediaId) {
            const clip = seq?.clips[layer.clipId];
            const tSec = ticksToSeconds(layer.sourceTime);
            const img = await pool.getFrame(layer.mediaId, tSec, mode, { reversed: Boolean(clip?.reversed) });
            if (img) sources.set(layer.clipId, img);
            if (curSnap.playing) pool.prefetchAhead(layer.mediaId, [tSec + 0.04, tSec + 0.08, tSec + 0.12], mode);
          }
        }
        store.compositor.render(ctx, plan, (layer: PlannedLayer) => sources.get(layer.clipId) ?? null);
      }
    } finally {
      state.busy = false;
    }
  }, [canvasRef, store]);

  useEffect(() => {
    void store.compositor.ensureInitialized().then(setGpuBackend);
    return () => {
      store.audio.dispose();
      store.compositor.dispose();
    };
  }, [store]);

  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const cur = store.clock.advance(durationTicks, false);
      const scrub = store.clock.transient.consumePendingScrub();
      void renderAtPlayhead(scrub ?? cur.playhead);
      if (cur.playing || !cur.resting) rafId = window.requestAnimationFrame(tick);
    };
    if (snap.playing || !snap.resting) rafId = window.requestAnimationFrame(tick);
    return () => { if (rafId) window.cancelAnimationFrame(rafId); };
  }, [store, durationTicks, snap.playing, snap.resting, renderAtPlayhead]);

  useEffect(() => {
    void renderAtPlayhead(store.clock.getPlayheadNow());
  }, [doc, previewQuality, snap.resting, snap.playhead, renderAtPlayhead, store]);

  useEffect(() => {
    if (pcmMap) store.audio.sync(doc, ticksToSeconds(store.clock.getPlayheadNow()), snap.playing, snap.shuttleRate, pcmMap);
  }, [store, doc, snap.playhead, snap.playing, snap.shuttleRate, pcmMap]);

  useEffect(() => {
    if (!snap.playing) return;
    const id = window.setInterval(() => setStereoLevels(store.audio.readStereoLevels()), 70);
    return () => { window.clearInterval(id); setStereoLevels({ leftNorm: 0, rightNorm: 0 }); };
  }, [store, snap.playing]);

  const getPlayhead = useCallback(() => store.clock.getPlayheadNow(), [store]);
  const subscribePlayhead = useCallback((fn: TransientPlayheadListener) => store.clock.transient.subscribePlayhead(fn), [store]);
  const play = useCallback(() => store.clock.play(), [store]);
  const pause = useCallback(() => store.clock.pause(), [store]);
  const toggle = useCallback(() => store.clock.toggle(), [store]);
  const seek = useCallback((at: Tick) => {
    store.clock.seek(at, store.clock.getSnapshot().playing);
    void renderAtPlayhead(at);
  }, [store, renderAtPlayhead]);
  const stepFrame = useCallback((delta: number, rate: FrameRate) => store.clock.stepFrame(delta, rate), [store]);
  const shuttle = useCallback((dir: -1 | 0 | 1) => store.clock.shuttle(dir), [store]);

  return {
    ...snap,
    durationTicks,
    stereoLevels,
    previewQuality,
    setPreviewQuality,
    gpuBackend,
    clock: store.clock,
    transient: store.clock.transient,
    getPlayhead,
    subscribePlayhead,
    play,
    pause,
    toggle,
    seek,
    stepFrame,
    shuttle,
  };
}
