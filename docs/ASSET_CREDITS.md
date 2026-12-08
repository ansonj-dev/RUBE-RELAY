# Rube Relay — Asset credits and licence register

Template: `RUBE_RELAY_KIRO_BUILD_KIT/production/10_ASSET_CREDITS_TEMPLATE.md`. Don't ship an asset whose source or licence is unclear.

## Recorded audio (shipped from `public/assets/audio/`)

Supplied by the project owner in `RUBE_RELAY_AUDIO_PACK/` (generated with ElevenLabs, per the audio brief). The originals are kept unmodified in the pack; the game ships byte-identical copies (same SHA-256). Trims and fades are applied at load time in code, so the files themselves are not edited.

| Shipped file | Pack source | Used for | Applied at load (see `manifest.json`) |
|---|---|---|---|
| `music/main-gameplay-theme.mp3` | `music/main-gameplay-theme.mp3` | Play (non-daily) + Leaderboard soundtrack | Crossfade loop at 102 s |
| `music/build-mode-draft.mp3` | `music/build-mode-draft.mp3` | Build Mode soundtrack | Crossfade loop at 100.5 s |
| `music/daily-challenge-theme.mp3` | `music/Daily Challenge instrumental.mp3` (renamed copy) | Daily Event + daily challenge | Crossfade loop at 70.5 s |
| `sfx/part-placement.mp3` | `effects/part-placement.mp3` | Part placed, draft saved | 0.54–0.94 s slice |
| `sfx/chain-reaction.mp3` | `effects/chain-reaction.mp3` | Run start | 0–2.85 s, faded early at finish / reset |
| `sfx/rolling-ball.mp3` | `effects/rolling-ball.mp3` | Ball rolling (loop) | 0.05–2.25 s baked into a seamless loop |
| `sfx/bumper-bounce.mp3` | `effects/bumper-bounce.mp3` | Bumper launch | 1.37–1.79 s (skips 1.39 s of leading silence) |
| `sfx/gear-fan-activation.mp3` | `effects/gear-fan-activation.mp3` | Fan activation (full), gear contact (0.25–1.15 s at 1.2× rate) | Fades, peak normalised |
| `sfx/victory-jingle.mp3` | `effects/victory-jingle.mp3` | Successful run | 80 ms end fade |
| `sfx/fail-reset.mp3` | `effects/fail-reset.mp3` | Unsuccessful run | 0–1.2 s |

**To confirm before public launch:** the ElevenLabs plan and terms that cover commercial use of these generated files. Record the generation IDs below.

| Local filename | Generation tool / model | Prompt or generation ID | Generation date | Applicable terms reviewed? | Notes |
|---|---|---|---|---|---|
| (all of the above) | ElevenLabs | | | | |

## Code-generated (original project work)

| Asset | Source |
|---|---|
| Board part art | Procedural, `src/client/board/textures.ts` |
| UI icons, part tiles, wordmark, hero sketch | Inline SVG, `src/client/ui/icons.ts`, `parts-art.ts`, `brand.ts` |
| UI click, part pickup / remove, wood + metal impacts, conveyor + magnet loops, publish cue | Procedural WebAudio, `src/client/audio/synth.ts` |
| Fonts | System font stack only |
