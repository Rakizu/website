// SPDX-License-Identifier: MIT

import type { FrameRate, Tick, TickLen } from './ticks';

export type MediaKind = 'video' | 'audio' | 'image';

export interface MediaAsset {
  readonly id: string;
  readonly name: string;
  readonly kind: MediaKind;
  readonly fingerprint: string;
  readonly width: number;
  readonly height: number;
  readonly rate: FrameRate | null;
  readonly duration: TickLen;
  readonly hasAudio: boolean;
  readonly videoCodec?: string;
}

export interface CanvasFrameSpec {
  readonly width: number;
  readonly height: number;
  readonly rate: FrameRate;
  readonly background: string;
}

export type LaneKind = 'video' | 'audio' | 'title' | 'sticker' | 'caption' | 'effect';

export interface Lane {
  readonly id: string;
  readonly kind: LaneKind;
  readonly name: string;
  readonly muted: boolean;
  readonly hidden: boolean;
  readonly locked: boolean;
}

export interface Transform2D {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly rotation: number;
  readonly opacity: number;
  readonly flipX: boolean;
  readonly flipY: boolean;
}

export interface CropRect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export type BlendMode = 'normal' | 'screen' | 'multiply' | 'overlay' | 'add' | 'soft-light' | 'difference';

export type Ease =
  | 'hold'
  | 'linear'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'ease-in-out-sine'
  | 'ease-in-out-expo'
  | 'ease-in-out-quad'
  | 'ease-out-quart'
  | 'ease-in-out-back'
  | { readonly bezier: readonly [number, number, number, number] };

export interface StickerMotionSpec {
  readonly animInSec: number;
  readonly animOutSec: number;
  readonly loopSpeed: number;
  readonly trackTargetId: string | null;
  readonly followScale: boolean;
  readonly followRotation: boolean;
}

export interface Keyframe {
  readonly at: number;
  readonly value: number;
  readonly ease: Ease;
}

export type SpeedSpec =
  | { readonly kind: 'constant'; readonly rate: number }
  | { readonly kind: 'curve'; readonly points: readonly { readonly at: number; readonly rate: number }[] };

export interface EffectInstance {
  readonly id: string;
  readonly effectId: string;
  readonly enabled: boolean;
  readonly params: Readonly<Record<string, number | string | boolean>>;
}

export interface WordStyleRange { readonly from: number; readonly to: number; readonly color?: string; readonly weight?: number; readonly scale?: number; }

export interface TitleSpec {
  readonly text: string;
  readonly font: string;
  readonly size: number;
  readonly color: string;
  readonly align: 'left' | 'center' | 'right';
  readonly wordStyles: readonly WordStyleRange[];
  readonly weight?: number;
  readonly italic?: boolean;
  readonly letterSpacing?: number;
  readonly strokeColor?: string;
  readonly strokeWidth?: number;
  readonly shadowColor?: string;
  readonly shadowBlur?: number;
  readonly bgColor?: string;
  readonly bgEnabled?: boolean;
}

export type ClipKind = 'media' | 'title' | 'shape' | 'caption' | 'transition' | 'effect';

export interface ClipItem {
  readonly id: string;
  readonly laneId: string;
  readonly kind: ClipKind;
  readonly mediaId: string | null;
  readonly start: Tick;
  readonly length: TickLen;
  readonly sourceIn: Tick;
  readonly speed: SpeedSpec;
  readonly reversed: boolean;
  readonly freezeFrame?: boolean;
  readonly disabled?: boolean;
  readonly audioMuted?: boolean;
  readonly transform: Transform2D;
  readonly crop: CropRect;
  readonly blend: BlendMode;
  readonly volume: number;
  readonly pan?: number;
  readonly loop?: boolean;
  readonly cachedLufsGainDb?: number | null;
  readonly targetClipId?: string | null;
  readonly stickerMotion?: StickerMotionSpec;
  readonly fadeIn: TickLen;
  readonly fadeOut: TickLen;
  readonly effects: readonly EffectInstance[];
  readonly keyframes: Readonly<Record<string, readonly Keyframe[]>>;
  readonly title: TitleSpec | null;
  readonly linkGroup: string | null;
}

export interface Marker { readonly id: string; readonly at: Tick; readonly label: string; readonly kind: 'note' | 'beat'; }

export interface Sequence {
  readonly id: string;
  readonly name: string;
  readonly frame: CanvasFrameSpec;
  readonly laneOrder: readonly string[];
  readonly lanes: Readonly<Record<string, Lane>>;
  readonly clips: Readonly<Record<string, ClipItem>>;
  readonly markers: readonly Marker[];
  readonly magnetic: boolean;
  readonly linkedAudio: boolean;
}

export interface ExcatDocument {
  readonly schemaVersion: 1;
  readonly nextId: number;
  readonly activeSequenceId: string;
  readonly sequenceOrder: readonly string[];
  readonly sequences: Readonly<Record<string, Sequence>>;
  readonly media: Readonly<Record<string, MediaAsset>>;
}

export const DEFAULT_TRANSFORM: Transform2D = { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, flipX: false, flipY: false };

export const DEFAULT_CROP: CropRect = { left: 0, top: 0, right: 1, bottom: 1 };
