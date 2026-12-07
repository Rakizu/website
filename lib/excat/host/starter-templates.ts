// SPDX-License-Identifier: MIT

import { ExcatDispatcher } from '../api/dispatcher';
import { createEmptyDocument } from '../core/factory';
import { CAPCUT_SPEED_PRESETS } from '../core/speed-presets';
import { asLen, asTick, FPS_PRESETS, secondsToTicks } from '../core/ticks';
import type { MediaAsset, TitleSpec } from '../core/types';
import { STARTER_RECIPE_LIST, type StarterTemplateRecipe } from './starter-templates-data';
import { createTemplateFromDocument, type ExcatTemplateSpec } from './template-bundle';

export type { StarterTemplateCategory, StarterTemplateRecipe } from './starter-templates-data';
export { STARTER_RECIPE_LIST };

export function buildStarterTemplateSpec(recipeId: string): ExcatTemplateSpec {
  const recipe: StarterTemplateRecipe = STARTER_RECIPE_LIST.find((r) => r.id === recipeId) ?? STARTER_RECIPE_LIST[0];
  const rate30 = FPS_PRESETS[4];
  const doc0 = createEmptyDocument({ width: recipe.width, height: recipe.height, rate: rate30, background: '#0B0B0E' }, recipe.nameEn);
  const dispatcher = new ExcatDispatcher(doc0);
  const seq = dispatcher.getSnapshot().sequences[dispatcher.getSnapshot().activeSequenceId];
  const videoLaneId = seq.laneOrder.find((id) => seq.lanes[id]?.kind === 'video') ?? seq.laneOrder[0];

  const slotIds: string[] = [];
  const clipSec = recipe.clipSec;
  const clipLen = asLen(secondsToTicks(clipSec));
  const fxLaneRes = recipe.transitionId ? dispatcher.dispatch({ op: 'laneAdd', kind: 'effect', name: 'Transitions' }) : null;
  const fxLaneId = fxLaneRes?.ok ? fxLaneRes.changes.lanesChanged[0] : null;
  const transHalf = Math.round(secondsToTicks(0.3));

  for (let i = 0; i < recipe.slots; i += 1) {
    const slotId = `slot_${i + 1}`;
    const slotMedia: MediaAsset = {
      id: slotId,
      name: `Slot ${i + 1}`,
      kind: 'video',
      duration: asLen(secondsToTicks(Math.max(4, clipSec + 1))),
      width: recipe.width,
      height: recipe.height,
      rate: rate30,
      hasAudio: false,
      fingerprint: '',
    };
    dispatcher.dispatch({ op: 'mediaAdd', asset: slotMedia });
    slotIds.push(slotId);

    const startTick = asTick(i * clipLen);
    const cRes = dispatcher.dispatch({ op: 'clipAdd', laneId: videoLaneId, kind: 'media', mediaId: slotId, start: startTick, length: clipLen });
    const cid = cRes.ok ? cRes.changes.clipsAdded[0] : null;
    if (!cid) continue;

    dispatcher.dispatch({ op: 'effectAdd', clipId: cid, effectId: recipe.filterId, params: { strength: 0.85 } });
    if (recipe.stylizeId) dispatcher.dispatch({ op: 'effectAdd', clipId: cid, effectId: recipe.stylizeId, params: { intensity: 0.6 } });
    if (recipe.animationId && !recipe.titleText && !recipe.captionText) {
      dispatcher.dispatch({ op: 'effectAdd', clipId: cid, effectId: recipe.animationId, params: { durationSec: Math.min(clipSec, 2.5) } });
    }
    if (recipe.id === 'tpl_dolly_cam') {
      dispatcher.dispatch({ op: 'keyframeSet', clipId: cid, prop: 'transform.scale', key: { at: 0, value: 1, ease: 'ease-in-out' } });
      dispatcher.dispatch({ op: 'keyframeSet', clipId: cid, prop: 'transform.scale', key: { at: 1, value: 1.24, ease: 'ease-in-out' } });
    }
    if (recipe.speedPresetId) {
      const sp = CAPCUT_SPEED_PRESETS.find((p) => p.id === recipe.speedPresetId);
      if (sp) dispatcher.dispatch({ op: 'clipSetSpeed', clipId: cid, speed: { kind: 'curve', points: sp.points } });
    }
    if (i > 0 && fxLaneId && recipe.transitionId) {
      const trRes = dispatcher.dispatch({ op: 'clipAdd', laneId: fxLaneId, kind: 'transition', mediaId: null, start: asTick(Math.max(0, startTick - transHalf)), length: asLen(transHalf * 2) });
      if (trRes.ok) dispatcher.dispatch({ op: 'effectAdd', clipId: trRes.changes.clipsAdded[0], effectId: recipe.transitionId, params: {} });
    }
  }

  if (recipe.titleText) {
    const laneRes = dispatcher.dispatch({ op: 'laneAdd', kind: 'title', name: 'Titles' });
    if (laneRes.ok) {
      const title: TitleSpec = { text: recipe.titleText, font: 'Poppins', size: 0.065, color: '#FFFFFF', align: 'center', wordStyles: [], ...recipe.titlePatch };
      const tRes = dispatcher.dispatch({ op: 'clipAdd', laneId: laneRes.changes.lanesChanged[0], kind: 'title', mediaId: null, start: asTick(0), length: asLen(secondsToTicks(3)), title });
      if (tRes.ok && recipe.animationId) dispatcher.dispatch({ op: 'effectAdd', clipId: tRes.changes.clipsAdded[0], effectId: recipe.animationId, params: {} });
    }
  }
  if (recipe.captionText) {
    const laneRes = dispatcher.dispatch({ op: 'laneAdd', kind: 'caption', name: 'Captions' });
    if (laneRes.ok) {
      const title: TitleSpec = { text: recipe.captionText, font: 'Poppins', size: 0.06, color: '#FACC15', align: 'center', wordStyles: [], strokeColor: '#000000', strokeWidth: 5, bgEnabled: false };
      dispatcher.dispatch({ op: 'clipAdd', laneId: laneRes.changes.lanesChanged[0], kind: 'caption', mediaId: null, start: asTick(0), length: asLen(secondsToTicks(3)), title });
    }
  }

  return createTemplateFromDocument(recipe.nameEn, dispatcher.getSnapshot(), slotIds);
}
