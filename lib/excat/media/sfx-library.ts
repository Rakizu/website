// SPDX-License-Identifier: MIT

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
}

export const SFX_CATALOG: readonly SfxPresetItem[] = [
  { id: 'sfx_whoosh_soft', category: 'transition', nameId: 'Whoosh Halus', nameEn: 'Soft Whoosh', durationSec: 0.45, kind: 'whoosh', f0: 110, f1: 420 },
  { id: 'sfx_whip_pan', category: 'transition', nameId: 'Whip Pan Cepat', nameEn: 'Fast Whip Pan', durationSec: 0.28, kind: 'whoosh', f0: 220, f1: 880 },
  { id: 'sfx_swoosh_air', category: 'transition', nameId: 'Angin Lewat', nameEn: 'Air Swoosh', durationSec: 0.55, kind: 'whoosh', f0: 90, f1: 310 },
  { id: 'sfx_riser_cine', category: 'transition', nameId: 'Riser Sinematik', nameEn: 'Cinema Riser', durationSec: 1.2, kind: 'sweep', f0: 120, f1: 960 },
  { id: 'sfx_page_turn', category: 'transition', nameId: 'Balik Halaman', nameEn: 'Page Turn', durationSec: 0.32, kind: 'noise', f0: 600, f1: 240 },
  { id: 'sfx_pop_bubble', category: 'ui', nameId: 'Pop Gelembung', nameEn: 'Bubble Pop', durationSec: 0.14, kind: 'pop', f0: 640, f1: 240 },
  { id: 'sfx_click_ui', category: 'ui', nameId: 'Klik Tombol', nameEn: 'UI Click', durationSec: 0.08, kind: 'pop', f0: 1200, f1: 480 },
  { id: 'sfx_shutter_cam', category: 'ui', nameId: 'Shutter Kamera', nameEn: 'Camera Shutter', durationSec: 0.18, kind: 'noise', f0: 900, f1: 320 },
  { id: 'sfx_type_key', category: 'ui', nameId: 'Ketikan Keyboard', nameEn: 'Keystroke Tick', durationSec: 0.07, kind: 'noise', f0: 1400, f1: 700 },
  { id: 'sfx_notify_ping', category: 'ui', nameId: 'Notifikasi Masuk', nameEn: 'Notify Ping', durationSec: 0.4, kind: 'chime', f0: 987, f1: 1318 },
  { id: 'sfx_tick_clock', category: 'ui', nameId: 'Detik Jam', nameEn: 'Clock Tick', durationSec: 0.1, kind: 'pop', f0: 820, f1: 380 },
  { id: 'sfx_ding_success', category: 'ui', nameId: 'Ding Berhasil', nameEn: 'Success Ding', durationSec: 0.55, kind: 'chime', f0: 1046, f1: 1568 },
  { id: 'sfx_impact_cine', category: 'impact', nameId: 'Benturan Sinema', nameEn: 'Cinema Impact', durationSec: 0.65, kind: 'impact', f0: 140, f1: 36 },
  { id: 'sfx_bass_drop', category: 'impact', nameId: 'Bass Drop Dalam', nameEn: 'Deep Bass Drop', durationSec: 0.9, kind: 'impact', f0: 110, f1: 28 },
  { id: 'sfx_thud_heavy', category: 'impact', nameId: 'Hentakan Berat', nameEn: 'Heavy Thud', durationSec: 0.35, kind: 'impact', f0: 165, f1: 44 },
  { id: 'sfx_glitch_hit', category: 'impact', nameId: 'Glitch Digital', nameEn: 'Digital Glitch', durationSec: 0.26, kind: 'pulse', f0: 540, f1: 180 },
  { id: 'sfx_laser_zap', category: 'impact', nameId: 'Laser Cepat', nameEn: 'Laser Zap', durationSec: 0.25, kind: 'sweep', f0: 1400, f1: 160 },
  { id: 'sfx_slam_door', category: 'impact', nameId: 'Dentuman Pintu', nameEn: 'Heavy Slam', durationSec: 0.48, kind: 'impact', f0: 190, f1: 48 },
  { id: 'sfx_chime_warm', category: 'musical', nameId: 'Chime Hangat', nameEn: 'Warm Chime', durationSec: 0.7, kind: 'chime', f0: 784, f1: 1175 },
  { id: 'sfx_bell_school', category: 'musical', nameId: 'Bel Cerah', nameEn: 'Bright Bell', durationSec: 0.85, kind: 'chime', f0: 880, f1: 1760 },
  { id: 'sfx_sparkle_up', category: 'musical', nameId: 'Kilau Naik', nameEn: 'Sparkle Up', durationSec: 0.6, kind: 'sweep', f0: 523, f1: 1568 },
  { id: 'sfx_alert_beep', category: 'musical', nameId: 'Beep Peringatan', nameEn: 'Alert Beep', durationSec: 0.36, kind: 'pulse', f0: 880, f1: 880 },
  { id: 'sfx_vinyl_hiss', category: 'ambience', nameId: 'Krek Vinyl Retro', nameEn: 'Vinyl Crackle', durationSec: 1.5, kind: 'noise', f0: 320, f1: 180 },
  { id: 'sfx_wind_room', category: 'ambience', nameId: 'Angin Lembut', nameEn: 'Soft Wind Pad', durationSec: 1.6, kind: 'whoosh', f0: 140, f1: 190 },
  { id: 'sfx_applause_sim', category: 'ambience', nameId: 'Tepuk Tangan Halus', nameEn: 'Light Applause', durationSec: 1.4, kind: 'noise', f0: 520, f1: 480 },
];

export const VOICE_CHANGER_PRESETS: readonly { readonly id: 'none' | 'chipmunk' | 'robot' | 'telephone' | 'deep' | 'echo'; readonly labelId: string; readonly labelEn: string }[] = [
  { id: 'none', labelId: 'Normal (Asli)', labelEn: 'Normal' },
  { id: 'chipmunk', labelId: 'Tupai (Tinggi)', labelEn: 'Chipmunk' },
  { id: 'deep', labelId: 'Suara Berat', labelEn: 'Deep Voice' },
  { id: 'robot', labelId: 'Robot', labelEn: 'Robot' },
  { id: 'telephone', labelId: 'Telepon Jadul', labelEn: 'Telephone' },
  { id: 'echo', labelId: 'Gema Aula', labelEn: 'Hall Echo' },
];

export function synthesizeSfxById(id: string, sampleRate = 48_000): Float32Array {
  const item = SFX_CATALOG.find((s) => s.id === id) ?? SFX_CATALOG[0];
  const len = Math.max(128, Math.round(item.durationSec * sampleRate));
  const out = new Float32Array(len);

  for (let i = 0; i < len; i += 1) {
    const t = i / sampleRate;
    const u = i / len;
    const hash = (((Math.imul(i + 13, 1664525) + 1013904223) >>> 16) & 255) / 127.5 - 1;
    let val = 0;

    if (item.kind === 'whoosh') {
      const env = Math.sin(Math.PI * u);
      const freq = item.f0 + (item.f1 - item.f0) * u;
      val = env * (0.42 * hash + 0.4 * Math.sin(2 * Math.PI * freq * t));
    } else if (item.kind === 'pop') {
      const env = Math.exp(-u * 6.5);
      const freq = item.f0 + (item.f1 - item.f0) * u;
      val = env * Math.sin(2 * Math.PI * freq * t) * 0.85;
    } else if (item.kind === 'impact') {
      const env = Math.exp(-t * 7.2);
      const freq = item.f1 + (item.f0 - item.f1) * Math.exp(-t * 10);
      val = env * (0.85 * Math.sin(2 * Math.PI * freq * t) + 0.12 * hash * Math.exp(-t * 18));
    } else if (item.kind === 'chime') {
      const env = Math.exp(-t * 4.8);
      val = env * (0.55 * Math.sin(2 * Math.PI * item.f0 * t) + 0.35 * Math.sin(2 * Math.PI * item.f1 * t));
    } else if (item.kind === 'sweep') {
      const env = Math.sin(Math.PI * Math.min(1, u * 1.1));
      const freq = item.f0 * Math.pow(Math.max(0.1, item.f1 / Math.max(1, item.f0)), u);
      val = env * 0.65 * Math.sin(2 * Math.PI * freq * t);
    } else if (item.kind === 'pulse') {
      const env = Math.exp(-u * 4.5);
      const sq = Math.sin(2 * Math.PI * item.f0 * t) >= 0 ? 1 : -1;
      val = env * 0.45 * sq * (0.5 + 0.5 * Math.sin(2 * Math.PI * 18 * t));
    } else {
      const env = Math.sin(Math.PI * u) * (item.category === 'ui' ? Math.exp(-u * 5) : 0.6);
      val = env * (0.55 * hash + 0.25 * Math.sin(2 * Math.PI * item.f0 * t));
    }
    out[i] = Math.max(-1, Math.min(1, val));
  }
  return out;
}
