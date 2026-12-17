// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { TemporalEffectStateStore } from '@/lib/excat/ai/temporal-state';
import { getCoreExecutionProfile, recoverGovernorOnRest, subscribeTier } from '@/lib/excat/core/device-tier';
import { startMemoryPressureMonitor } from '@/lib/excat/core/memory-pressure';
import { ticksToSeconds, type FrameRate, type Tick } from '@/lib/excat/core/ticks';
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
import { buildDrawSignature, shouldSkipRedundantDraw } from '@/lib/excat/render/frame-skip-policy';
import { collectAllPlanMediaLayers } from '@/lib/excat/render/plan-media-collector';
import { clearSurfacePool } from '@/lib/excat/render/surface-pool';
import { excatWorkerPool } from '@/lib/excat/workers/worker-pool';
import { buildAdaptiveFramePlan, RenderTelemetryReporter, startLongTaskDownstepMonitor, tryAcquireSyncSources } from './transport-adaptive';
import { drawPlanToCanvas } from './transport-draw';
import { prewarmUpcomingTimelineWindow } from './transport-lookahead';
import { ExcatFramePacer } from './transport-pacer';
import { primeTransportPlayGesture } from './transport-play-prime';
import { AutoDownstepController, bindTransportLifecycleGuards, collectActiveMediaIds, collectActiveSequenceClipIds, prewarmSeekTargetAndLookahead } from './transport-scrub';

export type PreviewQualityMode = 'auto' | 'full' | 'half' | 'proxy';

export function useExcatTransport(
  doc: ExcatDocument, framePool: MediaFramePool, canvasRef: React.RefObject<HTMLCanvasElement | null>, pcmMap?: Map<string, Float32Array>, gpuCanvasRef?: React.RefObject<HTMLCanvasElement | null>
) {
  const [store] = useState(() => {
    const audio = new ExcatRealtimeAudioEngine();
    const clock = new ExcatPlaybackClock({ restingDelayMs: 180, audioTimeSecProvider: () => audio.getOutputTimestampSec() });
    const compositor = new ExcatCompositorBridge();
    const liveVideos = new LiveVideoPool();
    const temporalStore = new TemporalEffectStateStore();
    const pacer = new ExcatFramePacer();
    const downstep = new AutoDownstepController();
    const telemetry = new RenderTelemetryReporter();
    let cached: PlaybackSnapshot = clock.getSnapshot();
    const getStableSnapshot = (): PlaybackSnapshot => {
      const next = clock.getSnapshot();
      const match = next.playing === cached.playing && next.shuttleRate === cached.shuttleRate && next.resting === cached.resting;
      if (match && (next.playing || next.playhead === cached.playhead)) return cached;
      cached = next; return cached;
    };
    return { clock, audio, compositor, liveVideos, temporalStore, telemetry, pacer, downstep, getStableSnapshot };
  });

  const [previewQuality, setPreviewQualityState] = useState<PreviewQualityMode>('auto');
  const [gpuBackend, setGpuBackend] = useState<CompositorBackendKind>('canvas2d');
  const lastLookaheadMsRef = useRef(0);
  const renderStateRef = useRef({ busy: false, pending: null as Tick | null, seq: 0 });
  const renderKeyRef = useRef<{ doc: ExcatDocument; at: Tick; pq: PreviewQualityMode; resting: boolean } | null>(null);
  const lastDrawSigRef = useRef<string | null>(null);
  const setPreviewQuality = useCallback((mode: PreviewQualityMode) => { store.downstep.reset(); renderKeyRef.current = null; lastDrawSigRef.current = null; store.pacer.reset(); setPreviewQualityState(mode); }, [store]);
  const snap = useSyncExternalStore(store.clock.subscribe, store.getStableSnapshot, store.getStableSnapshot);
  const durationTicks = useMemo(() => computeSequenceDuration(doc), [doc]);
  const latestRef = useRef({ doc, framePool, previewQuality, snap, pcmMap });
  useEffect(() => { latestRef.current = { doc, framePool, previewQuality, snap, pcmMap }; });

  const renderAtPlayhead = useCallback(async (at: Tick) => {
    const state = renderStateRef.current; state.pending = at;
    if (state.busy) return;
    state.busy = true;
    try {
      while (state.pending !== null) {
        const target = state.pending; state.pending = null; const seqNo = ++state.seq; const tRender0 = performance.now();
        const { doc: curDoc, framePool: pool, previewQuality: pq, snap: curSnap } = latestRef.current;
        const scrubbing = store.clock.isScrubbing;
        const { plan, mode, capLongSide } = buildAdaptiveFramePlan(curDoc, target, pq, curSnap.playing || !curSnap.resting || scrubbing, curSnap.resting && !scrubbing, store.downstep.level);
        const seq = curDoc.sequences[curDoc.activeSequenceId]; const sources = new Map<string, CanvasImageSource>();
        const capArg = capLongSide > 0 ? capLongSide : undefined;
        const canPrefetch = !curSnap.playing || (getCoreExecutionProfile().tier !== 'low' && store.liveVideos.getSlotCount() === 0);
        for (const layer of collectAllPlanMediaLayers(plan)) {
          if (!layer.mediaId) continue;
          const clip = seq?.clips[layer.clipId]; const tSec = ticksToSeconds(layer.sourceTime); const useSeq = curSnap.playing && !clip?.reversed;
          const img = pool.peekFrame(layer.mediaId, tSec, mode, capArg) ?? await pool.getFrame(layer.mediaId, tSec, mode, { reversed: Boolean(clip?.reversed), maxLongSide: capArg, sequential: useSeq, scrub: scrubbing });
          if (img) sources.set(layer.clipId, img);
          if (useSeq && canPrefetch && curDoc.media[layer.mediaId]?.kind === 'video') pool.prefetchAhead(layer.mediaId, [tSec + 0.04, tSec + 0.08], mode, capArg);
        }
        if (seqNo === state.seq) { lastDrawSigRef.current = null; drawPlanToCanvas(store, canvasRef.current, curDoc, target, plan, sources, tRender0, capLongSide, gpuCanvasRef?.current ?? null); }
      }
    } finally { state.busy = false; }
  }, [canvasRef, gpuCanvasRef, store]);

  const requestRender = useCallback((at: Tick, force = false) => {
    const { doc: curDoc, previewQuality: pq, snap: curSnap } = latestRef.current;
    const prev = renderKeyRef.current;
    if (prev && prev.doc !== curDoc) lastDrawSigRef.current = null;
    if (!force && prev && prev.doc === curDoc && prev.at === at && prev.pq === pq && prev.resting === curSnap.resting) return;
    renderKeyRef.current = { doc: curDoc, at, pq, resting: curSnap.resting };
    void renderAtPlayhead(at);
  }, [renderAtPlayhead]);

  const tryRenderSync = useCallback((at: Tick, shuttleRate: number): 'drawn' | 'warming' | 'fallback' => {
    const { doc: curDoc, framePool: pool, previewQuality: pq, snap: curSnap } = latestRef.current;
    const seq = curDoc.sequences[curDoc.activeSequenceId]; const nowMs = performance.now();
    if (!store.pacer.shouldRenderTick(nowMs, at, seq?.frame.rate ?? { num: 30, den: 1 }, getCoreExecutionProfile(), curSnap.playing)) return 'drawn';
    if (nowMs - lastLookaheadMsRef.current >= 250) { lastLookaheadMsRef.current = nowMs; prewarmUpcomingTimelineWindow(curDoc, at, pool, store.liveVideos, pq !== 'full'); }
    const tRender0 = performance.now();
    const { plan, mode, capLongSide } = buildAdaptiveFramePlan(curDoc, at, pq, curSnap.playing || !curSnap.resting, curSnap.resting, store.downstep.level);
    const res = tryAcquireSyncSources(curDoc, plan, mode, capLongSide, shuttleRate, pool, store.liveVideos);
    if (res.status === 'warming') { if (store.pacer.shouldHoldWarmingFrame(36)) return 'warming'; if (!renderStateRef.current.busy) requestRender(at, true); return 'fallback'; }
    if (res.status !== 'ready') return res.status;
    const drawSig = buildDrawSignature({ plan, capLongSide, getFrameToken: (id) => store.liveVideos.getFrameToken(id) });
    if (shouldSkipRedundantDraw(lastDrawSigRef.current, drawSig)) return 'drawn';
    lastDrawSigRef.current = drawSig; renderStateRef.current.seq += 1; renderKeyRef.current = { doc: curDoc, at, pq, resting: curSnap.resting };
    drawPlanToCanvas(store, canvasRef.current, curDoc, at, plan, res.sources, tRender0, capLongSide, gpuCanvasRef?.current ?? null);
    return 'drawn';
  }, [canvasRef, gpuCanvasRef, requestRender, store]);

  useEffect(() => {
    void excatHardwareChannel.probe(); store.compositor.setBackendListener(setGpuBackend); void store.compositor.ensureInitialized().then(setGpuBackend);
    let lastTierSig = '';
    const syncTierProfile = () => {
      const p = getCoreExecutionProfile(); const sig = `${p.tier}:${p.shaderLod}:${p.internalScale}:${p.targetFps}:${p.warmWorkerCount}`;
      if (sig === lastTierSig) return;
      lastTierSig = sig; store.clock.setFrameBudgetMs(1000 / Math.max(30, p.targetFps));
      excatWorkerPool.syncProfile(p); if (typeof Worker !== 'undefined') excatWorkerPool.prewarm(1);
      store.downstep.reset(); renderKeyRef.current = null; lastDrawSigRef.current = null; store.pacer.reset();
      if (!latestRef.current.snap.playing) requestRender(store.clock.getPlayheadNow(), true);
    };
    syncTierProfile();
    const unsubTier = subscribeTier(syncTierProfile);
    const stopMem = startMemoryPressureMonitor((lvl) => { latestRef.current.framePool.trimCache(lvl === 'critical' ? 0.25 : 0.5); if (lvl === 'critical') clearSurfacePool(); });
    const stopLong = startLongTaskDownstepMonitor(() => { if (latestRef.current.snap.playing && store.downstep.stepDown()) store.pacer.reset(); });
    const stopVis = bindTransportLifecycleGuards({ clock: store.clock, liveVideos: store.liveVideos, telemetry: store.telemetry, downstep: store.downstep, onWakeRender: (at) => requestRender(at, true) });
    return () => { unsubTier(); stopLong(); stopMem(); stopVis(); store.clock.dispose(); store.liveVideos.dispose(); store.audio.dispose(); store.compositor.dispose(); };
  }, [store, requestRender]);

  useEffect(() => {
    store.telemetry.reset();
    const active = snap.playing || !snap.resting;
    if (active) excatIoScheduler.pauseBackground(); else excatIoScheduler.resumeBackground();
    excatWorkerPool.setPlaybackActive(active);
    if (!snap.playing) store.liveVideos.pauseAll();
    if (snap.resting) { if (store.downstep.recoverOnRest() || recoverGovernorOnRest()) store.pacer.reset(); prewarmSeekTargetAndLookahead(doc, store.clock.getPlayheadNow(), framePool, store.liveVideos, previewQuality !== 'full'); }
  }, [snap.playing, snap.resting, doc, framePool, previewQuality, store]);

  useEffect(() => { store.liveVideos.pruneToClips(collectActiveSequenceClipIds(doc)); framePool.pruneToMediaIds(collectActiveMediaIds(doc)); if (!latestRef.current.snap.playing && !store.clock.isScrubbing) prewarmSeekTargetAndLookahead(doc, store.clock.getPlayheadNow(), framePool, store.liveVideos, latestRef.current.previewQuality !== 'full'); }, [doc, framePool, store]);

  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const cur = store.clock.advance(durationTicks, false);
      const scrub = store.clock.transient.consumePendingScrub(); const target = scrub ?? cur.playhead;
      const syncRes = cur.playing && cur.shuttleRate > 0 && !scrub && !store.clock.isScrubbing ? tryRenderSync(target, cur.shuttleRate) : 'fallback';
      if (syncRes === 'fallback') requestRender(target, Boolean(scrub));
      if (cur.playing || !cur.resting || store.clock.isScrubbing) rafId = window.requestAnimationFrame(tick);
    };
    if (snap.playing || !snap.resting) rafId = window.requestAnimationFrame(tick);
    return () => { if (rafId) window.cancelAnimationFrame(rafId); };
  }, [store, durationTicks, snap.playing, snap.resting, tryRenderSync, requestRender]);

  useEffect(() => { if (!store.clock.isScrubbing && !snap.playing) requestRender(store.clock.getPlayheadNow()); }, [doc, previewQuality, snap.playing, snap.resting, snap.playhead, requestRender, store]);
  useEffect(() => { if (pcmMap) store.audio.sync(doc, ticksToSeconds(store.clock.getPlayheadNow()), snap.playing, snap.shuttleRate, pcmMap); }, [store, doc, snap.playhead, snap.playing, snap.shuttleRate, pcmMap]);
  const readStereoLevels = useCallback(() => store.audio.readStereoLevels(), [store]);
  const getPlayhead = useCallback(() => store.clock.getPlayheadNow(), [store]);
  const subscribePlayhead = useCallback((fn: TransientPlayheadListener) => store.clock.transient.subscribePlayhead(fn), [store]);
  const primeOnPlay = useCallback(() => {
    const c = latestRef.current;
    primeTransportPlayGesture({ doc: c.doc, playhead: store.clock.getPlayheadNow(), shuttleRate: store.clock.getSnapshot().shuttleRate, framePool: c.framePool, liveVideos: store.liveVideos, audio: store.audio, preferProxy: c.previewQuality !== 'full', pcmMap: c.pcmMap, clock: store.clock, renderStateRef, lastDrawSigRef });
  }, [store]);
  const play = useCallback(() => { store.clock.play(); primeOnPlay(); }, [store, primeOnPlay]);
  const pause = useCallback(() => store.clock.pause(), [store]);
  const toggle = useCallback(() => { const wasPlaying = store.clock.getSnapshot().playing; store.clock.toggle(); if (!wasPlaying) primeOnPlay(); }, [store, primeOnPlay]);
  const seek = useCallback((at: Tick) => { lastDrawSigRef.current = null; store.clock.seek(at, store.clock.getSnapshot().playing); if (!store.clock.getSnapshot().playing) prewarmSeekTargetAndLookahead(latestRef.current.doc, at, latestRef.current.framePool, store.liveVideos, latestRef.current.previewQuality !== 'full'); requestRender(at, true); }, [store, requestRender]);
  const beginScrub = useCallback((at: Tick) => { lastDrawSigRef.current = null; store.clock.beginScrub(at); requestRender(at, true); }, [store, requestRender]);
  const scrubTo = useCallback((at: Tick) => { lastDrawSigRef.current = null; store.clock.scrubTo(at); }, [store]);
  const endScrub = useCallback((at?: Tick) => { lastDrawSigRef.current = null; store.clock.endScrub(at); const cur = store.clock.getPlayheadNow(); prewarmSeekTargetAndLookahead(latestRef.current.doc, cur, latestRef.current.framePool, store.liveVideos, latestRef.current.previewQuality !== 'full'); requestRender(cur, true); }, [store, requestRender]);
  const stepFrame = useCallback((delta: number, rate: FrameRate) => store.clock.stepFrame(delta, rate), [store]);
  const shuttle = useCallback((dir: -1 | 0 | 1) => store.clock.shuttle(dir), [store]);
  return { ...snap, durationTicks, readStereoLevels, previewQuality, setPreviewQuality, gpuBackend, clock: store.clock, transient: store.clock.transient, getPlayhead, subscribePlayhead, play, pause, toggle, seek, beginScrub, scrubTo, endScrub, stepFrame, shuttle };
}
