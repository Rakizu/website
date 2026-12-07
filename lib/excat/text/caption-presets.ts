// SPDX-License-Identifier: MIT

import type { TitleSpec } from '../core/types';

export interface TextStylePresetItem {
  readonly id: string;
  readonly nameId: string;
  readonly nameEn: string;
  readonly sampleText: string;
  readonly patch: Partial<TitleSpec>;
  readonly defaultAnimationId?: string;
}

export const CAPCUT_CAPTION_PRESETS: readonly TextStylePresetItem[] = [
  {
    id: 'cap:hormozi',
    nameId: 'Hormozi Pop',
    nameEn: 'Hormozi Pop',
    sampleText: 'BUAT VIDEO KEREN',
    patch: { font: 'Poppins', weight: 800, color: '#FACC15', strokeColor: '#000000', strokeWidth: 7, shadowBlur: 12, bgEnabled: false, size: 0.068 },
  },
  {
    id: 'cap:box-karaoke',
    nameId: 'Kotak Karaoke',
    nameEn: 'Box Karaoke',
    sampleText: 'Highlight Kata',
    patch: { font: 'Inter', weight: 800, color: '#FFFFFF', strokeColor: '#071316', strokeWidth: 2, bgEnabled: true, bgColor: '#009BA0', shadowBlur: 0, size: 0.056 },
  },
  {
    id: 'cap:neon-glow',
    nameId: 'Neon Cyber',
    nameEn: 'Neon Cyber',
    sampleText: 'NEON REELS',
    patch: { font: 'Inter', weight: 800, color: '#00D4DA', strokeColor: '#0B0B0E', strokeWidth: 4, shadowColor: '#00D4DA', shadowBlur: 16, bgEnabled: false, size: 0.064 },
  },
  {
    id: 'cap:editorial',
    nameId: 'Minimalis Bersih',
    nameEn: 'Editorial Clean',
    sampleText: 'Subtitle rapi dan jelas',
    patch: { font: 'Inter', weight: 600, color: '#F4F4F5', strokeColor: '#000000', strokeWidth: 2, bgEnabled: true, bgColor: '#111218', shadowBlur: 4, size: 0.046 },
  },
  {
    id: 'cap:news-line',
    nameId: 'Liputan Berita',
    nameEn: 'News Broadcast',
    sampleText: 'LAPORAN UTAMA HARI INI',
    patch: { font: 'Inter', weight: 700, color: '#FFFFFF', strokeColor: '#0F172A', strokeWidth: 2, bgEnabled: true, bgColor: '#1B45B4', shadowBlur: 0, align: 'left', size: 0.044 },
  },
];

export const CAPCUT_TITLE_PRESETS: readonly TextStylePresetItem[] = [
  {
    id: 'ttl:dolly-cinema',
    nameId: 'Judul Sinematik',
    nameEn: 'Cinema Title',
    sampleText: 'MOMEN TAK TERLUPAKAN',
    patch: { font: 'Playfair Display', weight: 700, color: '#F8FAFC', strokeWidth: 0, shadowBlur: 14, bgEnabled: false, size: 0.085 },
    defaultAnimationId: 'anim:fade-in',
  },
  {
    id: 'ttl:lower-third',
    nameId: 'Lower-Third Nama',
    nameEn: 'Lower-Third Tag',
    sampleText: 'Narasumber · Dokumentasi',
    patch: { font: 'Inter', weight: 700, color: '#FFFFFF', bgEnabled: true, bgColor: '#0F172A', strokeWidth: 0, align: 'left', size: 0.044 },
    defaultAnimationId: 'anim:slide-right',
  },
  {
    id: 'ttl:typewriter',
    nameId: 'Catatan Ketik',
    nameEn: 'Typewriter Note',
    sampleText: 'Langkah 01 · Mulai Rekam',
    patch: { font: 'JetBrains Mono', weight: 600, color: '#00D4DA', bgEnabled: true, bgColor: '#161619', strokeWidth: 0, size: 0.05 },
    defaultAnimationId: 'anim:typewriter',
  },
  {
    id: 'ttl:hook-banner',
    nameId: 'Hook Viral Kuning',
    nameEn: 'Viral Hook Banner',
    sampleText: 'WAJIB TONTON SAMPAI HABIS!',
    patch: { font: 'Poppins', weight: 800, color: '#FDE047', strokeColor: '#000000', strokeWidth: 6, shadowBlur: 10, bgEnabled: false, size: 0.072 },
    defaultAnimationId: 'anim:bounce-pop',
  },
];

export function applyTypewriterSlice(text: string, progress: number): string {
  const clamped = Math.max(0, Math.min(1, progress));
  if (clamped >= 0.999) return text;
  const count = Math.max(1, Math.round(text.length * clamped));
  return text.slice(0, count);
}
