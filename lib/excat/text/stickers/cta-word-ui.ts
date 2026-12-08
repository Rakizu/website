// SPDX-License-Identifier: MIT

export interface ExtendedStickerEntry {
  readonly id: string;
  readonly name: string;
  readonly category: 'cta' | 'wordart' | 'vlog_ui' | 'mood' | 'aesthetic' | 'doodle' | 'censor';
  readonly tier: 'free' | 'pro';
  readonly labelText: string;
  readonly bg: string;
  readonly accent: string;
}

export const STICKERS_CTA_WORD_UI: readonly ExtendedStickerEntry[] = [
  { id: 'stk:subscribe', name: 'Subscribe Button', category: 'cta', tier: 'free', labelText: 'SUBSCRIBE', bg: '#DC2626', accent: '#FFFFFF' },
  { id: 'stk:like-bell', name: 'Like & Bell', category: 'cta', tier: 'free', labelText: 'LIKE & BELL', bg: '#18181B', accent: '#FACC15' },
  { id: 'stk:countdown-321', name: 'Countdown 3-2-1', category: 'cta', tier: 'free', labelText: '3 · 2 · 1', bg: '#09090B', accent: '#00D4DA' },
  { id: 'stk:loading-bar', name: 'Loading Bar', category: 'cta', tier: 'free', labelText: 'LOADING...', bg: '#18181B', accent: '#34D399' },
  { id: 'stk:word-new', name: 'Word Art NEW', category: 'wordart', tier: 'free', labelText: 'NEW!', bg: '#FACC15', accent: '#09090B' },
  { id: 'stk:word-sale', name: 'Word Art SALE', category: 'wordart', tier: 'free', labelText: 'SALE 50%', bg: '#EF4444', accent: '#FFFFFF' },
  { id: 'stk:word-hot', name: 'Word Art HOT', category: 'wordart', tier: 'free', labelText: 'HOT!', bg: '#EA580C', accent: '#FEF08A' },
  { id: 'stk:word-omg', name: 'Word Art OMG', category: 'wordart', tier: 'free', labelText: 'OMG!', bg: '#7C3AED', accent: '#FFFFFF' },
  { id: 'stk:word-breaking', name: 'Breaking News Bar', category: 'wordart', tier: 'free', labelText: 'BREAKING NEWS', bg: '#991B1B', accent: '#FFFFFF' },
  { id: 'stk:rec-dot', name: 'REC Recording Dot', category: 'vlog_ui', tier: 'free', labelText: '● REC', bg: 'rgba(9,9,11,0.72)', accent: '#EF4444' },
  { id: 'stk:battery', name: 'Camera Battery HUD', category: 'vlog_ui', tier: 'free', labelText: 'BAT 92%', bg: 'rgba(9,9,11,0.72)', accent: '#34D399' },
  { id: 'stk:focus-frame', name: 'Camera Focus Frame', category: 'vlog_ui', tier: 'free', labelText: '[ + ] AF', bg: 'transparent', accent: '#00D4DA' },
  { id: 'stk:audio-spectrum', name: 'Audio Spectrum Reactive Pro', category: 'vlog_ui', tier: 'pro', labelText: 'SPECTRUM', bg: 'rgba(11,11,14,0.68)', accent: '#00D4DA' },
];
