// SPDX-License-Identifier: MIT

import type { Tick, TickLen } from './ticks';
import type {
  BlendMode,
  CanvasFrameSpec,
  ClipKind,
  CropRect,
  Keyframe,
  LaneKind,
  MediaAsset,
  SpeedSpec,
  StickerMotionSpec,
  TitleSpec,
  Transform2D,
  WordStyleRange,
} from './types';

export type ExcatCommand =
  | { readonly op: 'mediaAdd'; readonly asset: MediaAsset }
  | { readonly op: 'laneAdd'; readonly sequenceId?: string; readonly kind: LaneKind; readonly name?: string }
  | {
      readonly op: 'laneToggle';
      readonly sequenceId?: string;
      readonly laneId: string;
      readonly field: 'muted' | 'hidden' | 'locked';
      readonly value: boolean;
    }
  | {
      readonly op: 'clipAdd';
      readonly sequenceId?: string;
      readonly laneId: string;
      readonly kind: ClipKind;
      readonly mediaId: string | null;
      readonly start: Tick;
      readonly length: TickLen;
      readonly sourceIn?: Tick;
      readonly title?: TitleSpec;
    }
  | {
      readonly op: 'clipTrim';
      readonly sequenceId?: string;
      readonly clipId: string;
      readonly edge: 'start' | 'end';
      readonly to: Tick;
    }
  | { readonly op: 'clipSplit'; readonly sequenceId?: string; readonly clipIds: readonly string[]; readonly at: Tick }
  | {
      readonly op: 'clipMove';
      readonly sequenceId?: string;
      readonly clipIds: readonly string[];
      readonly delta: number;
      readonly laneId?: string;
    }
  | {
      readonly op: 'clipRemove';
      readonly sequenceId?: string;
      readonly clipIds: readonly string[];
      readonly ripple?: boolean;
    }
  | { readonly op: 'clipFreezeFrame'; readonly sequenceId?: string; readonly clipId: string; readonly at: Tick; readonly duration?: TickLen }
  | { readonly op: 'clipDetachAudio'; readonly sequenceId?: string; readonly clipId: string }
  | { readonly op: 'clipSetReversed'; readonly sequenceId?: string; readonly clipId: string; readonly reversed: boolean }
  | { readonly op: 'clipToggleDisabled'; readonly sequenceId?: string; readonly clipId: string; readonly disabled: boolean }
  | { readonly op: 'clipTrimRippleEdge'; readonly sequenceId?: string; readonly clipId: string; readonly edge: 'left' | 'right'; readonly at: Tick; readonly ripple?: boolean }
  | { readonly op: 'clipSetTransform'; readonly sequenceId?: string; readonly clipId: string; readonly patch: Partial<Transform2D>; readonly blend?: BlendMode }
  | { readonly op: 'clipSetCrop'; readonly sequenceId?: string; readonly clipId: string; readonly patch: Partial<CropRect> }
  | { readonly op: 'clipSetSpeed'; readonly sequenceId?: string; readonly clipId: string; readonly speed: SpeedSpec }
  | {
      readonly op: 'clipSetAudio';
      readonly sequenceId?: string;
      readonly clipId: string;
      readonly volume?: number;
      readonly pan?: number;
      readonly loop?: boolean;
      readonly cachedLufsGainDb?: number | null;
      readonly fadeIn?: TickLen;
      readonly fadeOut?: TickLen;
    }
  | {
      readonly op: 'clipSetMeta';
      readonly sequenceId?: string;
      readonly clipId: string;
      readonly targetClipId?: string | null;
      readonly stickerMotion?: StickerMotionSpec;
    }
  | {
      readonly op: 'clipTransitionRipple';
      readonly sequenceId?: string;
      readonly effectLaneId: string;
      readonly clipAId: string;
      readonly clipBId: string;
      readonly effectId: string;
      readonly requestedDur: TickLen;
      readonly effectParams?: Readonly<Record<string, number | string | boolean>>;
    }
  | { readonly op: 'keyframeSet'; readonly sequenceId?: string; readonly clipId: string; readonly prop: string; readonly key: Keyframe }
  | { readonly op: 'keyframeClear'; readonly sequenceId?: string; readonly clipId: string; readonly prop: string; readonly at?: number }
  | {
      readonly op: 'effectAdd';
      readonly sequenceId?: string;
      readonly clipId: string;
      readonly effectId: string;
      readonly params: Readonly<Record<string, number | string | boolean>>;
    }
  | {
      readonly op: 'effectUpdate';
      readonly sequenceId?: string;
      readonly clipId: string;
      readonly fxId: string;
      readonly params?: Readonly<Record<string, number | string | boolean>>;
      readonly enabled?: boolean;
    }
  | { readonly op: 'effectRemove'; readonly sequenceId?: string; readonly clipId: string; readonly fxId: string }
  | { readonly op: 'titleSet'; readonly sequenceId?: string; readonly clipId: string; readonly patch: Partial<TitleSpec> }
  | { readonly op: 'captionsApplyStyleAll'; readonly sequenceId?: string; readonly sourceClipId: string }
  | {
      readonly op: 'titleStyleWords';
      readonly sequenceId?: string;
      readonly clipId: string;
      readonly from: number;
      readonly to: number;
      readonly style: Omit<WordStyleRange, 'from' | 'to'>;
    }
  | {
      readonly op: 'markerSet';
      readonly sequenceId?: string;
      readonly at: Tick;
      readonly label: string;
      readonly kind: 'note' | 'beat';
    }
  | { readonly op: 'markerRemove'; readonly sequenceId?: string; readonly markerId: string }
  | { readonly op: 'sequenceSetFrame'; readonly sequenceId?: string; readonly frame: Partial<CanvasFrameSpec> }
  | {
      readonly op: 'sequenceSetLinkage';
      readonly sequenceId?: string;
      readonly magnetic?: boolean;
      readonly linkedAudio?: boolean;
    }
  | { readonly op: 'sequenceAdd'; readonly name?: string }
  | { readonly op: 'sequenceSelect'; readonly sequenceId: string }
  | { readonly op: 'sequenceRename'; readonly sequenceId: string; readonly name: string }
  | { readonly op: 'sequenceRemove'; readonly sequenceId: string };

export type ExcatCommandOp = ExcatCommand['op'];
