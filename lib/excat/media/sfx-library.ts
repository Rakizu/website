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
  readonly file?: string;
  readonly license?: 'CC0-1.0';
  readonly source?: string;
}

const BASE_SFX: readonly SfxPresetItem[] = [
  { id: 'sfx_whoosh_soft', category: 'transition', nameId: 'Whoosh Halus', nameEn: 'Soft Whoosh', durationSec: 0.661, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159370/excat/v1/audio/sfx/transition/sfx-whoosh-soft-bbed8349.mp3', license: 'CC0-1.0', source: 'Kenney RPG Sounds (OpenGameArt CC0)' },
  { id: 'sfx_whip_pan', category: 'transition', nameId: 'Whip Pan Cepat', nameEn: 'Fast Whip Pan', durationSec: 0.4, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159372/excat/v1/audio/sfx/transition/sfx-whip-pan-24479566.mp3', license: 'CC0-1.0', source: 'Kenney RPG Sounds (OpenGameArt CC0)' },
  { id: 'sfx_swoosh_air', category: 'transition', nameId: 'Angin Lewat', nameEn: 'Air Swoosh', durationSec: 0.753, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159372/excat/v1/audio/sfx/transition/sfx-swoosh-air-748e250a.mp3', license: 'CC0-1.0', source: 'Kenney RPG Sounds (OpenGameArt CC0)' },
  { id: 'sfx_riser_cine', category: 'transition', nameId: 'Riser Sinematik', nameEn: 'Cinema Riser', durationSec: 0.245, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159372/excat/v1/audio/sfx/transition/sfx-riser-cine-43e959cf.mp3', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_page_turn', category: 'transition', nameId: 'Balik Halaman', nameEn: 'Page Turn', durationSec: 0.769, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159373/excat/v1/audio/sfx/transition/sfx-page-turn-8884ace3.mp3', license: 'CC0-1.0', source: 'Kenney RPG Sounds (OpenGameArt CC0)' },
  { id: 'sfx_pop_bubble', category: 'ui', nameId: 'Pop Gelembung', nameEn: 'Bubble Pop', durationSec: 0.202, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159375/excat/v1/audio/sfx/ui/sfx-pop-bubble-32200161.mp3', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_click_ui', category: 'ui', nameId: 'Klik Tombol', nameEn: 'UI Click', durationSec: 0.115, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159376/excat/v1/audio/sfx/ui/sfx-click-ui-fe930098.mp3', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_shutter_cam', category: 'ui', nameId: 'Shutter Kamera', nameEn: 'Camera Shutter', durationSec: 0.315, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159375/excat/v1/audio/sfx/ui/sfx-shutter-cam-e06912d6.mp3', license: 'CC0-1.0', source: 'Kenney UI SFX Set (OpenGameArt CC0)' },
  { id: 'sfx_type_key', category: 'ui', nameId: 'Ketikan Keyboard', nameEn: 'Keystroke Tick', durationSec: 0.094, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159376/excat/v1/audio/sfx/ui/sfx-type-key-e8ab826c.mp3', license: 'CC0-1.0', source: 'Kenney UI SFX Set (OpenGameArt CC0)' },
  { id: 'sfx_notify_ping', category: 'ui', nameId: 'Notifikasi Masuk', nameEn: 'Notify Ping', durationSec: 0.562, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159377/excat/v1/audio/sfx/ui/sfx-notify-ping-baa5238d.mp3', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_tick_clock', category: 'ui', nameId: 'Detik Jam', nameEn: 'Clock Tick', durationSec: 0.045, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159377/excat/v1/audio/sfx/ui/sfx-tick-clock-55e02237.mp3', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_ding_success', category: 'ui', nameId: 'Ding Berhasil', nameEn: 'Success Ding', durationSec: 0.501, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159377/excat/v1/audio/sfx/ui/sfx-ding-success-d76eabcb.mp3', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_impact_cine', category: 'impact', nameId: 'Benturan Sinema', nameEn: 'Cinema Impact', durationSec: 2.0, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159379/excat/v1/audio/sfx/impact/sfx-impact-cine-a4a488d6.mp3', license: 'CC0-1.0', source: 'Kenney Sci-Fi Sounds (OpenGameArt CC0)' },
  { id: 'sfx_bass_drop', category: 'impact', nameId: 'Bass Drop Dalam', nameEn: 'Deep Bass Drop', durationSec: 1.0, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159380/excat/v1/audio/sfx/impact/sfx-bass-drop-d30e7ad4.mp3', license: 'CC0-1.0', source: 'Kenney Sci-Fi Sounds (OpenGameArt CC0)' },
  { id: 'sfx_thud_heavy', category: 'impact', nameId: 'Hentakan Berat', nameEn: 'Heavy Thud', durationSec: 0.415, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159380/excat/v1/audio/sfx/impact/sfx-thud-heavy-6b97f02b.mp3', license: 'CC0-1.0', source: 'Kenney RPG Sounds (OpenGameArt CC0)' },
  { id: 'sfx_glitch_hit', category: 'impact', nameId: 'Glitch Digital', nameEn: 'Digital Glitch', durationSec: 0.025, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159381/excat/v1/audio/sfx/impact/sfx-glitch-hit-9e800d2f.mp3', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_laser_zap', category: 'impact', nameId: 'Laser Cepat', nameEn: 'Laser Zap', durationSec: 1.907, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159381/excat/v1/audio/sfx/impact/sfx-laser-zap-de163e7b.mp3', license: 'CC0-1.0', source: 'Kenney Digital SFX Set (OpenGameArt CC0)' },
  { id: 'sfx_slam_door', category: 'impact', nameId: 'Dentuman Pintu', nameEn: 'Heavy Slam', durationSec: 0.612, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159382/excat/v1/audio/sfx/impact/sfx-slam-door-51f5dd23.mp3', license: 'CC0-1.0', source: 'Kenney RPG Sounds (OpenGameArt CC0)' },
  { id: 'sfx_chime_warm', category: 'musical', nameId: 'Chime Hangat', nameEn: 'Warm Chime', durationSec: 0.713, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159385/excat/v1/audio/sfx/musical/sfx-chime-warm-b6118f4e.mp3', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_bell_school', category: 'musical', nameId: 'Bel Cerah', nameEn: 'Bright Bell', durationSec: 0.132, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159384/excat/v1/audio/sfx/musical/sfx-bell-school-6a70ca65.mp3', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_sparkle_up', category: 'musical', nameId: 'Kilau Naik', nameEn: 'Sparkle Up', durationSec: 0.522, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159385/excat/v1/audio/sfx/musical/sfx-sparkle-up-50041902.mp3', license: 'CC0-1.0', source: 'Kenney Digital SFX Set (OpenGameArt CC0)' },
  { id: 'sfx_alert_beep', category: 'musical', nameId: 'Beep Peringatan', nameEn: 'Alert Beep', durationSec: 0.165, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159386/excat/v1/audio/sfx/musical/sfx-alert-beep-1fa0e27e.mp3', license: 'CC0-1.0', source: 'Kenney Interface Sounds (CC0-1.0)' },
  { id: 'sfx_vinyl_hiss', category: 'ambience', nameId: 'Krek Vinyl Retro', nameEn: 'Vinyl Crackle', durationSec: 1.481, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159387/excat/v1/audio/sfx/ambience/sfx-vinyl-hiss-86d6e077.mp3', license: 'CC0-1.0', source: 'Kenney Casino Audio (OpenGameArt CC0)' },
  { id: 'sfx_wind_room', category: 'ambience', nameId: 'Angin Lembut', nameEn: 'Soft Wind Pad', durationSec: 5.0, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159388/excat/v1/audio/sfx/ambience/sfx-wind-room-40f9e2b6.mp3', license: 'CC0-1.0', source: 'Kenney Sci-Fi Sounds (OpenGameArt CC0)' },
  { id: 'sfx_applause_sim', category: 'ambience', nameId: 'Tepuk Tangan Halus', nameEn: 'Light Applause', durationSec: 0.284, file: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1797159388/excat/v1/audio/sfx/ambience/sfx-applause-sim-414ae5d8.mp3', license: 'CC0-1.0', source: 'Kenney Short Jingles (OpenGameArt CC0)' },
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
