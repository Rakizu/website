// SPDX-License-Identifier: MIT

export interface SpeedRampPoint {
  readonly at: number;
  readonly rate: number;
}

export interface SpeedRampPreset {
  readonly id: string;
  readonly label: string;
  readonly points: readonly SpeedRampPoint[];
}

export const CAPCUT_SPEED_PRESETS: readonly SpeedRampPreset[] = [
  { id: 'montage', label: 'Montage', points: [{ at: 0, rate: 0.6 }, { at: 0.3, rate: 2.8 }, { at: 0.7, rate: 0.5 }, { at: 1, rate: 1.8 }] },
  { id: 'hero', label: 'Hero', points: [{ at: 0, rate: 2.2 }, { at: 0.45, rate: 0.35 }, { at: 0.65, rate: 0.35 }, { at: 1, rate: 2.2 }] },
  { id: 'bullet', label: 'Bullet', points: [{ at: 0, rate: 3.5 }, { at: 0.4, rate: 0.4 }, { at: 0.75, rate: 0.4 }, { at: 1, rate: 3.0 }] },
  { id: 'jump-cut', label: 'Jump Cut', points: [{ at: 0, rate: 0.8 }, { at: 0.5, rate: 3.2 }, { at: 1, rate: 0.8 }] },
  { id: 'flash-in', label: 'Flash In', points: [{ at: 0, rate: 3.6 }, { at: 0.35, rate: 1.0 }, { at: 1, rate: 1.0 }] },
  { id: 'flash-out', label: 'Flash Out', points: [{ at: 0, rate: 1.0 }, { at: 0.65, rate: 1.0 }, { at: 1, rate: 3.6 }] },
  { id: 'velocity', label: 'Velocity Beat', points: [{ at: 0, rate: 3.2 }, { at: 0.25, rate: 0.45 }, { at: 0.5, rate: 3.2 }, { at: 0.75, rate: 0.45 }, { at: 1, rate: 2.5 }] },
  { id: 'dolly-ease', label: 'Dolly Smooth', points: [{ at: 0, rate: 1.3 }, { at: 0.5, rate: 0.65 }, { at: 1, rate: 1.3 }] },
];
