# RUBE RELAY — Audio Pack

This pack contains the 9 MP3 files uploaded for the Rube Relay game.

## Folder structure

- `music/main-gameplay-theme.mp3` — main gameplay background theme (105 sec)
- `music/build-mode-draft.mp3` — build/create mode music draft (105 sec)
- `effects/gear-fan-activation.mp3` — gear and fan activation cue (2 sec)
- `effects/bumper-bounce.mp3` — bumper bounce cue (2 sec)
- `effects/rolling-ball.mp3` — rolling ball cue (3 sec)
- `effects/chain-reaction.mp3` — chain-reaction cue (3 sec)
- `effects/part-placement.mp3` — component placement cue (6 sec)
- `effects/fail-reset.mp3` — fail/reset cue (2 sec)
- `effects/victory-jingle.mp3` — victory cue (1 sec)

## Integration suggestions

Use the main gameplay theme as the default background track and loop it only after checking the loop transition in-game. Use the build-mode draft as the alternate soundtrack for the editor/build screen.

Recommended Phaser setup:
- Preload MP3s through the Phaser scene loader.
- Start background music after the user's first interaction to satisfy browser audio autoplay policies.
- Keep only one background track active at a time.
- Add separate music and effects volume controls.
- Debounce repeated component/physics events so sound effects do not stack uncontrollably.
- Part placement is 6 seconds long as uploaded; trim or use a short fade if a brief UI click is desired.
- The victory cue is 1 second long as uploaded.

## Not included

The Daily Challenge draft is not included because it was not part of the nine uploaded files.

## File details

See `audio_manifest.json` for duration, format metadata, file size, and SHA-256 checksums.
