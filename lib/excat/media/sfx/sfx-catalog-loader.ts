// SPDX-License-Identifier: MIT

import rawCatalog from './sfx-catalog-pro.json';
import type { SfxPresetItem } from '../sfx-library';

export type ExtendedSfxCategory =
  | 'transition' | 'cinematic' | 'comedy' | 'musical'
  | 'action' | 'horror' | 'foley' | 'ambience'
  | 'animal' | 'scifi' | 'traffic' | 'ui';

export interface SfxProCatalogItem extends Omit<SfxPresetItem, 'category'> {
  readonly category: ExtendedSfxCategory;
  readonly tier: 'free' | 'pro';
  readonly defaultTuning: {
    readonly volumeDb: number;
    readonly speed: number;
    readonly fadeInSec: number;
    readonly fadeOutSec: number;
    readonly lowBoostPct: number;
    readonly loop: boolean;
    readonly highPassHz: number;
  };
}

export const SFX_PRO_CATALOG: readonly SfxProCatalogItem[] = rawCatalog as readonly SfxProCatalogItem[];

export function listProSfxByCategory(cat: ExtendedSfxCategory | 'all'): readonly SfxProCatalogItem[] {
  return cat === 'all' ? SFX_PRO_CATALOG : SFX_PRO_CATALOG.filter((s) => s.category === cat);
}
