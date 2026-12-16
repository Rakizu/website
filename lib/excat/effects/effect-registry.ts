// SPDX-License-Identifier: MIT

export type EffectCategory =
  | 'color'
  | 'stylize'
  | 'key'
  | 'transition'
  | 'animation'
  | 'mask'
  | 'lut'
  | 'body'
  | 'particle';

export type EffectParamSpec =
  | {
      readonly kind: 'range';
      readonly key: string;
      readonly label: string;
      readonly min: number;
      readonly max: number;
      readonly step: number;
      readonly defaultValue: number;
      readonly unit?: string;
    }
  | { readonly kind: 'toggle'; readonly key: string; readonly label: string; readonly defaultValue: boolean; readonly unit?: string }
  | { readonly kind: 'color'; readonly key: string; readonly label: string; readonly defaultValue: string; readonly unit?: string }
  | {
      readonly kind: 'select';
      readonly key: string;
      readonly label: string;
      readonly options: readonly { readonly value: string; readonly label: string }[];
      readonly defaultValue: string;
      readonly unit?: string;
    }
  | { readonly kind: 'text'; readonly key: string; readonly label: string; readonly defaultValue: string; readonly unit?: string };

export interface EffectBehaviorMeta {
  readonly mode: string;
  readonly easing?: string;
  readonly autoCropCompensation?: boolean;
  readonly temporalHistoryFrames?: number;
}

export interface EffectDescriptor {
  readonly id: string;
  readonly name: string;
  readonly category: EffectCategory;
  readonly description: string;
  readonly tier?: 'free' | 'pro';
  readonly trackType?: 'video_effect' | 'body_effect' | 'sticker' | 'transition' | 'audio_fx';
  readonly supportsKeyframe?: boolean;
  readonly behavior?: EffectBehaviorMeta;
  readonly recommendedSfxSubcat?: string;
  readonly aliasOf?: string;
  readonly hidden?: boolean;
  readonly params: readonly EffectParamSpec[];
}

export interface ResolvedEffect {
  readonly instanceId: string;
  readonly effectId: string;
  readonly category: EffectCategory;
  readonly params: Readonly<Record<string, number | string | boolean>>;
}

const REGISTRY = new Map<string, EffectDescriptor>();

export function registerEffects(descriptors: readonly EffectDescriptor[]): void {
  for (const desc of descriptors) {
    REGISTRY.set(desc.id, desc);
  }
}

export function getEffectDescriptor(id: string): EffectDescriptor | undefined {
  return REGISTRY.get(id);
}

export function listEffects(category?: EffectCategory): EffectDescriptor[] {
  const all = [...REGISTRY.values()];
  return category ? all.filter((item) => item.category === category) : all;
}

export function listVisibleEffects(category?: EffectCategory): EffectDescriptor[] {
  return listEffects(category).filter((item) => !item.hidden && !item.aliasOf);
}

export function resolveAliasedEffect(fx: ResolvedEffect): ResolvedEffect {
  let targetId = fx.effectId;
  for (let hop = 0; hop < 4; hop += 1) {
    const desc = REGISTRY.get(targetId);
    if (!desc?.aliasOf || desc.aliasOf === targetId) break;
    targetId = desc.aliasOf;
  }
  if (targetId === fx.effectId) return fx;
  const targetDesc = REGISTRY.get(targetId);
  if (!targetDesc) return fx;
  const srcIntensity = fx.params.intensity;
  const tgtIntensity = targetDesc.params.find((p) => p.kind === 'range' && p.key === 'intensity');
  const overrides: Record<string, number> = {};
  if (typeof srcIntensity === 'number' && Number.isFinite(srcIntensity) && tgtIntensity?.kind === 'range') {
    overrides.intensity = srcIntensity > 1 && tgtIntensity.max <= 1 ? srcIntensity / 100 : srcIntensity;
  }
  const params = resolveEffectParams(targetDesc, {}, overrides);
  if (fx.params._timeSec !== undefined) params._timeSec = fx.params._timeSec;
  return { ...fx, effectId: targetId, category: targetDesc.category, params };
}

export function resolveEffectParams(
  desc: EffectDescriptor,
  raw: Readonly<Record<string, number | string | boolean>>,
  overrides?: Readonly<Record<string, number>>
): Record<string, number | string | boolean> {
  const resolved: Record<string, number | string | boolean> = {};
  for (const spec of desc.params) {
    const ov = overrides?.[spec.key];
    const candidate = ov !== undefined ? ov : raw[spec.key];

    if (spec.kind === 'range') {
      const num = typeof candidate === 'number' && Number.isFinite(candidate) ? candidate : spec.defaultValue;
      resolved[spec.key] = Math.min(spec.max, Math.max(spec.min, num));
    } else if (spec.kind === 'toggle') {
      resolved[spec.key] = typeof candidate === 'boolean' ? candidate : spec.defaultValue;
    } else if (spec.kind === 'select') {
      const str = typeof candidate === 'string' ? candidate : spec.defaultValue;
      const valid = spec.options.some((o) => o.value === str);
      resolved[spec.key] = valid ? str : spec.defaultValue;
    } else {
      resolved[spec.key] = typeof candidate === 'string' ? candidate : spec.defaultValue;
    }
  }
  return resolved;
}
