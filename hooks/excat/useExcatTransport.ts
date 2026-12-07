// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ticksToSeconds, type FrameRate, type Tick } from '@/lib/excat/core/ticks';
import type { ExcatDocument } from '@/lib/excat/core/types';
import { computeSequenceDuration } from '@/lib/excat/export/video-exporter';
import type { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { ExcatPlaybackClock, type PlaybackSnapshot } from '@/lib/excat/media/playback-clock';
import { ExcatRealtimeAudioEngine, type StereoLevels } from '@/lib/excat/media/realtime-audio';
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
    const clock = new ExcatPlaybackClock({ restingDelayMs: 180 });
    const audio = new ExcatRealtimeAudioEngine();
    const compositor = new ExcatCompositorBridge();
    let cached: PlaybackSnapshot = clock.getSnapshot();
    const getStableSnapshot = (): PlaybackSnapshot => {
      const next = clock.getSnapshot();
      if (next.playing === cached.playing && next.playhead === cached.playhead && next.shuttleRate === cached.shuttleRate && next.resting === cached.resting) {
        return cached;
      }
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
  const renderTokenRef = useRef(0);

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
      const cur = store.clock.advance(durationTicks);
      if (cur.playing || !cur.resting) rafId = window.requestAnimationFrame(tick);
    };
    if (snap.playing || !snap.resting) rafId = window.requestAnimationFrame(tick);
    return () => { if (rafId) window.cancelAnimationFrame(rafId); };
  }, [store, durationTicks, snap.playing, snap.resting]);

  useEffect(() => {
    if (pcmMap) store.audio.sync(doc, ticksToSeconds(snap.playhead), snap.playing, snap.shuttleRate, pcmMap);
  }, [store, doc, snap.playhead, snap.playing, snap.shuttleRate, pcmMap]);

  useEffect(() => {
    if (!snap.playing) return;
    const id = window.setInterval(() => setStereoLevels(store.audio.readStereoLevels()), 70);
    return () => { window.clearInterval(id); setStereoLevels({ leftNorm: 0, rightNorm: 0 }); };
  }, [store, snap.playing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rawPlan = planFrame(doc, snap.playhead);
    const scale = previewQuality === 'half' ? 0.5 : 1;
    const plan = { ...rawPlan, width: Math.max(160, Math.round(rawPlan.width * scale)), height: Math.max(90, Math.round(rawPlan.height * scale)) };
    if (canvas.width !== plan.width) canvas.width = plan.width;
    if (canvas.height !== plan.height) canvas.height = plan.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const myToken = ++renderTokenRef.current;
    const mode = previewQuality === 'full' ? 'original' : previewQuality === 'proxy' ? 'proxy' : snap.resting ? 'original' : 'proxy';
    void (async () => {
      const seq = doc.sequences[doc.activeSequenceId];
      const sources = new Map<string, CanvasImageSource>();
      for (const layer of plan.layers) {
        if (layer.kind === 'media' && layer.mediaId) {
          const clip = seq?.clips[layer.clipId];
          const tSec = ticksToSeconds(layer.sourceTime);
          const img = await framePool.getFrame(layer.mediaId, tSec, mode, { reversed: Boolean(clip?.reversed) });
          if (img) sources.set(layer.clipId, img);
          if (snap.playing) {
            framePool.prefetchAhead(layer.mediaId, [tSec + 0.04, tSec + 0.08, tSec + 0.12], mode);
          }
        }
      }
      if (renderTokenRef.current !== myToken) return;
      store.compositor.render(ctx, plan, (layer: PlannedLayer) => sources.get(layer.clipId) ?? null);
    })();
  }, [store, canvasRef, doc, framePool, snap.playhead, snap.playing, snap.resting, previewQuality]);

  const play = useCallback(() => store.clock.play(), [store]);
  const pause = useCallback(() => store.clock.pause(), [store]);
  const toggle = useCallback(() => store.clock.toggle(), [store]);
  const seek = useCallback((at: Tick) => store.clock.seek(at), [store]);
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
    play,
    pause,
    toggle,
    seek,
    stepFrame,
    shuttle,
  };
}
