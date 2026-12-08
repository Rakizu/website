// SPDX-License-Identifier: MIT

import type { EffectDescriptor, EffectParamSpec } from './effect-registry';

export interface CanonicalEffectParamJson {
  readonly type: 'float' | 'bool' | 'color' | 'enum' | 'string';
  readonly min?: number;
  readonly max?: number;
  readonly default: number | string | boolean;
  readonly unit?: string;
  readonly options?: readonly string[];
}

export interface CanonicalEffectSchemaJson {
  readonly effect_id: string;
  readonly name: string;
  readonly category: string;
  readonly tier: 'free' | 'pro';
  readonly track_type: 'video_effect' | 'body_effect' | 'sticker' | 'transition' | 'audio_fx';
  readonly supports_keyframe: boolean;
  readonly behavior: {
    readonly mode: string;
    readonly easing?: string;
    readonly auto_crop_compensation?: boolean;
    readonly temporal_history_frames?: number;
  };
  readonly parameters: Readonly<Record<string, CanonicalEffectParamJson>>;
}

function mapParamToJson(spec: EffectParamSpec): CanonicalEffectParamJson {
  if (spec.kind === 'range') {
    return { type: 'float', min: spec.min, max: spec.max, default: spec.defaultValue, ...(spec.unit ? { unit: spec.unit } : {}) };
  }
  if (spec.kind === 'toggle') {
    return { type: 'bool', default: spec.defaultValue, unit: spec.unit ?? 'bool' };
  }
  if (spec.kind === 'color') {
    return { type: 'color', default: spec.defaultValue, unit: spec.unit ?? 'HEX' };
  }
  if (spec.kind === 'select') {
    return { type: 'enum', default: spec.defaultValue, options: spec.options.map((o) => o.value), unit: spec.unit ?? 'enum' };
  }
  return { type: 'string', default: spec.defaultValue };
}

function inferTrackType(desc: EffectDescriptor): CanonicalEffectSchemaJson['track_type'] {
  if (desc.trackType) return desc.trackType;
  if (desc.category === 'body') return 'body_effect';
  if (desc.category === 'transition') return 'transition';
  return 'video_effect';
}

export function toCanonicalEffectSchemaJson(desc: EffectDescriptor): CanonicalEffectSchemaJson {
  const parameters: Record<string, CanonicalEffectParamJson> = {};
  for (const p of desc.params) parameters[p.key] = mapParamToJson(p);
  const trackType = inferTrackType(desc);

  return {
    effect_id: desc.id,
    name: desc.name,
    category: `vfx.${desc.category}`,
    tier: desc.tier ?? (desc.id.startsWith('vfx:') || desc.id.startsWith('body:') ? 'pro' : 'free'),
    track_type: trackType,
    supports_keyframe: desc.supportsKeyframe ?? trackType !== 'transition',
    behavior: {
      mode: desc.behavior?.mode ?? desc.category,
      ...(desc.behavior?.easing ? { easing: desc.behavior.easing } : {}),
      ...(desc.behavior?.autoCropCompensation !== undefined ? { auto_crop_compensation: desc.behavior.autoCropCompensation } : {}),
      ...(desc.behavior?.temporalHistoryFrames !== undefined ? { temporal_history_frames: desc.behavior.temporalHistoryFrames } : {}),
    },
    parameters,
  };
}
