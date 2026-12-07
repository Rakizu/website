// SPDX-License-Identifier: MIT

import { SFX_CATALOG_EXT } from './sfx-catalog-ext';
import { VOICE_FX_PRESETS_EXT, type VoiceEffectKind } from './voice-fx-presets';

export type SfxCategory = 'transition' | 'ui' | 'impact' | 'musical' | 'ambience';

export interface SfxPresetItem {
  readonly id: string;
  readonly category: SfxCategory;
  readonly nameId: string;
  readonly nameEn: string;
  readonly durationSec: number;
  readonly kind: 'whoosh' | 'pop' | 'impact' | 'chime' | 'noise' | 'sweep' | 'pulse';
  readonly f0: number;
  readonly f1: number;
  readonly file?: string;
  readonly license?: 'CC0-1.0';
  readonly source?: string;
}

const BASE_SFX: readonly SfxPresetItem[] = [
  { id: 'sfx_whoosh_soft', category: 'transition', nameId: 'Whoosh Halus', nameEn: 'Soft Whoosh', durationSec: 0.661, kind: 'whoosh', f0: 110, f1: 420, file: '/excat-audio/sfx/sfx_whoosh_soft.m4a', license: 'CC0-1.0', source: 'Kenney RPG Sounds (OpenGameArt CC0)' },
  { id: 'sfx_whip_pan', category: 'transition', nameId: 'Whip Pan Cepat', nameEn: 'Fast Whip Pan', durationSec: 0.4, kind: 'whoosh', f0: 220, f1: 880, file: '/excat-audio/sfx/sfx_whip_pan.m4a', license: 'CC0-1.0', source: 'Kenney RPG Sounds (OpenGameArt CC0)' },
  { id: 'sfx_swoosh_air', category: 'transition', nameId: 'Angin Lewat', nameEn: 'Air Swoosh', durationSec: 0.753, kind: 'whoosh', f0: 90, f1: 310, file: '/excat-audio/sfx/sfx_swoosh_air.m4a', license: 'CC0-1.0', source: 'Kenney RPG Sounds (OpenGameArt CC0)' },
  { id: 'sfx_riser_cine', category: 'transition', nameId: 'Riser Sinematik', nameEn: 'Cinema Riser', durationSec: 0.245, kind: 'sweep', f0: 120, f1: 960, file: '/excat-audio/sfx/sfx_riser_cine.wav', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_page_turn', category: 'transition', nameId: 'Balik Halaman', nameEn: 'Page Turn', durationSec: 0.769, kind: 'noise', f0: 600, f1: 240, file: '/excat-audio/sfx/sfx_page_turn.m4a', license: 'CC0-1.0', source: 'Kenney RPG Sounds (OpenGameArt CC0)' },
  { id: 'sfx_pop_bubble', category: 'ui', nameId: 'Pop Gelembung', nameEn: 'Bubble Pop', durationSec: 0.202, kind: 'pop', f0: 640, f1: 240, file: '/excat-audio/sfx/sfx_pop_bubble.wav', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_click_ui', category: 'ui', nameId: 'Klik Tombol', nameEn: 'UI Click', durationSec: 0.115, kind: 'pop', f0: 1200, f1: 480, file: '/excat-audio/sfx/sfx_click_ui.wav', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_shutter_cam', category: 'ui', nameId: 'Shutter Kamera', nameEn: 'Camera Shutter', durationSec: 0.315, kind: 'noise', f0: 900, f1: 320, file: '/excat-audio/sfx/sfx_shutter_cam.wav', license: 'CC0-1.0', source: 'Kenney UI SFX Set (OpenGameArt CC0)' },
  { id: 'sfx_type_key', category: 'ui', nameId: 'Ketikan Keyboard', nameEn: 'Keystroke Tick', durationSec: 0.094, kind: 'noise', f0: 1400, f1: 700, file: '/excat-audio/sfx/sfx_type_key.wav', license: 'CC0-1.0', source: 'Kenney UI SFX Set (OpenGameArt CC0)' },
  { id: 'sfx_notify_ping', category: 'ui', nameId: 'Notifikasi Masuk', nameEn: 'Notify Ping', durationSec: 0.562, kind: 'chime', f0: 987, f1: 1318, file: '/excat-audio/sfx/sfx_notify_ping.wav', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_tick_clock', category: 'ui', nameId: 'Detik Jam', nameEn: 'Clock Tick', durationSec: 0.045, kind: 'pop', f0: 820, f1: 380, file: '/excat-audio/sfx/sfx_tick_clock.wav', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_ding_success', category: 'ui', nameId: 'Ding Berhasil', nameEn: 'Success Ding', durationSec: 0.501, kind: 'chime', f0: 1046, f1: 1568, file: '/excat-audio/sfx/sfx_ding_success.wav', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_impact_cine', category: 'impact', nameId: 'Benturan Sinema', nameEn: 'Cinema Impact', durationSec: 2.0, kind: 'impact', f0: 140, f1: 36, file: '/excat-audio/sfx/sfx_impact_cine.m4a', license: 'CC0-1.0', source: 'Kenney Sci-Fi Sounds (OpenGameArt CC0)' },
  { id: 'sfx_bass_drop', category: 'impact', nameId: 'Bass Drop Dalam', nameEn: 'Deep Bass Drop', durationSec: 1.0, kind: 'impact', f0: 110, f1: 28, file: '/excat-audio/sfx/sfx_bass_drop.m4a', license: 'CC0-1.0', source: 'Kenney Sci-Fi Sounds (OpenGameArt CC0)' },
  { id: 'sfx_thud_heavy', category: 'impact', nameId: 'Hentakan Berat', nameEn: 'Heavy Thud', durationSec: 0.415, kind: 'impact', f0: 165, f1: 44, file: '/excat-audio/sfx/sfx_thud_heavy.m4a', license: 'CC0-1.0', source: 'Kenney RPG Sounds (OpenGameArt CC0)' },
  { id: 'sfx_glitch_hit', category: 'impact', nameId: 'Glitch Digital', nameEn: 'Digital Glitch', durationSec: 0.025, kind: 'pulse', f0: 540, f1: 180, file: '/excat-audio/sfx/sfx_glitch_hit.wav', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_laser_zap', category: 'impact', nameId: 'Laser Cepat', nameEn: 'Laser Zap', durationSec: 1.907, kind: 'sweep', f0: 1400, f1: 160, file: '/excat-audio/sfx/sfx_laser_zap.mp3', license: 'CC0-1.0', source: 'Kenney Digital SFX Set (OpenGameArt CC0)' },
  { id: 'sfx_slam_door', category: 'impact', nameId: 'Dentuman Pintu', nameEn: 'Heavy Slam', durationSec: 0.612, kind: 'impact', f0: 190, f1: 48, file: '/excat-audio/sfx/sfx_slam_door.m4a', license: 'CC0-1.0', source: 'Kenney RPG Sounds (OpenGameArt CC0)' },
  { id: 'sfx_chime_warm', category: 'musical', nameId: 'Chime Hangat', nameEn: 'Warm Chime', durationSec: 0.713, kind: 'chime', f0: 784, f1: 1175, file: '/excat-audio/sfx/sfx_chime_warm.wav', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_bell_school', category: 'musical', nameId: 'Bel Cerah', nameEn: 'Bright Bell', durationSec: 0.132, kind: 'chime', f0: 880, f1: 1760, file: '/excat-audio/sfx/sfx_bell_school.wav', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_sparkle_up', category: 'musical', nameId: 'Kilau Naik', nameEn: 'Sparkle Up', durationSec: 0.522, kind: 'sweep', f0: 523, f1: 1568, file: '/excat-audio/sfx/sfx_sparkle_up.mp3', license: 'CC0-1.0', source: 'Kenney Digital SFX Set (OpenGameArt CC0)' },
  { id: 'sfx_alert_beep', category: 'musical', nameId: 'Beep Peringatan', nameEn: 'Alert Beep', durationSec: 0.165, kind: 'pulse', f0: 880, f1: 880, file: '/excat-audio/sfx/sfx_alert_beep.wav', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_vinyl_hiss', category: 'ambience', nameId: 'Krek Vinyl Retro', nameEn: 'Vinyl Crackle', durationSec: 1.481, kind: 'noise', f0: 320, f1: 180, file: '/excat-audio/sfx/sfx_vinyl_hiss.m4a', license: 'CC0-1.0', source: 'Kenney Casino Audio (OpenGameArt CC0)' },
  { id: 'sfx_wind_room', category: 'ambience', nameId: 'Angin Lembut', nameEn: 'Soft Wind Pad', durationSec: 5.0, kind: 'whoosh', f0: 140, f1: 190, file: '/excat-audio/sfx/sfx_wind_room.m4a', license: 'CC0-1.0', source: 'Kenney Sci-Fi Sounds (OpenGameArt CC0)' },
  { id: 'sfx_applause_sim', category: 'ambience', nameId: 'Tepuk Tangan Halus', nameEn: 'Light Applause', durationSec: 0.284, kind: 'chime', f0: 520, f1: 480, file: '/excat-audio/sfx/sfx_applause_sim.m4a', license: 'CC0-1.0', source: 'Kenney Short Jingles (OpenGameArt CC0)' },
];

export const SFX_CATALOG: readonly SfxPresetItem[] = [...BASE_SFX, ...SFX_CATALOG_EXT];

export const VOICE_CHANGER_PRESETS: readonly { readonly id: VoiceEffectKind; readonly labelId: string; readonly labelEn: string }[] = [
  { id: 'none', labelId: 'Normal (Asli)', labelEn: 'Normal' },
  { id: 'chipmunk', labelId: 'Tupai (Tinggi)', labelEn: 'Chipmunk' },
  { id: 'deep', labelId: 'Suara Berat', labelEn: 'Deep Voice' },
  { id: 'robot', labelId: 'Robot', labelEn: 'Robot' },
  { id: 'telephone', labelId: 'Telepon Jadul', labelEn: 'Telephone' },
  { id: 'echo', labelId: 'Gema Aula', labelEn: 'Hall Echo' },
  ...VOICE_FX_PRESETS_EXT,
];

/** Headless/offline smoothed transient fallback when DOM AudioContext fetch is unavailable. */
export function synthesizeSfxById(id: string, sampleRate = 48_000): Float32Array {
  const item = SFX_CATALOG.find((s) => s.id === id) ?? SFX_CATALOG[0];
  const len = Math.max(128, Math.round(Math.min(2, item.durationSec) * sampleRate));
  const out = new Float32Array(len);
  let lp = 0;

  for (let i = 0; i < len; i += 1) {
    const t = i / sampleRate;
    const u = i / len;
    const white = (((Math.imul(i + 13, 1664525) + 1013904223) >>> 16) & 255) / 127.5 - 1;
    lp = lp * 0.84 + white * 0.16;
    const env = Math.sin(Math.PI * Math.min(1, u)) * Math.exp(-u * (item.kind === 'impact' ? 4.5 : 2.5));
    const raw = item.kind === 'chime'
      ? 0.45 * Math.sin(2 * Math.PI * item.f0 * t) + 0.25 * Math.sin(2 * Math.PI * item.f1 * t)
      : item.kind === 'impact'
        ? 0.65 * Math.sin(2 * Math.PI * (item.f1 + (item.f0 - item.f1) * Math.exp(-t * 14)) * t) + 0.35 * lp
        : 0.75 * lp + 0.25 * Math.sin(2 * Math.PI * (item.f0 + (item.f1 - item.f0) * u) * t);
    out[i] = Math.max(-1, Math.min(1, raw * env));
  }
  return out;
}
