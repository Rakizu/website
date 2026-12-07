// SPDX-License-Identifier: MIT

import type { ExcatLocale } from './types';

export interface TimelineToolLabels {
  readonly selectTool: string;
  readonly selectTip: string;
  readonly bladeTool: string;
  readonly bladeTip: string;
  readonly deleteLeft: string;
  readonly deleteLeftTip: string;
  readonly deleteRight: string;
  readonly deleteRightTip: string;
  readonly freeze: string;
  readonly freezeTip: string;
  readonly reverse: string;
  readonly reverseTip: string;
  readonly mirror: string;
  readonly mirrorTip: string;
  readonly rotate90: string;
  readonly rotate90Tip: string;
  readonly detachAudio: string;
  readonly detachAudioTip: string;
  readonly linkage: string;
  readonly snap: string;
  readonly zoomFit: string;
  readonly zoomFitTip: string;
  readonly toggleDisable: string;
  readonly enableClip: string;
  readonly disableClip: string;
  readonly newSequenceTip: string;
  readonly renameSequenceTip: string;
  readonly mainTimelineName: string;
  readonly disabledBadge: string;
  readonly reversedBadge: string;
  readonly freezeBadge: string;
}

const TOOLS_ID: TimelineToolLabels = {
  selectTool: 'Pilih (A)',
  selectTip: 'Mode Pilih & Geser / Trim tepi klip',
  bladeTool: 'Silet (B)',
  bladeTip: 'Klik di mana saja pada klip untuk memotong seketika',
  deleteLeft: 'Potong Kiri (Q)',
  deleteLeftTip: 'Buang bagian kiri klip sampai playhead & rapatkan',
  deleteRight: 'Potong Kanan (W)',
  deleteRightTip: 'Buang bagian kanan klip dari playhead & rapatkan',
  freeze: 'Freeze',
  freezeTip: 'Bekukan 1 frame pada playhead menjadi segmen 3 detik',
  reverse: 'Reverse',
  reverseTip: 'Putar klip ini secara terbalik / mundur',
  mirror: 'Mirror',
  mirrorTip: 'Balik tampilan klip secara horizontal',
  rotate90: 'Putar 90°',
  rotate90Tip: 'Putar klip searah jarum jam 90 derajat',
  detachAudio: 'Pisah Audio',
  detachAudioTip: 'Pisahkan suara video ke track audio terpisah',
  linkage: 'Linkage (L)',
  snap: 'Snap (N)',
  zoomFit: 'Fit (Shift+Z)',
  zoomFitTip: 'Sesuaikan zoom agar seluruh klip muat di layar',
  toggleDisable: 'Aktif / Matikan Klip',
  enableClip: 'Aktifkan Klip',
  disableClip: 'Matikan Klip',
  newSequenceTip: 'Tambah Sequence / Timeline baru dalam proyek ini',
  renameSequenceTip: 'Klik ganda untuk ganti nama timeline',
  mainTimelineName: 'Timeline Utama',
  disabledBadge: 'Nonaktif',
  reversedBadge: 'Terbalik',
  freezeBadge: 'Freeze',
};

const TOOLS_EN: TimelineToolLabels = {
  selectTool: 'Select (A)',
  selectTip: 'Select, drag clips across tracks, or trim edges',
  bladeTool: 'Split Blade (B)',
  bladeTip: 'Click anywhere on a clip to cut instantly',
  deleteLeft: 'Delete Left (Q)',
  deleteLeftTip: 'Ripple-trim left side of clip up to playhead',
  deleteRight: 'Delete Right (W)',
  deleteRightTip: 'Ripple-trim right side of clip from playhead',
  freeze: 'Freeze',
  freezeTip: 'Freeze the frame at playhead into a 3s hold clip',
  reverse: 'Reverse',
  reverseTip: 'Toggle reverse playback on selected clip',
  mirror: 'Mirror',
  mirrorTip: 'Flip clip horizontally (Mirror)',
  rotate90: 'Rotate 90°',
  rotate90Tip: 'Rotate selected clip clockwise by 90 degrees',
  detachAudio: 'Detach Audio',
  detachAudioTip: 'Extract audio into a separate linked audio track',
  linkage: 'Linkage (L)',
  snap: 'Snap (N)',
  zoomFit: 'Zoom Fit (Shift+Z)',
  zoomFitTip: 'Fit full sequence duration inside timeline width',
  toggleDisable: 'Enable / Disable Clip',
  enableClip: 'Enable Clip',
  disableClip: 'Disable Clip',
  newSequenceTip: 'Add another Timeline / Sequence to this project',
  renameSequenceTip: 'Double-click to rename timeline tab',
  mainTimelineName: 'Main Timeline',
  disabledBadge: 'Disabled',
  reversedBadge: 'Reversed',
  freezeBadge: 'Freeze',
};

export function getTimelineToolLabels(locale: ExcatLocale): TimelineToolLabels {
  return locale === 'en' ? TOOLS_EN : TOOLS_ID;
}
