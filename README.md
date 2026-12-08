# Rube Relay — Build • Share • Solve

A Reddit-native physics construction puzzle built on Devvit Web. Each challenge is a machine with a red ball and a basket. You add a few parts from a limited inventory, press **Run**, and try to get the ball into the basket. Players build their own machines, prove they can be solved, and publish them so other people in the subreddit can play them.

Built from the official `reddit/devvit-template-phaser` starter: Vite 8, Phaser 4.2.1, Hono 4, TypeScript 6, Devvit 0.15.4. The design brief is in `RUBE_RELAY_KIRO_BUILD_KIT/`.

## Setup

Requires Node ≥ 24 (`.nvmrc` pins 24.18.0; this was also checked on Node 26).

```bash
npm install
npm run type-check   # tsc --build (client, server, shared, tests)
npm run lint
npm test             # node:test unit tests: engine, levels, server, validation
npm run build        # dist/client + dist/server/index.cjs
```

### Local browser preview (no Reddit account needed)

```bash
npm run preview:local          # http://localhost:5190
```

This serves the real built client and the real server code backed by an in-memory store. It is for development only and is never bundled. Choose who you are with `/?as=alice`, `/?as=bob`, `/?as=mod` (moderator) or `/?as=anon` (logged out). To test two-user flows, open two browser profiles. Creating Reddit posts returns an honest "only inside a Devvit playtest" error here. Set `RR_DATE=YYYY-MM-DD` to pin the daily challenge's date.

End-to-end browser suite (uses installed Chrome through `playwright-core`):

```powershell
$env:RR_DATE='2026-12-06'; npm run preview:local   # terminal 1
node tests/e2e/run.mjs                              # terminal 2
```

### Reddit playtest

```bash
npm run login        # once
npm run dev          # devvit playtest: uploads and prints a playtest URL
```

Open the URL in a test subreddit. Then, from the subreddit's mod menu, choose **"Rube Relay: create game post"** to create the hub post (installing the app also creates one). `npm run deploy` / `npm run launch` upload and publish the app.

## Controls

| Action | Pointer / touch | Keyboard |
|---|---|---|
| Pick a part | Click / tap a palette tile | Tab to tile, Enter / Space |
| Place it | Click / tap the grid, or drag the tile onto the grid | — |
| Move a part | Drag it | Arrows (10 units), Shift + arrows (1 unit) |
| Rotate 15° | Toolbar ⟲ ⟳ | R / Shift + R |
| Flip belt, gear or magnet | Toolbar Flip | F |
| Longer / shorter | Toolbar | — |
| Delete | Toolbar | Delete / Backspace |
| Select next / previous part | — | ] / [ |
| Undo / redo | Toolbar | Ctrl + Z / Ctrl + Shift + Z (or Ctrl + Y) |
| Run / Reset | Buttons | Space (board focused) |
| Clear selection, close dialog | — | Escape |

Grid snap (10 units) is on by default. Parts cannot overlap or leave the board. A red ghost shows the reason when a placement isn't allowed.

## Parts

Ball, Ramp (fixed plank), Lever (pivoting see-saw), Bumper (launches the ball off its pad, with a speed cap and cooldown), Fan (pushes inside a visible zone, weaker toward the end), Gear (spinning rim that flings the ball), Conveyor (moving belt, reversible), Magnet (attracts or repels within a radius, force capped and falling off with distance), Crate (solid block), Basket (target: the ball must settle inside, so a quick pass-through doesn't count). `docs/GAMEPLAY.md` has the full description of each part and the level list.

## Architecture

```
src/shared/            pure TS, runs in browser and Node
  blueprint.ts         versioned schema, catalogue, limits, physics constants   (frozen contract)
  geometry.ts          footprints, overlap, bounds                              (frozen)
  validation.ts        validation for untrusted blueprints, solutions and text  (frozen)
  daily.ts             UTC daily keying                                         (frozen)
  api.ts               every route and DTO                                      (frozen)
  sim/types.ts, engine.ts, parts.ts   deterministic fixed-step (120 Hz) physics
  levels/              7-level daily pool + 3 samples, each with a verified solution
src/client/
  app/main.ts          entry: startApp({ root, api, createBoard })
  api/client.ts        typed fetch client
  board/               Phaser board behind BoardController (board/contract.ts)
  ui/                  DOM + CSS shell: tabs, stage, rail, dock, editor, dialogs
  audio/               AudioManager, manifest-driven, procedural placeholder tones
  splash.*             lightweight inline feed view
src/server/
  app.ts               createApi(deps): Hono routes, no Devvit import, so it is testable
  devvit.ts            binds real redis / reddit / context
  index.ts             mounts /api and /internal (menu + triggers)
  memoryStore.ts       in-memory Redis for tests and local preview
tools/local-preview.ts dev-only browser harness
tests/e2e/             playwright-core browser suite;  tests/harness/  visual harnesses
```

The physics engine is a small custom solver rather than Phaser's Matter plugin. This lets the same code run on the Devvit server: every submitted attempt and every published machine is **re-simulated on the server**, and that result is what gets recorded. Fast mode runs more fixed steps per frame with the same timestep, so the outcome is identical.

**Persistence** (Devvit Redis, scoped to each subreddit installation, known keys only, no scans): challenge records, feed indexes (New / Featured / Trending), per-challenge stats, personal bests, and leaderboards (sorted sets). Read-check-write updates use watch/multi/exec. Reddit post data holds only a compact pointer `{app, schemaVersion, challengeId, title, difficulty}`, checked to be under 2 KB. Deleting a post triggers a purge of the linked challenge. Full details: `src/server/README.md`.

**Policies**
- Daily challenge: `DAILY_POOL[daysSinceEpoch(UTC) mod 7]`, resetting at 00:00 UTC.
- Trending: Σ over the last 3 UTC days of (attempts × 1 + clears × 3).
- Fastest boards: lowest verified time; ties go to the earlier submission.
- Rate limits: 5 published challenges per hour and 30 attempts per minute per user. Identical resubmissions within 30 s are de-duplicated.
- Publishing requires the creator to solve their own machine; the server checks this by re-simulating.

## Known limitations

- **Reddit playtest not run yet.** The CLI is logged in, but `npm run dev` / `devvit playtest` has not been run, so creating Reddit posts, reading postData and moderator detection (`reddit.getModerators`) are untested on real Reddit. The same server code passed 37 server tests and the full local browser suite.
- **Transaction retries untested on real Redis.** The watch/multi/exec conflict-retry behaviour is tested only against the in-memory store.
- **Determinism checked on V8 only** (Node and Chrome). The server's result is authoritative, so a client running a different JS engine could in rare cases see a "server replay didn't confirm" message.
- **Client solves aren't cheat-proof.** The server re-simulation guarantees that a recorded clear really solves the machine, but it can't prove a human found that solution.
- **Audio.**
  - Recorded music and effects come from `RUBE_RELAY_AUDIO_PACK/` and are listed in `public/assets/audio/manifest.json`. Clicks, impacts, the conveyor and magnet loops, and the publish cue are still procedural.
  - `src/client/audio/manager.ts` is the only audio system; Phaser audio is off. It loads one soundtrack per screen with crossfades. Music starts on the first tap inside the expanded game view, because the tap on the feed splash doesn't carry over.
  - Test with `npm run build; node tests/e2e/audio.mjs`.
- **Procedural art.** All art is drawn in code (Canvas/SVG). Optional Blender renders go in `public/assets/parts/` and `public/assets/branding/`.
- **Featured has no moderator picks yet.** Until a moderator features a community machine, Featured shows the three built-in samples (labelled "Sample", real zero stats).

## Assets and licences

All visual and audio assets in the app are original and generated in code. No third-party images, fonts or sounds are bundled. Track any future files in `docs/ASSET_CREDITS.md`.
