// SPDX-License-Identifier: MIT

import { listEffects, type EffectDescriptor } from '@/lib/excat/effects/index';
import type { ExcatDockTabId } from '@/lib/excat/i18n/index';

export function filterEffectsForDockTab(tab: ExcatDockTabId): readonly EffectDescriptor[] {
  return listEffects().filter((d) => {
    if (tab === 'transitions') return d.category === 'transition' || d.category === 'animation';
    if (tab === 'filters') return d.id === 'color:cinematic' || d.id === 'color:mono' || d.id === 'lut:cube17' || d.id.startsWith('filter:');
    if (tab === 'adjust') return d.category === 'color' && !d.id.startsWith('filter:');
    return d.category === 'stylize' || d.category === 'key' || d.category === 'mask' || d.category === 'body' || d.category === 'particle';
  });
}
