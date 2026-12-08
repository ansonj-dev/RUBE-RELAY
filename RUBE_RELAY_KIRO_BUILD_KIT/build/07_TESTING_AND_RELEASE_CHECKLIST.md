# RUBE RELAY — Testing and Release Checklist

## A. Build / platform

- [ ] Repository is based on a valid current Devvit Phaser starter or existing valid Devvit app.
- [ ] Node and package manager versions match the generated starter.
- [ ] `devvit.json` is valid and permissions are minimal and intentional.
- [ ] `npm run type-check` (or the actual starter's equivalent) passes.
- [ ] `npm run build` passes.
- [ ] No secrets or user-specific credentials committed.
- [ ] No unapproved external backend / storage dependency.

## B. First-session clarity

- [ ] First view communicates: build a machine, get the ball into the basket.
- [ ] A new player can identify the Run button and component palette.
- [ ] A seeded challenge is ready without empty setup.
- [ ] The first action is possible without reading a long tutorial.
- [ ] First attempt can be started in under 15 seconds.

## C. Editor and physics

- [ ] Part selection works.
- [ ] Drag-to-place works with mouse.
- [ ] Tap-to-select / tap-to-place works on touch.
- [ ] Move / rotate / delete work.
- [ ] Grid snap and board bounds work.
- [ ] Inventory / component budget enforced.
- [ ] Ball falls under gravity and collides with surfaces.
- [ ] Ramp produces expected rolling path.
- [ ] Lever pivots and transfers motion.
- [ ] Bumper impulse is bounded.
- [ ] Fan applies force only in the defined zone.
- [ ] Gear behaviour is consistent and visually indicated.
- [ ] Conveyor moves contacting objects.
- [ ] Magnet force is bounded and distance-sensitive.
- [ ] Basket detects success correctly.
- [ ] Run ends on win / loss / timeout.
- [ ] Reset restores the complete initial state.
- [ ] Fast playback does not change game outcome unexpectedly.
- [ ] Physics timers / listeners / bodies are cleaned up when scenes unmount.

## D. Persistence and community

- [ ] Blueprint validates on client and server.
- [ ] Save / reload preserves all parts and settings.
- [ ] Draft and published states are distinct.
- [ ] Challenge cards are backed by persisted records or clearly labelled development fixtures.
- [ ] A second playtest session can load another creator's challenge.
- [ ] Creator attribution uses verified platform context.
- [ ] Remix creates a new item and preserves source attribution.
- [ ] Attempt totals handle duplicate / malformed requests.
- [ ] Leaderboard metric and tie-break are documented.
- [ ] Empty state works with no community data.
- [ ] Redis quota / read/write error does not crash read-only gameplay.
- [ ] Reddit deletion lifecycle is respected.

## E. Custom post flow

- [ ] Post data is below 2 KB and contains only a compact reference / public config.
- [ ] Full blueprint is persisted in Redis.
- [ ] Opening a challenge post resolves the referenced blueprint.
- [ ] Invalid / deleted / inaccessible challenge IDs have a safe fallback.
- [ ] Publish confirmation shows a real post result.
- [ ] The app does not claim a post was created when API call failed.

## F. UI / responsive / accessibility

- [ ] 1672 × 941 desktop visual hierarchy matches the reference image.
- [ ] 1366 × 768 laptop layout fits without clipping.
- [ ] 1024px tablet layout reflows without unusable board.
- [ ] 390 × 844 and 360 × 800 mobile layouts work.
- [ ] No page-level horizontal overflow.
- [ ] Canvas aspect / coordinate mapping remains correct after resize.
- [ ] Main actions have visible hover, focus, pressed, disabled states.
- [ ] Buttons have accessible names.
- [ ] Keyboard equivalents exist for essential pointer actions.
- [ ] Reduced-motion preference respected.
- [ ] Sound can be muted and is not autoplayed before user interaction.
- [ ] Text is readable and not clipped.
- [ ] Colour is not the only success/failure indicator.

## G. Product integrity

- [ ] No fake live user counts, online numbers, solve percentages, creator identities, or play counts in production.
- [ ] Development fixtures are easy to distinguish from production data.
- [ ] No fake success animation independent of simulation result.
- [ ] No main action is a dead button.
- [ ] No user HTML or scripts are executed.
- [ ] Challenge text and blueprint sizes are bounded.
- [ ] User deletion and report paths documented.

## H. Assets / sound

- [ ] Every asset path resolves locally.
- [ ] Fallback visuals work if an optional Blender sprite is missing.
- [ ] Sound manifest matches actual files.
- [ ] Every sourced sound has a license record and attribution.
- [ ] ElevenLabs outputs have provenance notes / applicable usage terms checked.
- [ ] Audio levels are balanced; loops stop when simulation stops.
- [ ] No copyrighted music / sounds without permission.

## I. Playtest plan

Test as at least two users in a real Devvit playtest community if available:

1. User A opens the seeded challenge and solves it.
2. User A creates and saves a new machine.
3. User A publishes the challenge as a Reddit post if permission allows.
4. User B opens the published post / feed item and loads the same blueprint.
5. User B attempts the machine and submits a result.
6. User A returns and can see updated aggregate attempt data.
7. Delete a challenge post in a test environment and check the app's deletion handling.
8. Reload both clients and verify state persists.

## J. Release evidence

Record:

- Git commit / branch.
- Node version and package manager.
- Exact build and type-check commands.
- Test count and pass / fail totals.
- Devvit playtest URL if actually produced.
- Whether custom-post publishing was tested.
- Known platform permission limitations.
- Asset credit file path.
- Known issues and workaround.

Never label a task “done” solely because code was generated. The game needs a real build and playtest check.
