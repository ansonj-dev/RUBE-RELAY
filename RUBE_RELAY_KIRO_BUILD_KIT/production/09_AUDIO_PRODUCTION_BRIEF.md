# RUBE RELAY — Audio Production Brief

## Audio direction

Sound should make the machine tactile and satisfying. Aim for a bright, playful workshop: soft wooden clicks, springy impacts, gentle motor hums, rolling ball movement, and a short success flourish. Audio is feedback, not constant noise.

The user will create assets with ElevenLabs and / or source them from Freesound. The codebase should include sound hooks and fallback silence until files are added. Do not hardcode ElevenLabs credentials or call an external generation API from the game.

## Required sound list

Use these filenames so the game can load final assets without code changes.

| Filename | Trigger | Desired feel | Target length |
|---|---|---|---:|
| `ui_click.ogg` | Button / tab | Soft crisp tactile click | 0.05–0.15s |
| `part_pickup.ogg` | Select part | Light wooden / mechanical tick | 0.08–0.20s |
| `part_place.ogg` | Place part | Wood-on-wood clunk, satisfying but soft | 0.10–0.30s |
| `part_remove.ogg` | Remove part | Small tap / slide | 0.08–0.20s |
| `run_start.ogg` | Start simulation | Lever pull + compact mechanical start | 0.30–0.70s |
| `ball_roll_loop.ogg` | Ball rolling | Soft rubber / marble rolling loop | 1–3s seamless loop |
| `wood_impact.ogg` | Ball hits wood | Warm hollow knock | 0.10–0.30s |
| `metal_impact.ogg` | Ball contacts metal | Bright small metallic tick | 0.10–0.25s |
| `bumper_boing.ogg` | Bumper launches ball | Springy elastic boing | 0.20–0.50s |
| `fan_loop.ogg` | Fan active | Quiet small motor / airflow loop | 2–4s seamless loop |
| `gear_loop.ogg` | Gear rotates | Soft ratchet / clockwork loop | 1–3s seamless loop |
| `conveyor_loop.ogg` | Conveyor active | Soft motor + rubber belt movement | 2–4s seamless loop |
| `magnet_hum_loop.ogg` | Magnet active | Very subtle synthetic hum | 2–4s seamless loop |
| `target_success.ogg` | Ball reaches basket | Bright short victory chime | 0.5–1.5s |
| `run_fail.ogg` | Ball lost / timeout | Gentle low spring / wooden thunk | 0.3–0.8s |
| `challenge_publish.ogg` | Publish challenge | Cheerful mechanical stamp / sparkle | 0.4–0.9s |

Optional music: a short upbeat mechanical / playful loop at low volume. Do not make music necessary for gameplay.

## ElevenLabs sound-effects prompts

Generate each effect as a separate file. Ask for clean isolated sound, no speech, no brand references, no background music, and a natural short tail. Generate seamless loops separately where relevant.

### `ui_click`

“Very short, clean, friendly UI button click for a colourful mechanical puzzle game. A small polished plastic-and-metal tactile click with a soft bright transient. No voice, no music, no reverb tail, no ambience.”

### `part_place`

“Short satisfying wooden mechanical placement sound: a small polished wooden puzzle piece drops into a slot and seats firmly, with a tiny metallic latch tick. Friendly toy workshop tone, not heavy construction, no voice, no music.”

### `run_start`

“Compact mechanical start cue for a playful Rube Goldberg machine: a hand lever clicks down, a spring engages, and a small motor starts. One clear action, energetic but not loud, no voice, no music.”

### `ball_roll_loop`

“Soft close-up rolling sound of a small smooth red rubber ball travelling along a wooden toy track, gentle subtle texture, seamless looping bed, no impacts, no voice, no music.”

### `wood_impact`

“Short warm hollow wooden knock from a small rubber ball hitting a wooden toy ramp. Clean isolated transient with a small natural tail, no voice, no music.”

### `metal_impact`

“Short light metallic ting / clink from a small puzzle ball touching a compact metal mechanism. Friendly and precise, not harsh, no voice, no music.”

### `bumper_boing`

“Playful spring-loaded toy bumper compressing and releasing with a satisfying elastic boing. Crisp start and short bouncy tail, no cartoon voice, no music.”

### `fan_loop`

“Quiet small electric desk-fan motor and gentle airflow, steady and smooth seamless loop, designed to sit underneath game sound effects, no speech, no music.”

### `gear_loop`

“Subtle small clockwork gear rotating, soft rhythmic mechanical ticking and gentle metal tooth movement, steady seamless loop, no harsh grinding, no voice, no music.”

### `conveyor_loop`

“Quiet toy conveyor belt moving continuously, soft rubber belt and small rollers, gentle motor texture, steady seamless loop, no voice, no music.”

### `magnet_hum_loop`

“Very subtle warm electronic magnetic field hum for a playful puzzle game, soft and clean, stable seamless loop, no sci-fi alarm, no voice, no music.”

### `target_success`

“Short delightful success sound for a physics puzzle: a small ball lands safely in a metal basket followed by a bright two- or three-note celebratory chime. Positive, concise, no voice, no music bed.”

### `run_fail`

“Gentle comic failure sound for a playful machine puzzle: a small mechanism settles with a soft wooden clunk and a tiny spring wobble. Kind and non-punishing, no voice, no music.”

### `challenge_publish`

“Short cheerful mechanical publish cue: a satisfying stamp / click followed by a tiny bright sparkle chime, suggesting a new puzzle has been shared with a community. No voice, no music.”

## Freesound sourcing workflow

1. Search Freesound by sound category / description, not only by filename.
2. Listen to the full asset and confirm it is clean and suitable for game use.
3. Confirm the exact license on the individual sound page at the time of download.
4. Prefer CC0 / public-domain style assets where possible. CC-BY may be used only if its attribution requirements can be met and the project keeps a clear credit record. Avoid non-commercial / no-derivatives licenses for a project that may be monetized or may need to edit / loop the audio, unless legal terms have been reviewed and the use is compatible.
5. Record source URL, creator, license, download date, and modifications in `production/10_ASSET_CREDITS_TEMPLATE.md`.
6. Normalize loudness and trim silence consistently; create seamless loops for ambient component sounds.
7. Keep original source files and final processed files separate.

Do not assume every Freesound item is free for every use. Verify the license of each file.

## Technical audio rules

- No sound before the first user gesture; respect browser / Reddit autoplay restrictions.
- Include mute and volume controls.
- Do not play all mechanical loops at once; start / stop loops when relevant components activate.
- Stop every loop and release audio resources when simulation resets, ends, or the scene unmounts.
- Prevent multiple copies of the same loop from stacking.
- Keep UI clicks quiet relative to success / impact cues.
- Use a small number of overlapping sounds; throttle repetitive collision sounds.
- Respect reduced-motion / accessibility settings; provide visual feedback as well as audio.
- Prefer OGG where supported by the current build; test the final format in the actual Devvit playtest. Keep a compatible fallback if necessary.
- Keep total asset size modest and load nonessential audio lazily.

## Suggested folder structure

```text
public/assets/audio/
  ui_click.ogg
  part_pickup.ogg
  part_place.ogg
  part_remove.ogg
  run_start.ogg
  ball_roll_loop.ogg
  wood_impact.ogg
  metal_impact.ogg
  bumper_boing.ogg
  fan_loop.ogg
  gear_loop.ogg
  conveyor_loop.ogg
  magnet_hum_loop.ogg
  target_success.ogg
  run_fail.ogg
  challenge_publish.ogg
  manifest.json
```

The app must run without these files by safely disabling sound and using no-op fallback handlers.
