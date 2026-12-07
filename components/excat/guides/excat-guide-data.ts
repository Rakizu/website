// SPDX-License-Identifier: MIT

import type { ExcatLocale } from '@/lib/excat/i18n/index';

export interface GuideStepItem {
  readonly id: string;
  readonly targetLabel: string;
  readonly title: string;
  readonly body: string;
}

export interface GuideShortcutItem {
  readonly keys: string;
  readonly action: string;
  readonly category: 'playback' | 'timeline' | 'edit';
}

export interface GuideIconGlossaryItem {
  readonly iconId: 'split' | 'deleteLeft' | 'deleteRight' | 'magnet' | 'snap' | 'linkage' | 'freeze' | 'reverse' | 'detach';
  readonly name: string;
  readonly shortcut?: string;
  readonly desc: string;
}

const STEPS_ID: readonly GuideStepItem[] = [
  {
    id: 'step-1',
    targetLabel: 'Panel Kiri -> Media',
    title: '1. Impor Video, Foto & Musik',
    body: 'Klik tab Media di kiri atas, unggah file dari komputer. Semua tetap 100% di disk lokal browser tanpa upload cloud.',
  },
  {
    id: 'step-2',
    targetLabel: 'Kartu Media (+)',
    title: '2. Masukkan Klip ke Timeline',
    body: 'Tekan tombol + di sudut media (atau saat impor) untuk meletakkan klip di garis waktu sesuai posisi playhead.',
  },
  {
    id: 'step-3',
    targetLabel: 'Toolbar Timeline (Split)',
    title: '3. Potong Cepat ala CapCut',
    body: 'Pilih klip lalu tekan Ctrl+B atau S untuk membelah tepat di garis playhead. Aktifkan Magnet agar celah otomatis rapat.',
  },
  {
    id: 'step-4',
    targetLabel: 'Teks · Efek · Auto-Caption',
    title: '4. Tambahkan Teks, Efek & Subtitle AI',
    body: 'Pilih klip lalu klik tab Efek/Transisi/Filter di kiri. Untuk subtitle otomatis dari suara video, buka Audio -> Auto-Caption Whisper.',
  },
  {
    id: 'step-5',
    targetLabel: 'Kanan Atas -> Ekspor',
    title: '5. Simpan Proyek & Ekspor MP4 / 4K',
    body: 'Proyek aman di OPFS atau folder perangkat Anda (Ctrl+S). Klik Ekspor warna cyan di kanan atas untuk render MP4, MOV, WebM, atau WAV/SRT.',
  },
];

const STEPS_EN: readonly GuideStepItem[] = [
  {
    id: 'step-1',
    targetLabel: 'Left Library -> Media',
    title: '1. Import Video, Photos & Audio',
    body: 'Click Media at top-left to load local footage. Everything stays 100% on your device with zero cloud uploads or watermarks.',
  },
  {
    id: 'step-2',
    targetLabel: 'Media Card (+)',
    title: '2. Drop Clips onto Timeline',
    body: 'Click + on any imported media card (or auto-place on import) to add it to the timeline at the current playhead.',
  },
  {
    id: 'step-3',
    targetLabel: 'Timeline Toolbar (Split)',
    title: '3. Fast CapCut-Style Cutting',
    body: 'Select a clip and press Ctrl+B or S to split at the playhead. Keep Main Track Magnet enabled to close gaps automatically.',
  },
  {
    id: 'step-4',
    targetLabel: 'Text · Effects · Auto-Caption',
    title: '4. Add Titles, Effects & AI Captions',
    body: 'Select any clip and pick Effects/Transitions/Filters on the left. Run local Whisper Auto-Caption inside the Audio tab.',
  },
  {
    id: 'step-5',
    targetLabel: 'Top-Right -> Export',
    title: '5. Save Locally & Export MP4 / 4K',
    body: 'Save to OPFS or your local folder (Ctrl+S). Click the Cyan Export button to render MP4, MOV, WebM, WAV audio, or SRT subtitles.',
  },
];

const SHORTCUTS_COMMON: readonly { readonly keys: string; readonly id: string; readonly en: string; readonly category: GuideShortcutItem['category'] }[] = [
  { keys: 'Space', id: 'Putar / Jeda preview', en: 'Play / Pause preview', category: 'playback' },
  { keys: 'J / K / L', id: 'Mundur cepat / Stop / Maju cepat', en: 'Shuttle reverse / Stop / Forward', category: 'playback' },
  { keys: '← / →', id: 'Geser tepat 1 frame (atau geser klip terpilih)', en: 'Step 1 frame (or nudge clip)', category: 'playback' },
  { keys: 'Ctrl+B / S', id: 'Split (potong) klip di playhead', en: 'Split selected clip at playhead', category: 'timeline' },
  { keys: 'Delete', id: 'Hapus klip terpilih', en: 'Delete selected clip', category: 'timeline' },
  { keys: 'M', id: 'Tambah Marker di playhead', en: 'Add Marker at playhead', category: 'timeline' },
  { keys: 'Ctrl+Z', id: 'Undo perubahan terakhir', en: 'Undo last edit', category: 'edit' },
  { keys: 'Ctrl+Shift+Z', id: 'Redo perubahan', en: 'Redo edit', category: 'edit' },
  { keys: 'Ctrl+S', id: 'Simpan proyek lokal OPFS', en: 'Save project to local OPFS disk', category: 'edit' },
];

export function getGuideSteps(locale: ExcatLocale): readonly GuideStepItem[] {
  return locale === 'en' ? STEPS_EN : STEPS_ID;
}

export function getGuideShortcuts(locale: ExcatLocale): readonly GuideShortcutItem[] {
  return SHORTCUTS_COMMON.map((s) => ({
    keys: s.keys,
    action: locale === 'en' ? s.en : s.id,
    category: s.category,
  }));
}

export function getGuideIconsGlossary(locale: ExcatLocale): readonly GuideIconGlossaryItem[] {
  if (locale === 'en') {
    return [
      { iconId: 'split', name: 'Split', shortcut: 'Ctrl+B / S', desc: 'Cuts the selected clip into two pieces right at the playhead.' },
      { iconId: 'deleteLeft', name: 'Delete Left', shortcut: 'Q (Part 2)', desc: 'Trims the clip start edge up to the playhead cleanly.' },
      { iconId: 'deleteRight', name: 'Delete Right', shortcut: 'W (Part 2)', desc: 'Trims everything after the playhead on the selected clip.' },
      { iconId: 'magnet', name: 'Main Track Magnet', shortcut: 'P', desc: 'Automatically pulls trailing clips left when you delete a middle clip.' },
      { iconId: 'snap', name: 'Auto Snapping', shortcut: 'N', desc: 'Helps clip edges align cleanly to the playhead and neighboring clips.' },
      { iconId: 'linkage', name: 'Linkage', shortcut: 'L', desc: 'Keeps overlay text/audio aligned when editing main track footage.' },
      { iconId: 'freeze', name: 'Freeze Frame', desc: 'Captures the current video frame into a still hold segment (Part 2).' },
      { iconId: 'reverse', name: 'Reverse', desc: 'Plays the selected clip backwards smoothly from local cache (Part 2/5).' },
      { iconId: 'detach', name: 'Detach Audio', desc: 'Separates embedded video sound onto its own editable Audio track (Part 2).' },
    ];
  }
  return [
    { iconId: 'split', name: 'Split (Belah)', shortcut: 'Ctrl+B / S', desc: 'Membelah klip yang dipilih tepat pada posisi garis playhead.' },
    { iconId: 'deleteLeft', name: 'Potong Kiri', shortcut: 'Q (Part 2)', desc: 'Membuang bagian kiri klip hingga ke posisi playhead.' },
    { iconId: 'deleteRight', name: 'Potong Kanan', shortcut: 'W (Part 2)', desc: 'Membuang sisa kanan klip mulai dari posisi playhead.' },
    { iconId: 'magnet', name: 'Track Magnetik', shortcut: 'P', desc: 'Merapatkan klip berikutnya secara otomatis saat ada klip yang dihapus.' },
    { iconId: 'snap', name: 'Auto Snapping', shortcut: 'N', desc: 'Menempelkan tepi klip ke garis playhead/klip lain saat digeser.' },
    { iconId: 'linkage', name: 'Linkage', shortcut: 'L', desc: 'Menjaga audio & teks terkait tetap sejajar saat track utama berubah.' },
    { iconId: 'freeze', name: 'Freeze Frame', desc: 'Membekukan 1 frame video menjadi segmen diam (aktif di Part 2).' },
    { iconId: 'reverse', name: 'Reverse (Balik)', desc: 'Memutar klip secara mundur dari belakang (aktif di Part 2/5).' },
    { iconId: 'detach', name: 'Pisah Audio', desc: 'Memisahkan suara video menjadi klip audio terpisah agar bebas diedit (Part 2).' },
  ];
}
