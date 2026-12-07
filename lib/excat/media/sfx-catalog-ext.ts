// SPDX-License-Identifier: MIT

import type { SfxPresetItem } from './sfx-library';

export const SFX_CATALOG_EXT: readonly SfxPresetItem[] = [
  { id: 'sfx_boing', category: 'ui', nameId: 'Boing Komedi', nameEn: 'Comedy Boing', durationSec: 0.42, kind: 'sweep', f0: 180, f1: 520 },
  { id: 'sfx_record_scratch', category: 'transition', nameId: 'Gores Vinyl', nameEn: 'Record Scratch', durationSec: 0.35, kind: 'noise', f0: 950, f1: 210 },
  { id: 'sfx_cartoon_pop', category: 'ui', nameId: 'Pop Kartun', nameEn: 'Cartoon Pop', durationSec: 0.12, kind: 'pop', f0: 480, f1: 920 },
  { id: 'sfx_cam_flash', category: 'ui', nameId: 'Kilat Kamera', nameEn: 'Camera Flash', durationSec: 0.22, kind: 'noise', f0: 1250, f1: 420 },
  { id: 'sfx_type_burst', category: 'ui', nameId: 'Ketikan Cepat', nameEn: 'Typewriter Burst', durationSec: 0.65, kind: 'pulse', f0: 1150, f1: 680 },
  { id: 'sfx_boom_drama', category: 'impact', nameId: 'Boom Dramatis', nameEn: 'Dramatic Boom', durationSec: 1.4, kind: 'impact', f0: 130, f1: 28 },
  { id: 'sfx_sub_drop', category: 'impact', nameId: 'Sub Bass Drop', nameEn: 'Sub Bass Drop', durationSec: 1.1, kind: 'sweep', f0: 160, f1: 32 },
  { id: 'sfx_riser_short', category: 'transition', nameId: 'Riser Singkat', nameEn: 'Short Riser', durationSec: 0.65, kind: 'sweep', f0: 180, f1: 1100 },
  { id: 'sfx_sweep_down', category: 'transition', nameId: 'Turun Cepat', nameEn: 'Downlifter Sweep', durationSec: 0.85, kind: 'sweep', f0: 980, f1: 95 },
  { id: 'sfx_woosh_heavy', category: 'transition', nameId: 'Whoosh Berat', nameEn: 'Heavy Whoosh', durationSec: 0.52, kind: 'whoosh', f0: 75, f1: 360 },
  { id: 'sfx_glitch_zap', category: 'impact', nameId: 'Sengat Glitch', nameEn: 'Glitch Zap', durationSec: 0.28, kind: 'pulse', f0: 760, f1: 140 },
  { id: 'sfx_cinematic_hit', category: 'impact', nameId: 'Hantaman Trailer', nameEn: 'Trailer Hit', durationSec: 0.95, kind: 'impact', f0: 195, f1: 34 },
  { id: 'sfx_cash_ding', category: 'musical', nameId: 'Koin Masuk', nameEn: 'Coin Chime', durationSec: 0.45, kind: 'chime', f0: 1318, f1: 1975 },
  { id: 'sfx_chime_bell2', category: 'musical', nameId: 'Lonceng Lembut', nameEn: 'Soft Chime', durationSec: 0.9, kind: 'chime', f0: 659, f1: 987 },
  { id: 'sfx_heartbeat_sfx', category: 'musical', nameId: 'Detak Jantung', nameEn: 'Heartbeat Pulse', durationSec: 0.8, kind: 'impact', f0: 92, f1: 38 },
  { id: 'sfx_crowd_cheer', category: 'ambience', nameId: 'Sorak Halus', nameEn: 'Warm Crowd Pad', durationSec: 1.8, kind: 'noise', f0: 440, f1: 390 },
  { id: 'sfx_rain_pad', category: 'ambience', nameId: 'Hujan Tenang', nameEn: 'Soft Rain Bed', durationSec: 2.0, kind: 'noise', f0: 620, f1: 420 },
  { id: 'sfx_room_tone', category: 'ambience', nameId: 'Atmosfer Studio', nameEn: 'Room Ambience', durationSec: 1.8, kind: 'whoosh', f0: 110, f1: 140 },
];
