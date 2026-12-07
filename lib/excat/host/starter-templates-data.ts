// SPDX-License-Identifier: MIT

import type { TitleSpec } from '../core/types';

export type StarterTemplateCategory = 'reels' | 'cinema' | 'news' | 'promo' | 'retro';

export interface StarterTemplateRecipe {
  readonly id: string;
  readonly category: StarterTemplateCategory;
  readonly nameId: string;
  readonly nameEn: string;
  readonly descId: string;
  readonly descEn: string;
  readonly width: number;
  readonly height: number;
  readonly slots: number;
  readonly clipSec: number;
  readonly filterId: string;
  readonly stylizeId?: string;
  readonly transitionId?: string;
  readonly animationId?: string;
  readonly speedPresetId?: 'montage' | 'hero' | 'velocity' | 'dolly-ease';
  readonly titleText?: string;
  readonly titlePatch?: Partial<TitleSpec>;
  readonly captionText?: string;
}

export const STARTER_RECIPE_LIST: readonly StarterTemplateRecipe[] = [
  {
    id: 'tpl_reels_dump', category: 'reels', nameId: 'Reels Photo Dump Beat', nameEn: 'Reels Photo Dump Beat',
    descId: '5 klip cepat + Whip Pan + 2-Frame Flash', descEn: '5 fast beat slots + Whip Pan + Flash',
    width: 1080, height: 1920, slots: 5, clipSec: 1.5, filterId: 'filter:crisp-daylight',
    stylizeId: 'fx:flash', transitionId: 'transition:whip-left', animationId: 'anim:bounce-pop',
    titleText: 'WEEKEND RECAP', titlePatch: { color: '#FDE047', strokeWidth: 6, size: 0.068 },
  },
  {
    id: 'tpl_velocity', category: 'reels', nameId: 'Velocity Jedag-Jedug', nameEn: 'Velocity Beat Ramp',
    descId: '4 klip + Kurva Velocity + RGB Flash', descEn: '4 slots + Velocity speed ramp + RGB Flash',
    width: 1080, height: 1920, slots: 4, clipSec: 2, filterId: 'filter:cyber-neon',
    stylizeId: 'fx:rgb-flash', transitionId: 'transition:flash-glare', speedPresetId: 'velocity',
    titleText: 'BEAT DROP', titlePatch: { color: '#00D4DA', strokeWidth: 5, size: 0.072 },
  },
  {
    id: 'tpl_dolly_cam', category: 'cinema', nameId: 'Dolly Camera 3D Zoom', nameEn: 'Dolly Camera Push-In',
    descId: '3 klip + Dolly Push-In halus + Teal Orange', descEn: '3 clips + smooth Dolly Push-In + Teal Orange',
    width: 1920, height: 1080, slots: 3, clipSec: 3.5, filterId: 'filter:teal-orange',
    stylizeId: 'fx:hdr-clarity', transitionId: 'transition:blur-dissolve', animationId: 'anim:dolly-zoom-in',
    speedPresetId: 'dolly-ease', titleText: 'MOMEN SINEMATIK', titlePatch: { font: 'Playfair Display', size: 0.082 },
  },
  {
    id: 'tpl_color_grade', category: 'cinema', nameId: 'Showcase Color Grading', nameEn: 'Color Grading Showcase',
    descId: '3 klip + Kodak Gold + Halation + Luma Wipe', descEn: '3 clips + Kodak Gold + Halation + Luma Wipe',
    width: 1920, height: 1080, slots: 3, clipSec: 3, filterId: 'filter:kodak-gold',
    stylizeId: 'fx:halation', transitionId: 'transition:luma-wipe', animationId: 'anim:dolly-pull-out',
    titleText: 'FILM GRADE 35MM', titlePatch: { font: 'Playfair Display', color: '#FDE68A', size: 0.065 },
  },
  {
    id: 'tpl_glow_up', category: 'reels', nameId: 'Glow-Up Before & After', nameEn: 'Glow-Up Reveal',
    descId: '2 klip + Doors Open Reveal + Impact Punch', descEn: '2 clips + Doors Open Reveal + Impact Punch',
    width: 1080, height: 1920, slots: 2, clipSec: 3, filterId: 'filter:soft-portrait',
    stylizeId: 'fx:impact-zoom', transitionId: 'transition:doors-open', animationId: 'anim:zoom-in',
    titleText: 'BEFORE → AFTER', titlePatch: { color: '#FACC15', strokeWidth: 6, size: 0.064 },
  },
  {
    id: 'tpl_liputan_berita', category: 'news', nameId: 'Liputan & Berita Sekolah', nameEn: 'News & Documentation',
    descId: '3 klip + Lower-Third + Clean Subtitle', descEn: '3 clips + Lower-Third + Clean Subtitle',
    width: 1920, height: 1080, slots: 3, clipSec: 3.5, filterId: 'filter:studio-clean',
    transitionId: 'transition:dissolve', animationId: 'anim:slide-right',
    titleText: 'LAPORAN UTAMA · REDAKSI', titlePatch: { align: 'left', bgEnabled: true, bgColor: '#1B45B4', size: 0.044 },
    captionText: 'Selamat datang di liputan kegiatan terbaru.',
  },
  {
    id: 'tpl_travel_vlog', category: 'cinema', nameId: 'Cinematic Travel Vlog', nameEn: 'Cinematic Travel Vlog',
    descId: '4 klip + Golden Hour + Lens Flare + Burn', descEn: '4 clips + Golden Hour + Flare + Film Burn',
    width: 1920, height: 1080, slots: 4, clipSec: 2.8, filterId: 'filter:golden-hour',
    stylizeId: 'fx:lens-flare', transitionId: 'transition:burn', animationId: 'anim:dolly-zoom-in',
    titleText: 'EXPLORE BEYOND', titlePatch: { font: 'Playfair Display', size: 0.075 },
  },
  {
    id: 'tpl_podcast_reels', category: 'reels', nameId: 'Podcast & Talking Head', nameEn: 'Podcast Talking Reels',
    descId: '1 klip vertikal + Blur Frame + Hormozi Caption', descEn: '1 vertical slot + Blur Frame + Hormozi Caption',
    width: 1080, height: 1920, slots: 1, clipSec: 8, filterId: 'filter:warm-skin',
    stylizeId: 'fx:blur-frame', captionText: 'TIPS PENTING HARI INI!',
  },
  {
    id: 'tpl_promo_produk', category: 'promo', nameId: 'Promo Produk & Poster', nameEn: 'Product Promo 1:1',
    descId: '4 klip 1:1 + HDR Vivid + Page Slide', descEn: '4 square slots + HDR Vivid + Page Slide',
    width: 1080, height: 1080, slots: 4, clipSec: 2, filterId: 'filter:hdr-vivid',
    transitionId: 'transition:page-slide', animationId: 'anim:bounce-pop',
    titleText: 'PENAWARAN SPESIAL', titlePatch: { color: '#FFFFFF', bgEnabled: true, bgColor: '#009BA0', size: 0.062 },
  },
  {
    id: 'tpl_tutorial_edu', category: 'news', nameId: 'Tutorial & Edukasi Cepat', nameEn: 'Quick Tutorial Steps',
    descId: '3 klip + Fresh Clean + Animasi Typewriter', descEn: '3 clips + Fresh tone + Typewriter Note',
    width: 1920, height: 1080, slots: 3, clipSec: 3, filterId: 'filter:fresh',
    transitionId: 'transition:wipe-left', animationId: 'anim:typewriter',
    titleText: 'Langkah 01 · Persiapan', titlePatch: { font: 'JetBrains Mono', color: '#00D4DA', bgEnabled: true, bgColor: '#161619', size: 0.048 },
  },
  {
    id: 'tpl_retro_vhs', category: 'retro', nameId: 'Retro VHS Nostalgia', nameEn: 'Retro 90s VHS Tape',
    descId: '4 klip + VHS Tracking + Old Film + Glitch', descEn: '4 clips + VHS Tracking + Old Film + Glitch',
    width: 1080, height: 1920, slots: 4, clipSec: 2.2, filterId: 'filter:retro-90s',
    stylizeId: 'fx:vhs-tracking', transitionId: 'transition:glitch-cut', animationId: 'anim:glitch-in',
    titleText: 'REC ● 1998-08-17', titlePatch: { font: 'JetBrains Mono', color: '#FDE047', size: 0.046 },
  },
  {
    id: 'tpl_intro_outro', category: 'promo', nameId: 'Intro & Outro Profil', nameEn: 'Channel Intro & Outro',
    descId: '2 klip + Spin Transition + Neon Edge', descEn: '2 clips + Spin Transition + Neon Outline',
    width: 1920, height: 1080, slots: 2, clipSec: 3, filterId: 'filter:tokyo-night',
    stylizeId: 'fx:neon-outline', transitionId: 'transition:spin-cw', animationId: 'anim:3d-slant',
    titleText: 'EXCAT STUDIO', titlePatch: { color: '#00D4DA', strokeWidth: 5, shadowColor: '#00D4DA', shadowBlur: 16, size: 0.09 },
  },
  {
    id: 'tpl_event_wisuda', category: 'news', nameId: 'Highlight Acara & Wisuda', nameEn: 'Event & Graduation Reel',
    descId: '4 klip + Warm Film + Corona Glow + White Flash', descEn: '4 clips + Warm Film + Corona Glow + White Flash',
    width: 1920, height: 1080, slots: 4, clipSec: 2.5, filterId: 'filter:warm-film',
    stylizeId: 'fx:corona-glow', transitionId: 'transition:flash-white', animationId: 'anim:fade-in',
    titleText: 'KELULUSAN & APRESIASI', titlePatch: { font: 'Playfair Display', color: '#FEF08A', size: 0.072 },
  },
  {
    id: 'tpl_lyric_quote', category: 'retro', nameId: 'Lyric & Quote Estetik', nameEn: 'Aesthetic Lyric Quote',
    descId: '2 klip + Pastel Dream + Tilt-Shift + Typewriter', descEn: '2 clips + Pastel Dream + Tilt-Shift + Typewriter',
    width: 1080, height: 1920, slots: 2, clipSec: 4, filterId: 'filter:pastel-dream',
    stylizeId: 'fx:tilt-shift', transitionId: 'transition:blur-dissolve', animationId: 'anim:typewriter',
    captionText: 'Setiap momen kecil punya cerita besar.',
  },
];
