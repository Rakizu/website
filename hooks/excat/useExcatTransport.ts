// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { TemporalEffectStateStore } from '@/lib/excat/ai/temporal-state';
import { startMemoryPressureMonitor } from '@/lib/excat/core/memory-pressure';
import { ticksToFrame, ticksToSeconds, type FrameRate, type Tick } from '@/lib/excat/core/ticks';
import type { ExcatDocument } from '@/lib/excat/core/types';
import { computeSequenceDuration } from '@/lib/excat/export/video-exporter';
import { excatHardwareChannel } from '@/lib/excat/host/hardware-channel';
import { excatIoScheduler } from '@/lib/excat/host/io-scheduler';
import type { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { LiveVideoPool } from '@/lib/excat/media/live-video-pool';
import { ExcatPlaybackClock, type PlaybackSnapshot } from '@/lib/excat/media/playback-clock';
import { ExcatRealtimeAudioEngine } from '@/lib/excat/media/realtime-audio';
import type { TransientPlayheadListener } from '@/lib/excat/media/transient-store';
import { ExcatCompositorBridge, type CompositorBackendKind } from '@/lib/excat/render/compositor-bridge';
import type { PlannedLayer } from '@/lib/excat/render/frame-planner';
import { clearSurfacePool } from '@/lib/excat/render/surface-pool';
import {
  buildAdaptiveFramePlan, prewarmActiveVideoLayers, RenderTelemetryReporter,
  startLongTaskDownstepMonitor, stepDownQualityMode, tryAcquireSyncSources,
} from './transport-adaptive';

export type PreviewQualityMode = 'auto' | 'full' | 'half' | 'proxy';

export function useExcatTransport(
  doc: ExcatDocument, framePool: MediaFramePool, canvasRef: React.RefObject<HTMLCanvasElement | null>, pcmMap?: Map<string, Float32Array>
) {
  const [store] = useState(() => {
    const audio = new ExcatRealtimeAudioEngine();
    const clock = new ExcatPlaybackClock({ restingDelayMs: 180, audioTimeSecProvider: () => audio.getOutputTimestampSec() });
    const compositor = new ExcatCompositorBridge();
    const liveVideos = new LiveVideoPool();
    const temporalStore = new TemporalEffectStateStore();
    const telemetry = new RenderTelemetryReporter();
    let cached: PlaybackSnapshot = clock.getSnapshot();
    const getStableSnapshot = (): PlaybackSnapshot => {
      const next = clock.getSnapshot();
      const discreteMatch = next.playing === cached.playing && next.shuttleRate === cached.shuttleRate && next.resting === cached.resting;
      if (discreteMatch && (next.playing || next.playhead === cached.playhead)) return cached;
      cached = next;
      return cached;
    };
    return { clock, audio, compositor, liveVideos, temporalStore, telemetry, getStableSnapshot };
  });

  const [previewQuality, setPreviewQualityState] = useState<PreviewQualityMode>('auto');
  const [gpuBackend, setGpuBackend] = useState<CompositorBackendKind>('canvas2d');
  const autoDownstepRef = useRef(0);
  const setPreviewQuality = useCallback((mode: PreviewQualityMode) => { autoDownstepRef.current = 0; setPreviewQualityState(mode); }, []);

  const snap = useSyncExternalStore(store.clock.subscribe, store.getStableSnapshot, store.getStableSnapshot);
  const durationTicks = computeSequenceDuration(doc);
  const latestRef = useRef({ doc, framePool, previewQuality, snap });
  useEffect(() => { latestRef.current = { doc, framePool, previewQuality, snap }; });

  const renderStateRef = useRef({ busy: false, pending: null as Tick | null, seq: 0 });

  const drawPlanToCanvas = useCallback((
    curDoc: ExcatDocument, target: Tick, plan: ReturnType<typeof buildAdaptiveFramePlan>['plan'], sources: Map<string, CanvasImageSource>, tRender0: number
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width !== plan.width) canvas.width = plan.width;
    if (canvas.height !== plan.height) canvas.height = plan.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const seq = curDoc.sequences[curDoc.activeSequenceId];
    const frameIndex = seq ? ticksToFrame(target, seq.frame.rate) : 0;
    store.compositor.render(ctx, plan, (layer: PlannedLayer) => sources.get(layer.clipId) ?? null, { temporalStore: store.temporalStore, frameIndex });
    store.telemetry.recordFrame(performance.now() - tRender0, Math.max(plan.width, plan.height), store.clock.getDroppedFrameCount());
  }, [canvasRef, store]);

  const tryRenderSync = useCallback((at: Tick, shuttleRate: number): 'drawn' | 'warming' | 'fallback' => {
    const { doc: curDoc, framePool: pool, previewQuality: pq, snap: curSnap } = latestRef.current;
    const tRender0 = performance.now();
    const { plan, mode, capLongSide } = buildAdaptiveFramePlan(curDoc, at, pq, curSnap.playing, curSnap.resting, autoDownstepRef.current);
    const res = tryAcquireSyncSources(curDoc, plan, mode, capLongSide, shuttleRate, pool, store.liveVideos);
    if (res.status !== 'ready') return res.status;
    renderStateRef.current.seq += 1;
    drawPlanToCanvas(curDoc, at, plan, res.sources, tRender0);
    return 'drawn';
  }, [drawPlanToCanvas, store.liveVideos]);

  const renderAtPlayhead = useCallback(async (at: Tick) => {
    const state = renderStateRef.current;
    state.pending = at;
    if (state.busy) return;
    state.busy = true;
    try {
      while (state.pending !== null) {
        const target = state.pending;
        state.pending = null;
        const seqNo = ++state.seq;
        const tRender0 = performance.now();
        const { doc: curDoc, framePool: pool, previewQuality: pq, snap: curSnap } = latestRef.current;
        const { plan, mode, capLongSide } = buildAdaptiveFramePlan(curDoc, target, pq, curSnap.playing, curSnap.resting, autoDownstepRef.current);
        const seq = curDoc.sequences[curDoc.activeSequenceId];
        const sources = new Map<string, CanvasImageSource>();
        const capArg = capLongSide > 0 ? capLongSide : undefined;
        for (const layer of plan.layers) {
          if (layer.kind === 'media' && layer.mediaId) {
            const clip = seq?.clips[layer.clipId];
            const tSec = ticksToSeconds(layer.sourceTime);
            const useSeq = curSnap.playing && !clip?.reversed;
            const img = await pool.getFrame(layer.mediaId, tSec, mode, { reversed: Boolean(clip?.reversed), maxLongSide: capArg, sequential: useSeq });
            if (img) sources.set(layer.clipId, img);
            if (useSeq && curDoc.media[layer.mediaId]?.kind === 'video') pool.prefetchAhead(layer.mediaId, [tSec + 0.04, tSec + 0.08], mode, capArg);
          }
        }
        if (seqNo === state.seq) drawPlanToCanvas(curDoc, target, plan, sources, tRender0);
      }
    } finally { state.busy = false; }
  }, [drawPlanToCanvas]);

  useEffect(() => {
    void excatHardwareChannel.probe();
    void store.compositor.ensureInitialized().then(setGpuBackend);
    const stopMem = startMemoryPressureMonitor((lvl) => {
      latestRef.current.framePool.trimCache(lvl === 'critical' ? 0.25 : 0.5);
      if (lvl === 'critical') clearSurfacePool();
    });
    const stopLong = startLongTaskDownstepMonitor(() => {
      autoDownstepRef.current = Math.min(2, autoDownstepRef.current + 1);
      setPreviewQualityState((cur) => stepDownQualityMode(cur));
    });
    return () => { stopLong(); stopMem(); store.liveVideos.dispose(); store.audio.dispose(); store.compositor.dispose(); };
  }, [store]);

  useEffect(() => {
    if (snap.playing || !snap.resting) excatIoScheduler.pauseBackground();
    else excatIoScheduler.resumeBackground();
    if (!snap.playing) store.liveVideos.pauseAll();
    if (snap.resting) prewarmActiveVideoLayers(doc, store.clock.getPlayheadNow(), framePool, store.liveVideos);
  }, [snap.playing, snap.resting, doc, framePool, store]);

  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const cur = store.clock.advance(durationTicks, false);
      const scrub = store.clock.transient.consumePendingScrub();
      const target = scrub ?? cur.playhead;
      const syncRes = cur.playing && cur.shuttleRate > 0 && !scrub ? tryRenderSync(target, cur.shuttleRate) : 'fallback';
      if (syncRes === 'fallback') {
        void renderAtPlayhead(target);
      }
      if (cur.playing || !cur.resting) rafId = window.requestAnimationFrame(tick);
    };
    if (snap.playing || !snap.resting) rafId = window.requestAnimationFrame(tick);
    return () => { if (rafId) window.cancelAnimationFrame(rafId); };
  }, [store, durationTicks, snap.playing, snap.resting, tryRenderSync, renderAtPlayhead]);

  useEffect(() => { void renderAtPlayhead(store.clock.getPlayheadNow()); }, [doc, previewQuality, snap.resting, snap.playhead, renderAtPlayhead, store]);
  useEffect(() => { if (pcmMap) store.audio.sync(doc, ticksToSeconds(store.clock.getPlayheadNow()), snap.playing, snap.shuttleRate, pcmMap); }, [store, doc, snap.playhead, snap.playing, snap.shuttleRate, pcmMap]);
  const readStereoLevels = useCallback(() => store.audio.readStereoLevels(), [store]);
  const getPlayhead = useCallback(() => store.clock.getPlayheadNow(), [store]);
  const subscribePlayhead = useCallback((fn: TransientPlayheadListener) => store.clock.transient.subscribePlayhead(fn), [store]);
  const play = useCallback(() => store.clock.play(), [store]);
  const pause = useCallback(() => store.clock.pause(), [store]);
  const toggle = useCallback(() => store.clock.toggle(), [store]);
  const seek = useCallback((at: Tick) => { store.clock.seek(at, store.clock.getSnapshot().playing); void renderAtPlayhead(at); }, [store, renderAtPlayhead]);
  const stepFrame = useCallback((delta: number, rate: FrameRate) => store.clock.stepFrame(delta, rate), [store]);
  const shuttle = useCallback((dir: -1 | 0 | 1) => store.clock.shuttle(dir), [store]);

  return {
    ...snap, durationTicks, readStereoLevels, previewQuality, setPreviewQuality, gpuBackend,
    clock: store.clock, transient: store.clock.transient, getPlayhead, subscribePlayhead, play, pause, toggle, seek, stepFrame, shuttle,
  };
}
