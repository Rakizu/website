# EXCat Core Engine (MIT)

EXCat is a clean-room, browser-native video editing engine written in strict TypeScript. Its architecture is inspired by public design notes of open-source non-linear editors; zero external AGPL/GPL source code is copied.

## Core Invariants

1. **Exact Integer Timebase (`705,600,000` ticks/second):** All standard video frame rates (23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60, 90, 100, 120 fps) and audio sample rates (22050, 44100, 48000, 88200, 96000 Hz) divide cleanly without floating-point drift.
2. **Immutable Document + Validated Commit:** Every edit produces a new immutable `ExcatDocument` after passing atomic invariant checks (`validateDocument`).
3. **Single Command Dispatcher & JSON-RPC 2.0:** UI interactions, keyboard shortcuts, and scripts all drive edits through `ExcatDispatcher`.
4. **Screen == Export Parity:** Playback monitor and offline export share the same frame planner and compositor contract (Phase 3+).

## Module Map

- `core/` - Pure TypeScript ticks, typed IDs, immutable document model, keyframes/speed curves, commands, validator, history, zod serialization.
- `api/` - Headless `ExcatDispatcher` (compatible with React `useSyncExternalStore`) and JSON-RPC 2.0 handler.
- Planned phases: `host/` (OPFS cache & local persistence), `media/`, `effects/`, `render/`, `text/`, `ai/`, `export/`.
