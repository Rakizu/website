// SPDX-License-Identifier: MIT

import { ticksToSeconds } from '../core/ticks';
import type { ExcatDocument, SpeedSpec } from '../core/types';
import { mixAudioRange } from './audio-range-mix';
import { applySeamCrossfadeSpecs } from './audio-speed-map';
import { parseVoiceEffectKind, type VoiceEffectKind } from './voice-fx-presets';

export type { VoiceEffectKind };
export { mixAudioRange };

export interface AudioClipRenderSpec {
  readonly clipId: string;
  readonly mediaId: string;
  readonly startSec: number;
  readonly durationSec: number;
  readonly sourceInSec: number;
  readonly volume: number;
  readonly pan: number;
  readonly loop: boolean;
  readonly cachedLufsGainDb: number;
  readonly fadeInSec: number;
  readonly fadeOutSec: number;
  readonly rate: number;
  readonly speed?: SpeedSpec;
  readonly reversed?: boolean;
  readonly voiceCleanup: boolean;
  readonly autoDuck: boolean;
  readonly voiceIsolation?: { readonly vocalGain: number; readonly backgroundGain: number } | null;
  readonly voiceEffect: VoiceEffectKind;
  readonly voiceEffectRaw: string;
}

export function collectAudioClipSpecs(doc: ExcatDocument, sequenceId?: string): AudioClipRenderSpec[] {
  const seq = doc.sequences[sequenceId ?? doc.activeSequenceId];
  if (!seq) return [];
  const specs: AudioClipRenderSpec[] = [];
  for (const clip of Object.values(seq.clips)) {
    const lane = seq.lanes[clip.laneId];
    if (!lane || lane.muted || clip.disabled || clip.audioMuted || clip.kind !== 'media' || !clip.mediaId || clip.volume <= 0) continue;
    const asset = doc.media[clip.mediaId];
    if (!asset || !asset.hasAudio) continue;

    const rate = clip.speed.kind === 'constant'
      ? clip.speed.rate
      : clip.speed.points.reduce((sum, p) => sum + p.rate, 0) / Math.max(1, clip.speed.points.length);
    const cleanupFx = clip.effects.find((e) => e.enabled && e.effectId === 'audio:voice-cleanup');
    const isolateFx = clip.effects.find((e) => e.enabled && e.effectId === 'audio:voice-isolate');
    const duckFx = clip.effects.find((e) => e.enabled && e.effectId === 'audio:auto-duck');
    const voiceFx = clip.effects.find((e) => e.enabled && e.effectId === 'audio:voice-fx');
    const voiceRaw = String(voiceFx?.params.mode ?? 'none');

    specs.push({
      clipId: clip.id,
      mediaId: clip.mediaId,
      startSec: ticksToSeconds(clip.start),
      durationSec: ticksToSeconds(clip.length),
      sourceInSec: ticksToSeconds(clip.sourceIn),
      volume: clip.volume,
      pan: Math.max(-1, Math.min(1, clip.pan ?? 0)),
      loop: Boolean(clip.loop),
      cachedLufsGainDb: clip.cachedLufsGainDb ?? 0,
      fadeInSec: ticksToSeconds(clip.fadeIn),
      fadeOutSec: ticksToSeconds(clip.fadeOut),
      rate,
      speed: clip.speed,
      reversed: clip.reversed,
      voiceCleanup: Boolean(cleanupFx),
      autoDuck: Boolean(duckFx),
      voiceIsolation: isolateFx
        ? { vocalGain: Number(isolateFx.params.vocalGain ?? 1), backgroundGain: Number(isolateFx.params.backgroundGain ?? 0.08) }
        : null,
      voiceEffect: parseVoiceEffectKind(voiceRaw),
      voiceEffectRaw: voiceRaw,
    });
  }
  return applySeamCrossfadeSpecs(seq, specs.sort((a, b) => a.startSec - b.startSec));
}

export function mixAudioBuffersOffline(
  specs: readonly AudioClipRenderSpec[],
  pcmByMediaId: Readonly<Record<string, Float32Array>>,
  totalDurationSec: number,
  sampleRate = 48_000
): { readonly left: Float32Array; readonly right: Float32Array; readonly peakLinear: number; readonly peakDb: number } {
  return mixAudioRange(specs, pcmByMediaId, 0, totalDurationSec, totalDurationSec, sampleRate);
}
