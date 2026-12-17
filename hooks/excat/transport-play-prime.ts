// SPDX-License-Identifier: MIT
'use client';

import { sampleSpeedAt } from '@/lib/excat/core/keyframes';
import { ticksToSeconds, type Tick } from '@/lib/excat/core/ticks';
import type { ExcatDocument } from '@/lib/excat/core/types';
import type { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import type { LiveVideoPool } from '@/lib/excat/media/live-video-pool';
import type { ExcatPlaybackClock } from '@/lib/excat/media/playback-clock';
import type { ExcatRealtimeAudioEngine } from '@/lib/excat/media/realtime-audio';
import { planFrame } from '@/lib/excat/render/frame-planner';
import { collectAllPlanMediaLayers } from '@/lib/excat/render/plan-media-collector';

export interface PlayGesturePrimeParams {
  readonly doc: ExcatDocument;
  readonly playhead: Tick;
  readonly shuttleRate: number;
  readonly framePool: MediaFramePool;
  readonly liveVideos: LiveVideoPool;
  readonly audio: ExcatRealtimeAudioEngine;
  readonly preferProxy: boolean;
  readonly pcmMap?: Map<string, Float32Array>;
  readonly clock: ExcatPlaybackClock;
  readonly renderStateRef: { current: { busy: boolean; pending: Tick | null; seq: number } };
  readonly lastDrawSigRef: { current: string | null };
}

/**
 * Synchronously primes audio context, AudioBufferSourceNodes, and HTMLVideoElement `.play()`
 * inside the user click / keyboard gesture so playback starts without React/rAF round-trip stalls.
 */
export function primeTransportPlayGesture(params: PlayGesturePrimeParams): void {
  const { doc, playhead, shuttleRate, framePool, liveVideos, audio, preferProxy, pcmMap, clock, renderStateRef, lastDrawSigRef } = params;
  const rate = shuttleRate > 0 ? shuttleRate : 1;
  const playheadSec = ticksToSeconds(playhead);

  // Cancel any paused Mediabunny decode queued prior to Play so it cannot race or paint stale frames.
  renderStateRef.current.pending = null;
  renderStateRef.current.seq += 1;
  lastDrawSigRef.current = null;

  audio.unlockFromGesture();
  if (pcmMap) {
    audio.sync(doc, playheadSec, true, rate, pcmMap);
    clock.reanchorAudio(audio.getOutputTimestampSec());
  }

  const seq = doc.sequences[doc.activeSequenceId];
  if (!seq) return;
  const plan = planFrame(doc, playhead);
  const mediaLayers = collectAllPlanMediaLayers(plan);
  const activeIds = new Set<string>();
  for (const l of mediaLayers) {
    if (l.mediaId && doc.media[l.mediaId]?.kind === 'video' && !seq.clips[l.clipId]?.reversed) {
      activeIds.add(l.clipId);
    }
  }
  liveVideos.setActiveClipIds(activeIds);

  for (const layer of mediaLayers) {
    if (!layer.mediaId || doc.media[layer.mediaId]?.kind !== 'video') continue;
    const clip = seq.clips[layer.clipId];
    if (clip?.reversed) continue;
    const blob = framePool.getMediaBlob(layer.mediaId, preferProxy);
    if (!blob) continue;
    const speedRate = Math.max(0.25, Math.min(4, sampleSpeedAt(clip?.speed ?? { kind: 'constant', rate: 1 }, layer.progress) * rate));
    liveVideos.acquireLiveFrame({
      clipId: layer.clipId,
      mediaId: layer.mediaId,
      blob,
      targetSec: ticksToSeconds(layer.sourceTime),
      rate: speedRate,
    });
  }
}
