<!-- SPDX-License-Identifier: MIT -->
# EXCat Canonical Ecosystem Contract

Authoritative single source of truth for **EXCat** (Clean-Room MIT Web Video Studio) inside `/Users/rakizu/Development/Project/school/web`. Automated test `tests/excat-contract-e2e.test.ts` verifies zero drift between this document and runtime TypeScript/React registries.

---

## 1. Architecture & License Isolation Contract
- **MIT Core Boundary:** `lib/excat/`, `hooks/excat/`, `components/excat/` MUST carry `// SPDX-License-Identifier: MIT`, contain **0** imports of `@/lib/cms`, `@/lib/cloudinary`, `@/lib/auth`, or `AdminShell`, and contain **0** `react` imports inside `lib/excat/`.
- **Clean-Room Rule:** Zero AGPL source code copied from `jub0t/Concat`; zero copyrighted binary assets from ByteDance/CapCut.
- **File Discipline:** Every `.ts` and `.tsx` file under `lib/excat/`, `hooks/excat/`, `components/excat/`, `components/admin/excat/` MUST remain `<= 180` LOC.
- **Host Adapter Boundary:** Only `components/admin/excat/StandaloneExcatClient.tsx` and `app/admin/studio-video/page.tsx` connect EXCat into CMS Admin navigation/auth/photo presets.

---

## 2. Mutation Commands (`ExcatDispatcher.dispatch` / `command-types.ts`)
All timeline and project state mutations MUST go through these **33 canonical `ExcatCommand` ops**:
`mediaAdd`, `laneAdd`, `laneToggle`, `clipAdd`, `clipTrim`, `clipSplit`, `clipMove`, `clipRemove`, `clipFreezeFrame`, `clipDetachAudio`, `clipSetReversed`, `clipToggleDisabled`, `clipTrimRippleEdge`, `clipSetTransform`, `clipSetCrop`, `clipSetSpeed`, `clipSetAudio`, `keyframeSet`, `keyframeClear`, `effectAdd`, `effectUpdate`, `effectRemove`, `titleSet`, `captionsApplyStyleAll`, `titleStyleWords`, `markerSet`, `markerRemove`, `sequenceSetFrame`, `sequenceSetLinkage`, `sequenceAdd`, `sequenceSelect`, `sequenceRename`, `sequenceRemove`.

## 3. JSON-RPC 2.0 & MCP Runtime Bridge (`agent-bridge.ts` / `runtime-bridge.ts`)
Exposed globally on `window.__EXCAT_RPC__` when `ExcatWorkspace` mounts (cleaned up on unmount):
- **MCP Methods:** `tools/list`, `tools/call`
- **Canonical Tool Names (7):** `version`, `timeline.read`, `project.get`, `project.serialize`, `edit.apply`, `edit.undo`, `edit.redo`

---

## 4. UI Component Tree & Pane Wiring
- **Root Shell (`ExcatWorkspace.tsx`):**
  - `ExcatTopBar.tsx` -> `leadingNavSlot`, Project switcher (`projects` modal), Save OPFS (`Ctrl+S`), Guide (`guide` modal + onboarding replay), Aspect Presets (`16:9`, `9:16`, `1:1`, `4:5`), `Undo`/`Redo`, Background Job Indicator, Locale Switcher (`id` | `en`), AI Models (`ai` modal), Export (`export` modal).
  - `ExcatLeftDock.tsx` -> Horizontal Dock Tabs (`ExcatDockTabBar.tsx`, **9 canonical `ExcatDockTabId` tabs**):
    - `media` -> Upload media, import `.srt`/`.vtt`, import CapCut `draft_content.json`, filter pills (`all|video|audio|image`), `ExcatMediaGrid` (`+` places at playhead).
    - `audio` -> `ExcatAudioTab.tsx`: Mic voiceover recorder -> WAV on timeline, Whisper Auto-Caption, Beat Markers, 80Hz Cleanup, `ExcatTtsSubPanel.tsx`, and **43 SFX** preview/insert.
    - `text` -> `ExcatTextDockTab.tsx`: Add Title, Add Subtitle, **4 Title/Lower-Third Presets**, Functional Overlays (`FUNCTIONAL_OVERLAY_SHAPES`), Organic Cloudinary Stickers (`ExcatCloudAssetBrowser`).
    - `stickers` -> `ExcatTextDockTab.tsx` (Stickers mode): **80 organic Cloudinary stickers** + **3 functional overlay tools**.
    - `effects` -> `ExcatEffectCardGrid.tsx`: Visual `stylize`, `key`, `mask`, `body`, `particle` descriptors with `ExcatEffectThumbBox.tsx` (engine-identical poster + 20fps live loop) + `+` apply to clip or `Layers` add overlay clip.
    - `transitions` -> `ExcatEffectCardGrid.tsx`: `transition` & `animation` descriptors + overlay clip placement (paired A-to-B cross-blend when spanning cut seam).
    - `filters` -> Studio external `.cube` LUTs + `color:cinematic`, `color:mono`, `lut:cube17`, and **36 preset filters** across 6 groups (`Everyday`, `Portrait`, `Cinematic`, `Film`, `Scenery`, `Vibe`).
    - `adjust` -> Manual parametric adjustments (`color:adjust`, `color:vignette`).
    - `templates` -> `ExcatTemplateTab.tsx`: **14 Starter Templates** gallery (`all|reels|cinema|news|promo|retro`), `.excat-template` JSON import/export, slot binding (`useExcatSession.applyTemplateDoc` aliases `framePool` & `pcmMap` to `slot_*`).
  - `ExcatPreviewMonitor.tsx` -> WebGPU/Canvas2D monitor canvas, `ExcatMonitorGizmo.tsx` (8-handle drag/scale/rotate + crop), `ExcatMaskBrushOverlay.tsx` (0..1 brush mask painter), `ExcatVuMeter.tsx` (stereo L/R), Quality selector (`auto|full|half|proxy`), Still Snapshot PNG, Fullscreen.
  - `ExcatInspectorPanel.tsx` -> Sequence frame/FPS/bg when unselected; **5 canonical `InspectorTabId` tabs** when clip selected (`video`, `audio`, `speed`, `anim`, `adjust`) + `ExcatCurveEditorModal.tsx` (Bezier curve editor).
  - `ExcatTimelineDock.tsx` -> `ExcatSequenceTabs.tsx` (multi-sequence add/select/rename/remove), `ExcatTimelineToolbar.tsx`, track controls (`muted`, `hidden`, `locked`), `ExcatTimelineClipCard.tsx` (filmstrips + PCM waveform + drag/trim/blade pointer gestures via `useTimelinePointer`), `ExcatClipContextMenu.tsx`.

## 5. Canonical Keyboard Shortcuts (`useExcatKeymap.ts` — Zero Collisions)
| Keys | Action | Target Handler |
| :--- | :--- | :--- |
| `Space` | Play / Pause | `onTogglePlay` |
| `J` / `K` / `L` | Shuttle Reverse / Stop / Forward | `onShuttle(-1\|0\|1)` |
| `ArrowLeft` / `ArrowRight` | Step 1 Frame | `onStepFrame` |
| `A` | Select Tool Mode | `onSelectToolMode('select')` |
| `B` | Blade / Razor Tool Mode | `onSelectToolMode('blade')` |
| `Ctrl+B` / `S` | Split Selected Clip | `onSplitSelected` |
| `Q` / `W` | Ripple Trim Left / Right Edge | `onTrimLeftRipple` / `onTrimRightRipple` |
| `Delete` / `Backspace` | Delete Selected Clip | `onRemoveSelected` |
| `M` | Add Timeline Marker | `onAddMarker` |
| `P` | Toggle Main Track Magnet | `onToggleMagnet` |
| `N` | Toggle Auto Snapping | `onToggleSnap` |
| `Shift+L` | Toggle Track Linkage | `onToggleLinkage` |
| `Shift+Z` | Zoom Timeline to Fit | `onZoomFit` |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / Redo | `onUndo` / `onRedo` |
| `Ctrl+S` | Save Project to OPFS | `onSave` |

---

## 6. Canonical Effect, Filter, Transition, Animation & Mask IDs (`listEffects()`)

### Color & Filters (`40` descriptors + `1` LUT)
- **Core Color:** `color:adjust`, `color:vignette`, `color:mono`, `color:cinematic`, `lut:cube17`
- **Everyday:** `filter:fresh`, `filter:clear-milk`, `filter:ivory`, `filter:crisp-daylight`, `filter:studio-clean`, `filter:golden-hour`
- **Portrait:** `filter:soft-portrait`, `filter:dark-chocolate`, `filter:sunset-peach`, `filter:warm-skin`
- **Cinematic:** `filter:teal-orange`, `filter:moody-blue`, `filter:bleach-bypass`, `filter:tokyo-night`, `filter:documentary`, `filter:cine-amber`
- **Film:** `filter:warm-film`, `filter:kodak-gold`, `filter:fuji-velvia`, `filter:matte-vintage`, `filter:retro-90s`, `filter:sepia-heritage`
- **Scenery:** `filter:cloudless-sky`, `filter:forest-emerald`, `filter:desert-sand`, `filter:arctic-cool`, `filter:autumn-glow`, `filter:hdr-vivid`
- **Vibe:** `filter:cyber-neon`, `filter:pastel-dream`, `filter:noir-hc`, `filter:duotone-cyan`, `filter:duotone-gold`, `filter:light-leak-warm`, `filter:light-leak-prism`, `filter:lens-flare`

### Stylize, Optics, Geometry, Retro & Key (`42` descriptors)
- **Core Stylize & Key:** `stylize:blur`, `stylize:sharpen`, `stylize:grain`, `stylize:chromatic`, `stylize:retro`, `key:chroma`
- **Optics (`stylize-optics.ts`):** `fx:halation`, `fx:corona-glow`, `fx:lens-flare`, `fx:blur-frame`, `fx:motion-blur`, `fx:radial-blur`, `fx:tilt-shift`, `fx:hdr-clarity`
- **Geometry (`stylize-geometry.ts`):** `fx:split-screen-2`, `fx:split-screen-3`, `fx:split-screen-4`, `fx:mirror-h`, `fx:mirror-v`, `fx:kaleidoscope`, `fx:ripple`, `fx:fisheye`, `fx:pixelate`, `fx:halftone`, `fx:emboss`, `fx:neon-outline`, `fx:posterize`, `fx:invert`
- **Retro & Rhythm (`stylize-retro-rhythm.ts`):** `fx:flash`, `fx:strobe`, `fx:flicker`, `fx:beat-pulse`, `fx:rgb-flash`, `fx:glitch`, `fx:vhs-tracking`, `fx:old-film`, `fx:crt-monitor`, `fx:tv-static`, `fx:shake`, `fx:impact-zoom`, `fx:thermal`, `fx:cctv`

### Transitions (`63` canonical descriptors — 0 `aliasOf`, 0 `hidden`)
- **Core:** `transition:dissolve`, `transition:dip-black`, `transition:dip-white`, `transition:slide-left`, `transition:slide-right`, `transition:wipe-left`, `transition:zoom-in`
- **Extended (`catalog-transitions-ext.ts`):** `transition:luma-wipe`, `transition:doors-open`, `transition:doors-close`, `transition:blinds-h`, `transition:blinds-v`, `transition:mosaic`, `transition:spin-cw`, `transition:spin-ccw`, `transition:whip-left`, `transition:whip-right`, `transition:whip-up`, `transition:whip-down`, `transition:glitch-cut`, `transition:curtain`, `transition:zoom-out`

### Animations (`34` descriptors)
- **Core:** `anim:fade-in`, `anim:fade-out`, `anim:slide-up`, `anim:pop-in`, `anim:zoom-pulse`, `anim:float-loop`
- **Extended (`catalog-animations-ext.ts`):** `anim:slide-left`, `anim:slide-right`, `anim:slide-down`, `anim:zoom-in`, `anim:zoom-out`, `anim:bounce-in`, `anim:bounce-pop`, `anim:typewriter`, `anim:3d-slant`, `anim:outline-reveal`, `anim:sparkle-sweep`, `anim:rgb-split-out`, `anim:dolly-zoom-in`, `anim:dolly-pull-out`, `anim:swing`, `anim:spin-in`, `anim:glitch-in`, `anim:type-rise`, `anim:shake-loop`, `anim:pulse-beat`, `anim:heartbeat`, `anim:pendulum`, `anim:wobble`, `anim:blink`, `anim:rock`, `anim:breathe`, `anim:flip-in`, `anim:tilt-loop`

### Parametric Masks (`3` descriptors)
`mask:rect`, `mask:circle`, `mask:linear`

---

## 7. Canonical Audio Effects, Voice FX & SFX Catalog (`lib/excat/media/`)
- **Clip Audio Effect IDs (`audio-graph.ts`):** `audio:voice-cleanup`, `audio:voice-isolate`, `audio:auto-duck`, `audio:voice-fx`
- **12 Canonical `VoiceEffectKind` Modes:** `none`, `chipmunk`, `deep`, `robot`, `telephone`, `echo`, `broadcast`, `radio`, `lofi`, `megaphone`, `cathedral`, `vinyl`
- **4 Canonical `LOCAL_TTS_VOICES`:** `kokoro_indo_female`, `kokoro_indo_male`, `kokoro_narrator`, `kokoro_cheerful`
- **43 Canonical `SFX_CATALOG` IDs (`sfx-library.ts` + `sfx-catalog-ext.ts`):**
  - *Transition:* `sfx_whoosh_soft`, `sfx_whip_pan`, `sfx_swoosh_air`, `sfx_riser_cine`, `sfx_page_turn`, `sfx_record_scratch`, `sfx_riser_short`, `sfx_sweep_down`, `sfx_woosh_heavy`
  - *UI:* `sfx_pop_bubble`, `sfx_click_ui`, `sfx_shutter_cam`, `sfx_type_key`, `sfx_notify_ping`, `sfx_tick_clock`, `sfx_ding_success`, `sfx_boing`, `sfx_cartoon_pop`, `sfx_cam_flash`, `sfx_type_burst`
  - *Impact:* `sfx_impact_cine`, `sfx_bass_drop`, `sfx_thud_heavy`, `sfx_glitch_hit`, `sfx_laser_zap`, `sfx_slam_door`, `sfx_boom_drama`, `sfx_sub_drop`, `sfx_glitch_zap`, `sfx_cinematic_hit`
  - *Musical:* `sfx_chime_warm`, `sfx_bell_school`, `sfx_sparkle_up`, `sfx_alert_beep`, `sfx_cash_ding`, `sfx_chime_bell2`, `sfx_heartbeat_sfx`
  - *Ambience:* `sfx_vinyl_hiss`, `sfx_wind_room`, `sfx_applause_sim`, `sfx_crowd_cheer`, `sfx_rain_pad`, `sfx_room_tone`

---

## 8. Canonical Text, Stickers, Speed Ramps & Starter Templates
- **5 Viral Caption Presets (`caption-presets.ts`):** `cap:hormozi`, `cap:box-karaoke`, `cap:neon-glow`, `cap:editorial`, `cap:news-line`
- **4 Title & Lower-Third Presets (`caption-presets.ts`):** `ttl:dolly-cinema`, `ttl:lower-third`, `ttl:typewriter`, `ttl:hook-banner`
- **3 Functional Overlay Tools (`shape-renderer.ts`):** `stk:blur-box`, `stk:pixel-bar`, `stk:audio-spectrum` (all decorative procedural stickers removed in favor of Cloudinary organic `.webp`/`.png` assets)
- **8 Speed Ramp Presets (`speed-presets.ts`):** `montage`, `hero`, `bullet`, `jump-cut`, `flash-in`, `flash-out`, `velocity`, `dolly-ease`
- **14 Built-In Starter Templates (`starter-templates-data.ts`):** `tpl_reels_dump`, `tpl_velocity`, `tpl_dolly_cam`, `tpl_color_grade`, `tpl_glow_up`, `tpl_liputan_berita`, `tpl_travel_vlog`, `tpl_podcast_reels`, `tpl_promo_produk`, `tpl_tutorial_edu`, `tpl_retro_vhs`, `tpl_intro_outro`, `tpl_event_wisuda`, `tpl_lyric_quote`

---

## 9. Host Storage & Persistence Contract
- **Timebase:** `705_600_000` ticks/second (`ticks.ts`).
- **OPFS Paths (`projects/<projectId>/`):** `excat.manifest.json`, `project.excat.json`, `project.prev.json`, `media/`, `cache/reverse/`, `cache/masks/`, `cache/export-checkpoint.json`.
- **Browser Preferences (`localStorage`):** `excat_locale` (`'id' | 'en'`), `excat_tour_seen_v1` (`'1'`).
- **Session Unmount Lifecycle:** `useExcatSession` revokes active `visualCache` blob URLs via `revokeFilmstripUrls()` and calls `framePool.dispose()`; `useExcatTransport` disposes `audio` and `compositor`; `ExcatWorkspace` detaches `window.__EXCAT_RPC__`.


---

## 10. Hardware Acceleration, WebGPU Shader & Dedicated Web Worker Contract

### Hybrid Multi-Layer WebGPU Pipeline (`lib/excat/render/`)
- **Shaders & Uniforms:** `EXCAT_FX_LAYER_WGSL` (`wgsl-fx-shader.ts`) binds a 96-byte `FxUniforms` buffer (24 `f32` values mapped by `buildGpuLayerUniforms` in `gpu-layer-params.ts`) alongside `289x17` 3D LUT texture atlas (`uploadLut17`).
- **GPU-Accelerated Effects:**
  - All 36 `filter:*` color looks (`filter:fresh` .. `filter:lens-flare`), `color:adjust`, `color:vignette`, `color:mono`, `color:cinematic`, `lut:cube17`
  - 2D Affine transforms (`scale`, `rotation`, `x`, `y`, `flipX`, `flipY`, `opacity`) + `key:chroma` + `mask:rect`, `mask:circle`, `mask:linear`
  - GPU `fxMode` shaders: `stylize:chromatic`, `fx:rgb-flash`, `fx:ripple`, `fx:kaleidoscope`, `fx:fisheye`, `fx:pixelate`, `fx:glitch`, `fx:vhs-tracking`, `stylize:retro`, `fx:old-film`, `fx:crt-monitor`, `fx:invert`, `fx:flash`, `fx:strobe`, `fx:flicker`, `fx:beat-pulse`, `fx:split-screen-4`
- **Modular Multi-Pass WebGPU Pipeline (`lib/excat/render/`):** Zero Canvas2D fallback on WebGPU hardware (`compositor-bridge.ts`):
  - **Domain-Split Shaders (0 God Code):** `wgsl-fx-shader.ts` (Base affine/LUT/UV pass), `shaders/wgsl-optics-kernel.ts` (Gaussian blur, motion blur, radial/tilt-shift blur, unsharp sharpen, linear Halation, soft-knee Deep Glow with `LOD 0/1/2` tap scaling), `shaders/wgsl-stylize-distort.ts` (1D RGB Curves `256x1`, YCbCr Chroma Key + Spill, halftone, emboss, neon edge, posterize, grain, parameterized SDF masks, crop/wipe/dip), `shaders/wgsl-trans-optics-motion.ts` & `shaders/wgsl-trans-geom-3d.ts` (gl-transitions MIT Cube 3D, Page Curl, CRT Shutoff, Morph Cut, Directional Blur, SDF Wipes, Shatter, Whip Pan).
  - **Ping-Pong & Recursive Caching:** `gpu-pass-planner.ts` + `gpu-multipass-runner.ts` (`RT_A <-> RT_B`), `gpu-transition-runner.ts` (`trA/trB`), `gpu-subcomp-cache.ts` (diamond-safe `subPlans` texture cache), and `plan-media-collector.ts` (shared 1:1 preview/export media collection).
  - **Canvas2D Graceful Fallback:** Active strictly when `!navigator.gpu` / headless environment (`renderFramePlanCanvas2D`), plus 2D titles/captions/stickers/body/particle overlays (`densityScale` scaled by tier).

### Per-Core Topology, Persistent Worker Pool & Real-Time Playback Hardening (`lib/excat/host/core-topology.ts`, `workers/worker-pool.ts`, `media/video-pll-sync.ts`)
- **Core Mapping (`core-topology.ts`, `device-tier.ts`, `hardware-channel.ts`):** Reads live `navigator.hardwareConcurrency`, scales `ExcatWorkerPool` (`warmWorkerCount`: `Low: 1`, `Mid: clamp(N-2, 1, 3)`, `High: clamp(N-1, 2, 12)`) with play-state pre-emption (`playbackWorkerCap`), enforces tier contracts (`Low`: 30fps / 540p / `LOD0`, `Mid`: 60fps / 720p / `LOD1`, `High`: Native FPS / 1080p-4K / `LOD2`, `Auto`: rolling 30-frame `p95` closed-loop governor).
- **Zero-Stutter Playback (`video-pll-sync.ts`, `transport-lookahead.ts`, `transport-pacer.ts`):** Smooth PLL `playbackRate` sync (`0.92x..1.08x`) prevents H.264 GOP micro-seek stalls, lookahead pre-warms upcoming cuts & transition Clip B `[playhead, playhead + lookaheadSec]`, `ExcatFramePacer` paces cadence & eliminates Play/Pause canvas reallocations.
- **Persistent Pooled Workers (`excat-media.worker.ts`, `worker-pool.ts`, `worker-client.ts`):** `ExcatWorkerPool` reuses warm workers (zero cold-spawn overhead) across canonical ops (`export-video`, `proxy-transcode`, `cutout-scan`, `abort`) via `runExportInWorker`, `runProxyInWorker`, `runCutoutInWorker` with `AbortSignal` cleanup and worker-safe `AudioSampleSource` audio muxing (`EXCAT_FX_LAYER_WGSL`, `buildGpuLayerUniforms`).

## 11. Organic CC0 Audio Library, Permissive Concat ONNX Registry & Studio DSP
- **Canonical Cloudinary Assets Manifest (`lib/excat/ASSETS-CONTRACT.md`, `public/excat-assets-manifest.json`):** Every SFX preset and organic asset resolves deterministically from Cloudinary `excat/v1/...` (`res.cloudinary.com/u2ocjytm`) via `lib/excat/host/asset-manifest-loader.ts` + OPFS cache (`cache/assets/`), loaded in `organic-sfx-loader.ts` (`loadOrganicSfxFile`, `previewOrganicSfx`) with zero oscillator/noise fallback.
- **Permissive Concat ONNX Model Registry (`lib/excat/ai/concat-model-catalog.ts`):** Strictly `MIT`, `Apache-2.0`, and `BSD-3-Clause` ONNX/GGML weights (`deepfilternet3-enc`, `deepfilternet3-erb`, `beat-this-small0` bundled locally in `public/excat-models/`, plus on-demand `spleeter-2stems-vocals`, `enhance-realesr-x4v3`, `cutout-slimsam-encoder`, `cutout-isnet`, `kokoro-82m-v1`, `whisper-tiny-ggml`) verified via SHA-256 and cached in OPFS (`ExcatAiModelsModal.tsx`). Zero GPL/AGPL code or `rvm-mobilenetv3` weights allowed.
- **Studio Web Audio Chain (`voice-fx-presets.ts` + `realtime-audio.ts` + `audio-graph.ts`):** All `12` Voice FX presets use `BiquadFilterNode` + cached Room IR `ConvolverNode` + `DynamicsCompressorNode` in real-time and matching RBJ 2nd-order Biquad IIR filters (`applyStudioVoiceChainOffline`) during export.
- **Local TTS (`local-tts.ts` + `ExcatTtsSubPanel.tsx`):** Native OS `speechSynthesis` preview (`speakWithSystemVoice`), `Kokoro-82M v1.0` OPFS detection (`isKokoroNeuralReady`), and formant-filtered offline WAV generation.

---

## 12. Full CapCut Catalog Specification (100% Open, Zero Tier Paywall)

### Timeline Anchor Commands, Easing & Canonical Schema
- **Added Commands (`command-types.ts`):** `clipSetMeta` (`targetClipId`, `stickerMotion`), `clipTransitionRipple` (clamped Ripple Overlap with `clampTransitionDuration` / `applyClipTransitionRipple` & automatic equal-power audio crossfade).
- **Section 5.2 Keyframe Curves (`keyframes.ts`):** `ease-in-out-sine`, `ease-in-out-expo`, `ease-in-out-quad`, `ease-out-quart`, `ease-in-out-back`.
- **Canonical Section 6 Serializer (`effect-schema-json.ts`):** `toCanonicalEffectSchemaJson` emits `{ effect_id, name, category, track_type, supports_keyframe, behavior, parameters }` (100% unlocked without `tier`).

- **Forward-Only Registry (`effect-registry.ts`, `animations/easing-physics.ts`):** Zero `aliasOf` and zero `hidden` entries; 100% of `listEffects()` items are first-class canonical effects visible directly in UI pickers. All 34 animations execute distinct kinematic physics (`easeOutBouncePenner`, underdamped Hooke spring `evalSpringDamped`, `evalDampedPendulum`, `evalPivotPendulumArc`, double-systole `evalHeartbeatLubDub`, `evalClubPulseBeat`, `evalSquashWobble`, 3-axis Perlin handheld, & strict exit `outU` windows).
- **LUT17 Filter & Curve Grading (`catalog-filters-looks.ts`, `catalog-filters-lut.ts`, `gpu-pass-planner.ts`):** All `36` preset filters compute smooth S-curve contrast + complementary split-tone via `evalPresetFilterRgb`, baked & composed into `17^3` GPU LUTs alongside user `.cube` LUTs.

### Extended VFX & Body Effects (`effects/vfx/` — Forward-Only Canonical Set)
- **Opening, Close & Lens:** `vfx:halo-blur`, `vfx:diamond-zoom`, `vfx:oblique-blur`, `vfx:anamorphic-flare`, `vfx:rack-focus`, `vfx:edge-glow`
- **Glitch & Distortion:** `vfx:film-burn`, `vfx:turbulent-displace`, `vfx:liquid-warp`, `vfx:glass-ripple`
- **Light & Motion:** `vfx:sunbeam`, `vfx:aura-glow`, `vfx:camera-shake-pro`, `vfx:rebound-swing` (`computeRotationAwareAutoZoom` aspect & rotation aware auto-zoom)
- **Nature & Atmospheric Particles (`particle-renderer.ts`):** `vfx:snow`, `vfx:rain`, `vfx:lightning`, `vfx:fog`, `vfx:fire-sparks`, `vfx:cherry-petals`, `vfx:fireflies`
- **AI Body Effects (`body-catalog.ts` + `body-fx-renderer.ts` + `TemporalEffectStateStore` seek-reset & pre-roll):** `body:electric-aura`, `body:fire-aura`, `body:glowing-lines`, `body:neon-outline`, `body:rainbow-outline`, `body:white-stroke`, `body:echo-clone`, `body:ghost-trail`, `body:shadow-clone`, `body:dynamic-neon-trail`, `body:censored-mosaic`, `body:pixel-face`, `body:auto-track-mosaic`, `body:dynamic-glitch-mask`, `body:hologram`, `body:xray`, `body:matrix-code`

### Extended Transitions (`effects/transitions/`)
- **Overlay, Glitch, 3D & Mask:** `transition:ink-blot`, `transition:tv-shutoff`, `transition:liquid-warp`, `transition:3d-cube`, `transition:3d-flip`, `transition:page-curl`, `transition:clock-wipe`, `transition:heart-mask`, `transition:star-mask`

### Extended CC0 SFX Pro (65 Total) & 39 Voice/AI Presets
- **Added 22 CC0-1.0 SFX (`sfx-catalog-pro.json`):** `sfx_pro_whip_air`, `sfx_action_punch`, `sfx_action_slap`, `sfx_action_gunshot`, `sfx_action_flashbang`, `sfx_horror_creak`, `sfx_horror_jumpscare`, `sfx_horror_drone`, `sfx_foley_crunch`, `sfx_foley_crisp_tear`, `sfx_foley_doorbell`, `sfx_foley_typing`, `sfx_ambience_rain_hd`, `sfx_ambience_wind_real`, `sfx_ambience_crickets`, `sfx_animal_crow`, `sfx_animal_boar`, `sfx_musical_fanfare`, `sfx_comedy_boing_pro`, `sfx_comedy_wow`, `sfx_traffic_siren`, `sfx_traffic_engine`
- **39 Extended Voice & Studio Mastering Presets (`voice-fx-presets-pro.ts`):** `mic_hog`, `high`, `low`, `tremble`, `distorted`, `elf`, `trickster`, `giant`, `monster`, `bestie`, `jessie`, `santa`, `squirrel`, `deep_narrator`, `anime_voice`, `energetic_host`, `documentary`, `auto_tune`, `electronic`, `harmony`, `chorus`, `reverb`, `hall`, `room`, `rnb`, `hiphop`, `folk`, `jazz`, `edm`, `pop`, `trap`, `lofi_vocal`, `synthwave`, `rock`, `enhance_voice`, `reduce_noise_pro`, `studio_reverb`, `podcast_warmth`, `auto_loudness` (`measureIntegratedLufs`, `computeAudioSpectrumBins`)

### 23 Extended Stickers (`text/stickers/`)
- **Stickers & Overlays:** All decorative code-generated sticker catalogs purged; organic `.webp` stickers & `.mp4` overlays stream from `excat/v1/sticker/*` & `excat/v1/overlay/*`, leaving only `FUNCTIONAL_OVERLAY_SHAPES` (`stk:blur-box`, `stk:pixel-bar`, `stk:audio-spectrum`).

---

## 13. Web-Maximum Physics, Audio Parity, Zero-Re-Render Clock & Security Contract (Final v5.1)
- **Optical & Procedural Physics (`noise-and-curves.ts`, `optics-physics.ts`, `color-curves.ts`, `filters-stylize.ts`):** `evalPerlin1D`, `evalCameraWiggle1D`, `evalFbm3D`, `mirrorUv01`, `computeThinLensCoC`, `computeDepthParallaxUv`, `color:curves` (`buildMonotoneCurveLut256`), radial `r^2 * d` Chromatic Aberration parity, `applyDeepGlowToRgba`, `applyHalationToRgba`, `applyDirectionalBlurToRgba`, `estimateLucasKanadeFlow`, `applyTurbulentDisplaceToRgba`.
- **Saber SDF (`body-fx-renderer.ts`):** `computeMaskSdf2D` Chamfer SDF + inverse-power energy decay + fBm jitter.
- **Precision Transitions (`transitions-physics.ts`):** `evalSeamlessZoomScale`, `evalGaussianFlashEnvelope`, `evalShutterRollV`, `evalBrownConradyFisheye`, `evalLumaMatteAlpha`.
- **Audio Signal Parity (`beat-detector.ts`, `audio-reactive.ts`):** Hann-windowed Half-Wave Rectified Spectral Flux (`detectAudioBeats` with silence guard), `AUDIO_DSP_CONSTANTS`, `AudioReactiveEngine`, `computeBandEnergyEnvelope`, `computeSidechainDuckEnvelope`.
- **Zero-Re-Render Playback, DAG & Strict Security (`transient-store.ts`, `playback-clock.ts`, `ExcatTimelineCanvas.tsx`, `sequence-dag.ts`, `effect-preset-json.ts`, `keyframes.ts`):** Newton-Raphson Cubic Bezier ($10^{-6}$), `difference` blend mode, `ExcatTransientStore`, `AudioContext` timestamp clock + scrub coalescing, `assertAcyclicSequenceDag` (`MAX_SUBCOMP_DEPTH = 8`, diamond-safe `collectSequenceDagOrder`), Zod `.strict()` preset export/import (`<= 256 KB`, prototype key rejection, finite clamping).
- **WebGPU Pool, OPFS Quota & Preset Controls (`gpu-texture-pool.ts`, `opfs-quota-lru.ts`, `PresetJsonControls.tsx`):** `GpuTexturePool` (adaptive `0.5x`/`1.0x`, `rgba16float` -> `rgba8unorm`, `.destroyAll()` on resize/`device.lost`), `evictOpfsCacheIfNeeded`, and `PresetJsonControls`.

## 14. Tier C, Low-End Hardening & Zero-RAM Streaming Export (`smart-render-cache.ts`, `stream-target.ts`, `ExcatExportStreamStatus.tsx`)
- **Device Tiering & Budgets (`device-tier.ts`, `storage-bench.ts`, `io-scheduler.ts`, `byte-lru.ts`, `memory-pressure.ts`, `useExcatDeviceTier.ts`, `ExcatPerfBadge.tsx`):** Auto-classifies `'low' | 'mid' | 'high'` hardware, caps preview resolution, enforces byte-bounded LRU frame cache, blocks `> 50 MB` AI models on `low` tier (`isModelAllowed`), and pauses background I/O during playback/scrubbing (`ExcatIoScheduler`).
- **Smart Background Cache (`smart-render-cache.ts`, `ExcatTimelineCanvas.tsx`):** `SmartRenderCacheManager` skips pre-render on `low` tier, pauses on active interaction (`isIdle`), invalidates partial segments (`invalidateClip`), enforces OPFS LRU quota (`recordOpfsCacheAccess`, `evictOpfsCacheIfNeeded`), and renders timeline status indicators (`uncached`/`rendering`/`cached`).
- **Recursive Sub-Composition (`validator.ts`, `frame-planner.ts`, `canvas2d-compositor.ts`):** `seq:<id>` clips validate against `assertAcyclicSequenceDag` (`MAX_SUBCOMP_DEPTH = 8`) and compose recursively with per-frame diamond deduplication (`subPlans` + `subCache`).
- **Zero-RAM HW Streaming Export (`stream-target.ts`, `export-surface.ts`, `video-exporter.ts`, `audio-range-mix.ts`, `ExcatExportStreamStatus.tsx`):** Hierarchical `probeBestEncoderMode` (`avc` -> `vp9` -> `av1` HW first, then SW fallback), `createExportTarget` (`file-stream` via `showSaveFilePicker` -> `opfs-stream` -> `memory-buffer`), 10s-block `mixAudioRange` streaming audio mux, temporal pre-roll warm-up (`preRollFrames`), and live encoder/FPS/ETA status badge.

## 15. Canonical Cloudinary Assets & Zero-Synthesis Policy (`ASSETS-CONTRACT.md`)
- **Cloudinary Root & 32 Folders (`asset-naming-contract.ts`):** `excat/v1/audio/sfx/*`, `excat/v1/lut/{cube,xmp}/*`, `excat/v1/overlay/*`, `excat/v1/greenscreen/*`, `excat/v1/background/*`, `excat/v1/sticker/*` verified by `CANONICAL_ASSET_ID_RE`, `CANONICAL_PUBLIC_ID_RE`, and Zod `validateCanonicalAssetManifest`.
- **Browser & Pipeline Wiring (`ExcatCloudAssetBrowser.tsx`, `ExcatVaultStatusBar.tsx`, `ExcatLeftDock.tsx`, `shared-asset-vault.ts`):** `ExcatCloudAssetBrowser` loads verified `534` organic Cloudinary assets (`sfx`, `lut`, `overlay`, `greenscreen`, `background`, `sticker`) with exclusive tiered local persistence (`Shared Local Vault` `.excat-vault-meta.json` when mounted or `OPFS` fallback via lazy `readFile`/`writeBlob`), bounded `2 MB / 50 MB` RAM LRU, single-pass `scanCachedAssetIds` `Local` badges, & auto-applies `blend: 'screen'` or `key:chroma`. Zero code-synthesized SFX or procedural decorative stickers remain in `lib/excat/`.

## 16. Forward-Only Pro Transitions & Dual-Clip CPU/WGSL Math (`transitions/{capcut-pro,premiere-pro,after-effects}.ts`)
- **8 CapCut Pro (`capcut-pro.ts`):** `transition:mix-blur`, `transition:camera-shutter`, `transition:rotate-zoom`, `transition:chromatic-zoom`, `transition:film-roll`, `transition:split-quad`, `transition:glitch-rgb-tear`, `transition:ripple-dissolve`.
- **12 Adobe Premiere Pro (`premiere-pro.ts`):** `transition:film-dissolve`, `transition:additive-dissolve`, `transition:non-additive-dissolve`, `transition:morph-cut`, `transition:push-up`, `transition:push-down`, `transition:barn-doors-v`, `transition:iris-diamond`, `transition:iris-round`, `transition:band-slide`, `transition:vr-chroma-leaks`, `transition:vr-mobius-zoom`.
- **12 Adobe After Effects (`after-effects.ts`):** `transition:ae-optics-comp`, `transition:ae-cc-light-wipe`, `transition:ae-cc-scale-wipe`, `transition:ae-cc-jaws`, `transition:ae-cc-grid-wipe`, `transition:ae-cc-radial-scale`, `transition:ae-cc-twister`, `transition:ae-turbulent-dissolve`, `transition:ae-card-wipe`, `transition:ae-linear-wipe`, `transition:ae-dir-blur-cut`, `transition:ae-shatter-poly`.
- **Math & Dual-Clip Shaders (`math-optics-dissolve.ts`, `math-geometry-3d.ts`, `dual-clip-pixel-3d.ts`, `dual-clip-pixel-eval.ts`, `gpu-transition-runner.ts`):** Linear-light $\gamma=2.2$ `evalFilmDissolveLinear`, `evalAdditiveDissolve`, `evalNonAdditiveDissolve`, `evalOpticsCompUv`, `evalMobiusZoomUv`, `evalSdfMaskAlpha`, `evalLightWipeEdgeGlow`, `evalCardWipe3DUv`, `evalTwister3DUv`, `evalVoronoiShatter`, `evalCube3DPixel` (`gl-transitions/Cube` MIT), `evalPageCurlPixel` (`gl-transitions/InvertedPageCurl` MIT), `evalCrtShutoffPixel`, `evalMorphCutPixel`, `evalDirBlurCutPixel` — executed natively on WebGPU via `wgsl-trans-optics-motion.ts` & `wgsl-trans-geom-3d.ts`.

## 17. 1:1 Engine-Identical Thumbnails, SFX DSP Preview & CapCut Tablet UX
- **1:1 Transition Parity & Smart Seam (`transition-shader-spec.ts`, `transition-seam-helper.ts`, `frame-planner.ts`):** `normalizeTransitionParams` and `resolveTransitionShaderSpec` ensure pixel-accurate parity across WebGPU (`wgsl-trans-common.ts`, `wgsl-trans-optics-motion.ts`, `wgsl-trans-geom-3d.ts`), CPU (`dual-clip-pixel-eval.ts`), and Dock thumbnails; `applySmartTransitionToTimeline` snaps transitions cleanly across adjacent `A|B` seams and `planFrame` promotes clip-attached `transition:*` pairs seamlessly.
- **Engine-Backed Thumbnails (`thumbnail-scenes.ts`, `thumbnail-renderer.ts`, `thumbnail-presets.ts`, `useThumbnailPosterQueue.ts`, `ExcatEffectThumbBox.tsx`, `ExcatSfxWaveformList.tsx`, `sfx-preview-player.ts`):** Zero placeholder cards; all transitions, VFX, body/particle/mask effects, LUTs, title presets, functional shapes, and SFX items bake deterministic posters + 20fps live previews + 36-bar waveforms via singleton `AudioContext` `defaultTuning` DSP.
- **CapCut Tablet Adaptive Shell & Touch Gestures (`touch-gesture-math.ts`, `useExcatViewportMode.ts`, `useTimelineTouchGestures.ts`, `useMonitorTouchGestures.ts`, `ExcatTabletBottomBar.tsx`, `ExcatTabletSheet.tsx`):** 3-tier `desktop | tablet-landscape | tablet-portrait` layout with contextual bottom rail morphing, non-blocking portrait bottom sheet, 2-finger pinch-zoom timeline, 2-finger scale/rotate monitor gizmo, direct touch scrubbing, 500ms long-press, and `pointercancel` hardening.

---

## 18. Native-Grade Performance Architecture (F1–F6)
- **WebGPU Single-Submit Batching, Hazard Guard & Recovery (`gpu-frame-encoder.ts`, `webgpu-init.ts`, `webgpu-compositor.ts`, `compositor-bridge.ts`, `gpu-multipass-runner.ts`, `gpu-transition-runner.ts`, `gpu-subcomp-cache.ts`):** `GpuFrameEncoder` packs uniforms via a pre-allocated ring pool (`allocUniformBuffer`), tracks texture read/write hazards (`noteRead` / `beforeWrite`) with auto-flush, deduplicates `curve256` LUT uploads (`packChangedCurveRgba`), and submits once per frame (`totalFrameSubmits === 1` on single/multipass/transition/Direct Present frames), alongside automatic `device.lost` / `device.destroyed` fallback and single-attempt WebGPU recovery.
- **Direct Present Swapchain, VRAM Blend & Lazy 2D Overlay (`gpu-direct-present.ts`, `layer-fx-overlay.ts`, `ExcatPreviewMonitor.tsx`, `ExcatWorkspace.tsx`, `transport-draw.ts`, `useExcatTransport.ts`):** Preview monitor layers a swapchain-bound WebGPU `<canvas>` behind a transparent 2D `<canvas>` (`gpuCanvasRef`), rendering base/transition/FX prefixes and hardware blend modes (`normal`, `add`, `screen` via `buildPipelineColorTarget`) directly onto the swapchain in one submit with `0` `ctx.drawImage` readback, clearing the top 2D overlay only when `overlayDirty` toggles (`?excatPresent=legacy` preserves legacy offscreen `gpuSurface` compositing; `'multiply'`/`'overlay'`/`'soft-light'`/`'difference'` and offline export/capture stay on the 2D compositor path).
- **Frame Sync, rVFC Skip & Decoder Stability (`live-video-pool.ts`, `frame-skip-policy.ts`, `transport-lookahead.ts`, `transport-pacer.ts`, `realtime-audio.ts`, `session-helpers.ts`):** `LiveVideoPool` tracks native decode freshness via `requestVideoFrameCallback` (`getFrameToken`) paired with `buildDrawSignature` / `shouldSkipRedundantDraw` to skip redundant GPU passes at steady 60Hz `rAF`, prewarms strictly upcoming clips cleanly (`c.start > playhead`), decodes audio via `OfflineAudioContext`, and reuses fixed typed-array VU buffers (`readStereoLevels`).
- **O(log N) Indexed Planner, Virtualized Timeline & Bundle Splitting (`frame-planner-index.ts`, `frame-planner.ts`, `timeline-viewport-math.ts`, `ExcatTimelineCanvas.tsx`, `ExcatTimelineRuler.tsx`, `ExcatWorkspaceModals.tsx`, `ExcatLeftDock.tsx`, `next.config.ts`):** `WeakMap`-cached per-sequence clip index with binary-search lookup accelerates `planFrame`, timeline canvas/ruler strip DOM virtualization caps pixel width (`max <= viewport`) and ruler ticks, `ExcatWorkspaceModals` + `ExcatLeftDock` code-split via `next/dynamic`, and `/admin/studio-video` + `/admin/studio-video/:path*` enforce route-scoped `COOP: same-origin` + `COEP: credentialless`.
- **Use-Case & Edge-Case Harness Hardening (`EC-1..EC-10`, `clock-math.ts`, `playback-clock.ts`, `scrub-frame-coalescer.ts`, `frame-decoder.ts`, `live-video-pool.ts`, `session-proxy.ts`, `transport-scrub.ts`, `useTimelineTouchGestures.ts`, `ExcatTabletSheet.tsx`, `ExcatTimelineCanvas.tsx`, `compositor-bridge.ts`, `export-apart.ts`):** Isolated scrub lifecycle (`beginScrub` / `scrubTo` / `endScrub` + `RestingWatchdog` + shuttle J/K/L re-anchor + single-flight `ScrubFrameCoalescer` with adaptive >80ms OPFS short-GOP proxy re-attach), seekable `prewarmAt` guard & `pruneToClips`, recoverable `AutoDownstepController` (5 windows <8ms + 5s cooldown), single-gesture unselected clip drag/trim, direct swapchain `displayCanvas` recovery, full `collectAllPlanMediaLayers` PNG Parity, and synthetic pointer capture `try/catch` guards.
- **Multi-Hour Sustained Playback Stability (`S1–S12`, `live-video-dom.ts`, `live-video-pool.ts`, `video-pll-sync.ts`, `audio-clock-sync.ts`, `realtime-audio.ts`, `clock-math.ts`, `gpu-subcomp-cache.ts`, `gpu-frame-encoder.ts`, `webgpu-compositor.ts`, `gpu-multipass-runner.ts`, `gpu-transition-runner.ts`, `compositor-bridge.ts`, `byte-lru.ts`, `frame-decoder.ts`, `temporal-state.ts`, `core-topology.ts`, `device-tier.ts`, `transport-pacer.ts`, `transport-lookahead.ts`, `transport-scrub.ts`, `useExcatTransport.ts`, `StandaloneExcatClient.tsx`):** Active-clip pinning + spare-only prewarm + `1×1 px` hidden DOM anchor + `1800ms` seek protection + `350ms` rate cooldown + `±85ms` PLL deadband, VSync-aligned 30fps pacer + `600ms` warming frame hold without Mediabunny decoder contention, mid-playback governor lock (restoring on pause/rest) + isolated `subscribeTelemetry`, extrapolated WebAudio `getOutputTimestamp` + `onended` auto-disconnect + 30s idle suspend + integer `3528/500` BigInt-free tick ratio (>71h), bounded `<= 8` `GpuSubcompCache` slot pool + `CachedBindGroupMap` zero-alloc BindGroups + 30s WebGPU `device.lost` recovery cooldown, atomic `MediaFramePool` `Input`/`readers`/`seqCursors` eviction + `pruneToMediaIds`, `MAX_TEMPORAL_KEYS = 12` LRU, `visibilitychange` auto-pause/re-arm, and `ssr: false` client boundary.

---

## 19. Instant Play Startup Hardening (`RC-1..RC-6`)
- **Synchronous Gesture Play Prime & Decoder De-Contention (`transport-play-prime.ts`, `playback-clock.ts`, `useExcatTransport.ts`):** `play()` and `toggle()` synchronously invoke `primeTransportPlayGesture` inside the user gesture stack (unlocking `AudioContext`, scheduling `AudioBufferSourceNode`, calling `clock.reanchorAudio`, firing `<video>.play()` on active layers, and bumping `renderStateRef.current.seq` while clearing `pending`), and `useExcatTransport` skips redundant `requestRender` Mediabunny decodes whenever `snap.playing === true` (`resting: true -> false`).
- **Cross-Quality Warmup Bridge & Frame-Dropping Cursor (`byte-lru.ts`, `frame-decoder.ts`, `transport-lookahead.ts`, `sequential-sink-cursor.ts`):** `ByteLruCache.findByPrefixAndBucket` / `MediaFramePool.peekAnyCachedFrame` reuse recently cached scrub/paused frames during `<video>` warmup (`0 ms` decode), while `SequentialCanvasCursor.nextFrame` caps forward stepping (`<= 4` frames) and jumps straight to `sink.canvases(t)` when lagging `> 85 ms` on 60fps fallback sources.
- **Zero-Copy Prebuilt AudioBuffer & SFX LRU Cache (`audio-buffer-store.ts`, `realtime-audio.ts`, `session-helpers.ts`, `sfx-preview-player.ts`):** `decodeAudioPcmMono` caches the native decoded `AudioBuffer` via `registerPrebuiltAudioBuffer` (`0` `createBuffer`/`Float32Array` copy on Play), `scheduleClip` resolves `computeRealtimeAudioPrepKey` before WSOLA, and `sfx-preview-player.ts` caches up to `24` decoded SFX `AudioBuffer`s with immediate gesture `resume()`.
- **Short-GOP 30fps Proxy Fix, Off-Main-Thread Filmstrip, Worker Preemption & Orphan OPFS Sweep (`proxy-cache.ts`, `session-proxy.ts`, `session-helpers.ts`, `waveform-filmstrip.ts`, `excat-worker-protocol.ts`, `excat-media.worker.ts`, `worker-client.ts`, `worker-pool.ts`, `media-visual-cache.ts`, `opfs-orphan-sweep.ts`, `useExcatSession.ts`):** `ensureVideoProxy` supplies mandatory `fit: 'fill'`, `codec: 'avc'`, `frameRate: 30`, tier-adaptive proxy long-side (`640px` on `low`, `960px` on `mid`/`high`), and `currentProxyRecipeVersion`; `importSingleMediaFile` re-attaches cached OPFS proxies and triggers proxy generation for `fps > 36` (`720p60`/`1080p60`); `extractFilmstripFrames` runs inside `excat-media.worker.ts` (`filmstrip-extract`); `ExcatWorkerPool` preempts and re-queues `proxy-transcode`/`filmstrip-extract` during `low`-tier playback; and `sweepOrphanDefaultProjectMedia` cleans unreferenced `projects/local_default/media/*` blobs.
