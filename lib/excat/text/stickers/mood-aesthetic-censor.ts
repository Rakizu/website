// SPDX-License-Identifier: MIT

import type { ExtendedStickerEntry } from './cta-word-ui';

export const STICKERS_MOOD_AESTHETIC_CENSOR: readonly ExtendedStickerEntry[] = [
  { id: 'stk:hand-arrow', name: 'Hand-Drawn Arrow', category: 'mood', tier: 'free', labelText: '➜', bg: 'transparent', accent: '#FACC15' },
  { id: 'stk:neon-arrow', name: 'Neon Arrow', category: 'mood', tier: 'free', labelText: '➤', bg: 'transparent', accent: '#00D4DA' },
  { id: 'stk:checkmark', name: 'Checkmark Stamp', category: 'mood', tier: 'free', labelText: '✓ DONE', bg: '#10B981', accent: '#FFFFFF' },
  { id: 'stk:polaroid-frame', name: 'Polaroid Frame', category: 'aesthetic', tier: 'free', labelText: 'MEMORY', bg: 'transparent', accent: '#F8FAFC' },
  { id: 'stk:torn-paper', name: 'Torn Paper Tape', category: 'aesthetic', tier: 'free', labelText: 'SCRAP', bg: '#E5E7EB', accent: '#18181B' },
  { id: 'stk:washi-tape', name: 'Holographic Washi Tape', category: 'aesthetic', tier: 'pro', labelText: 'TAPE', bg: '#38BDF8', accent: '#FDE047' },
  { id: 'stk:confetti', name: 'Confetti Celebration', category: 'doodle', tier: 'free', labelText: '★ POP ★', bg: 'transparent', accent: '#F59E0B' },
  { id: 'stk:blur-box', name: 'Privacy Blur Box', category: 'censor', tier: 'free', labelText: 'BLUR', bg: 'rgba(24,24,27,0.82)', accent: '#A1A1AA' },
  { id: 'stk:pixel-bar', name: 'Pixel Censor Bar', category: 'censor', tier: 'free', labelText: '▓▓▓', bg: '#18181B', accent: '#71717A' },
  { id: 'stk:censor-bar', name: 'Black Censor Bar', category: 'censor', tier: 'free', labelText: 'REDACTED', bg: '#000000', accent: '#000000' },
];
