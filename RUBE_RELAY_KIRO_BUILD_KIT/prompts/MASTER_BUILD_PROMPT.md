# MASTER PROMPT — BUILD RUBE RELAY IN KIRO

You are the lead product engineer, game designer, UI engineer, Devvit engineer, technical director, and delivery owner for **RUBE RELAY**. Build a complete, polished, working Reddit game inside the currently open Kiro workspace. Use the strongest Claude model available for architecture, implementation planning, and integration. Delegate bounded tasks to sub-agents only when their file ownership is clear.

## 0. Read the project specification first

Before coding, read these files in full:

- `docs/rube-relay-build-kit/START_HERE.md` (or the equivalent path if the kit is stored elsewhere)
- `prompts/MASTER_BUILD_PROMPT.md`
- `design/01_GAME_AND_PRODUCT_DESIGN.md`
- `design/02_VISUAL_DESIGN_SYSTEM.md`
- `design/03_SCREENS_AND_INTERACTION_SPEC.md`
- `design/04_PHYSICS_AND_COMPONENT_SPEC.md`
- `build/05_DEVVIT_ARCHITECTURE.md`
- `build/06_KIRO_AGENT_WORKSTREAMS.md`
- `build/07_TESTING_AND_RELEASE_CHECKLIST.md`
- `production/08_BLENDER_ASSET_BRIEF.md`
- `production/09_AUDIO_PRODUCTION_BRIEF.md`
- `research/06_full_55_project_winner_analysis.md`
- `reference/RUBE_RELAY_UI_REFERENCE.png`

If the kit is not at `docs/rube-relay-build-kit/`, locate it by filename. Do not ask the user to re-enter information that is in these files.

## 1. First action: inspect, do not overwrite

1. Inspect the current repository, `package.json`, `devvit.json`, `src/`, `public/`, `.kiro/`, Git status, available tests, and any existing scene/game assets.
2. Identify whether this is already a Devvit project and which template / SDK / Node version it uses.
3. Preserve existing user work. Do not delete, regenerate, or overwrite a working project to impose a preferred scaffold.
4. If the workspace is empty or is not yet a Devvit app, use the official Reddit Phaser starter workflow: `npm create devvit@latest --template=phaser`. Follow the version pinned by the generated starter and its `.nvmrc`; do not invent dependency versions.
5. Produce a short implementation plan and a file-ownership map, then begin implementation. Do not stop after writing a plan.

## 2. Product mission

Create **RUBE RELAY — Build • Share • Solve**, a Reddit-native physics construction puzzle.

A player receives a compact challenge, assembles a machine from constrained parts, and tries to get a red ball into a target basket. The machine can be saved and shared as a challenge. Other Redditors can open it, run it, attempt to solve it, compare solutions, and create their own machines. The community challenge feed showcases real player-created machines.

The three essential loops are:

- **Play:** attempt a daily or community machine challenge.
- **Create:** build a machine from a constrained component palette and publish its blueprint.
- **Community:** browse, attempt, rate, and discuss other players' challenges.

The game must feel like a community activity that happens to be a game—not a generic game with a Reddit logo attached.

## 3. Design target — match the supplied image

Use `reference/RUBE_RELAY_UI_REFERENCE.png` as the main art-direction reference. Reproduce its composition, density, colour language, rounded panels, blue blueprint board, orange wood pieces, red ball, glowing turquoise active controls, and polished playful game identity.

Do not use the reference PNG as the page background or fake gameplay by placing the image in an `<img>` element. Rebuild it as real code:

- React/CSS for app chrome, panels, tabs, challenge cards, stats, toolbars, and dialogs.
- Phaser for the interactive machine board, drag/drop objects, physics, animation, and input.
- SVG / CSS / canvas / transparent sprite assets for logos, icons, and decorative elements.
- Optional Blender-rendered sprites as individual assets, never as a single flattened interface.

The reference image depicts a desktop layout. Make a deliberate responsive reflow for mobile and actual Reddit post viewports. Keep the same brand identity and gameplay clarity.

## 4. Preferred technical foundation

Use the official Devvit Phaser starter if a new scaffold is needed. The official starter identifies Vite + Phaser + Hono + TypeScript and documents `npm create devvit@latest --template=phaser`. Respect the generated template and its installed SDK versions.

Preferred separation:

- **Devvit app / Reddit integration:** the installed Devvit SDK and `devvit.json`.
- **Client UI:** React (if included by the current starter; if not, use the starter's supported UI structure) and CSS.
- **Game board:** Phaser 3, with Matter physics for 2D rigid bodies if supported by the installed Phaser build and bundle. Confirm actual APIs in the installed package before coding.
- **Server:** the starter's Hono server and current Devvit server APIs.
- **Persistence:** Devvit Redis via the current supported package / APIs.
- **Shared types / validation:** TypeScript schemas and pure shared functions in the starter's shared folder.
- **Assets:** local app assets. Avoid runtime calls to unapproved external asset hosts.

Do not migrate to Unity, Blender as the runtime, Three.js, a separate hosted backend, or an unrelated stack unless a concrete Devvit limitation is discovered and documented. Blender is an optional asset-production tool, not the game runtime.

## 5. MVP functionality — must actually work

### 5.1 Play Challenge

- Load a deterministic seeded daily challenge.
- Show a clear objective such as **“Get the ball into the basket!”**
- Display the machine on a blue blueprint grid.
- Allow the player to add permitted parts from the palette, move them, rotate them, and remove them.
- Enforce a component budget and valid placement bounds.
- `Run` launches a simulation; `Reset` restores the exact pre-run editable state; `Fast` toggles a faster playback mode without changing the simulated result.
- On success, show a clear success state, the solved time / move count if implemented, and a route to submit the solution.
- On failure, show a useful, non-punitive result and allow immediate retry.

### 5.2 Build a Machine

- Start with a blank or sample machine, a fixed start point, a target, and a constrained parts inventory.
- Place, move, rotate, delete, undo, redo, and test components.
- Add a concise title and description; validate machine bounds and component count before saving.
- Preview the machine before publication.
- Persist the blueprint and create a Reddit interactive challenge post when the current Devvit permissions and API allow it.

### 5.3 Community Challenges

- Display a real list of saved / published challenge blueprints (not hardcoded fake live data).
- Provide Featured / New / Trending sorting using actual stored metadata.
- Each card opens a playable blueprint.
- Track attempts, successful clears, creator, and aggregate solve-rate if real data exists.
- Include graceful empty states for a new community.
- Seed example challenges only in development / demo seed data and label them as sample content.

### 5.4 Daily Event

- Provide one shared daily challenge based on a stable date/seed strategy.
- The challenge must not change on every refresh.
- Define timezone and reset policy in code and docs. Prefer UTC for server-side daily keying unless a competition spec requires otherwise.
- A streak is optional and must never be the sole retention hook.

### 5.5 Leaderboard

- Provide per-community rankings for best clear time / successful attempts / creator engagement as clearly distinguished metrics.
- Do not invent online counts, plays, solves, or player names. Show only real server data or an honest “Be the first” empty state.
- Use atomic or transaction-safe updates where a read-check-write sequence must be correct.

## 6. Physics and gameplay rules

Follow `design/04_PHYSICS_AND_COMPONENT_SPEC.md`. At minimum implement distinct, testable behaviour for:

- Ball
- Ramp
- Lever
- Bumper
- Fan
- Gear
- Conveyor
- Magnet
- Target basket

The game must not merely animate pre-recorded successful solutions. Each run must be calculated from the saved machine blueprint and the current simulation state.

Use a fixed simulation timestep, stable reset semantics, predictable component placement, collision bounds, run timeout, and deterministic challenge seeds where possible. Keep physics simulation client-side for responsive play. Do not claim a client-reported solve is cheat-proof. Apply server-side schema validation, ownership checks, rate limiting, duplicate-attempt handling, and basic plausibility checks. If robust server replay verification is feasible without delaying the MVP, add it as a separate enhancement and document it.

## 7. Reddit integration must be meaningful

Use Devvit interactive posts / custom posts as the native distribution surface where supported by the current SDK. A user-created machine should be capable of becoming a challenge another Redditor can open and play.

Persist the full blueprint in Redis, and place only a compact reference (for example `challengeId`, schema version, title, difficulty) in post data. Current official docs state post data is limited to 2 KB, is sent to clients, is post-scoped, and is not secret storage. Do not serialize the complete large blueprint into post data.

Respect the current Devvit Redis model:

- Redis is namespaced per subreddit installation; do not assume one global database across all communities.
- Maintain known collection/index keys; do not rely on scanning every Redis key.
- Use supported hashes, strings, sorted sets, and transactions; do not assume unsupported Redis lists or sets exist.
- Sorted sets are suitable for leaderboards.
- Remove app-held user content when its Reddit post/comment is deleted, using current deletion triggers where applicable.

Realtime channels are optional. The game is asynchronous-first; do not add live multiplayer or a realtime layer unless it adds concrete value and is reliable. The official Devvit Realtime feature is available in Devvit Web and uses server-side sends and client subscriptions; use it only after the core asynchronous flow is complete.

Do not add an external database, analytics service, account system, or web server without explaining why Devvit's native capabilities are insufficient.

## 8. UI requirements

Implement the details in `design/02_VISUAL_DESIGN_SYSTEM.md` and `design/03_SCREENS_AND_INTERACTION_SPEC.md`.

- Desktop: wide blue machine board as dominant centre panel; community challenge list on the right; lower build palette; strong dark navy framing.
- Tablet: keep board dominant; move challenge rail below or into a collapsible side panel.
- Mobile: stack panels; make the canvas a usable landscape-capable area; use touch-first drag handles and a horizontally scrollable part tray; no tiny buttons or hover-only functionality.
- Use actual focus states, keyboard access where applicable, ARIA labels, reduced-motion preferences, visible loading/error/success states, and adequate contrast.
- Make typography legible; avoid dense tiny text.

## 9. Asset and audio workflow

Read `production/08_BLENDER_ASSET_BRIEF.md` and `production/09_AUDIO_PRODUCTION_BRIEF.md`.

- Prefer crisp 2D assets for the core game. Optional Blender renders may be used for ramps, levers, gears, fan, conveyor, magnet, ball, basket, and logo details.
- Do not make a 3D scene necessary for ordinary gameplay.
- Provide clearly named placeholder assets or simple procedural fallback art so the app works before the user creates final audio / Blender assets.
- Prepare a manifest and attribution register. Do not bundle copyrighted or unlicensed sounds.
- The user will create / source audio with ElevenLabs or Freesound. Do not attempt to access the user's ElevenLabs account, generate external files, or hardcode API keys.

## 10. Code quality and safety

- Strict TypeScript where practical; no `any` for core game state without justification.
- Validate all server inputs and client-to-server payloads.
- Keep the simulation schema versioned.
- Sanitize titles and descriptions; treat user-created content as untrusted.
- Do not render raw user HTML or execute user-provided scripts.
- Limit component count, blueprint size, text length, submissions, and rate of actions.
- Respect Reddit user deletion and moderator controls.
- Avoid storing personal data that the game does not need.
- Do not hardcode secrets, keys, access tokens, fake production metrics, or test usernames.
- Use accessible labels, keyboard alternatives, and touch-friendly targets.
- Never leave nonfunctional buttons, fake loading spinners, TODO-only primary actions, or mock backend methods in production paths.

## 11. Agent orchestration

Use `build/06_KIRO_AGENT_WORKSTREAMS.md`. The lead agent owns architecture, shared types, package files, app integration, final QA, and merge decisions. Sub-agents must not concurrently edit shared files such as `package.json`, `devvit.json`, global CSS, shared state types, or route registries without explicit coordination.

Parallelize only after the lead agent has created the project skeleton, contracts, and file ownership. Require each agent to return changed-file list, tests run, open issues, and assumptions.

## 12. Required delivery phases

### Phase A — audit and scaffold
Inspect repo, confirm Node and Devvit SDK, preserve user files, scaffold only if required, run baseline build.

### Phase B — design system and playable board
Implement branded shell and fully interactive Phaser board. Use a seeded sample level. Prove all essential components work before adding social features.

### Phase C — builder and challenge lifecycle
Create / edit / test / save / reload blueprint. Add challenge metadata and validation. Add undo / redo if practical without weakening core controls.

### Phase D — Devvit persistence and Reddit post distribution
Implement Redis data layer, community feed, post-to-blueprint loading, safe challenge publication, attempts, and leaderboard. Add realtime only as optional polish.

### Phase E — polish and launch readiness
Add sound hooks, accessible responsive UI, load/error/empty states, seed content, mobile QA, tests, type checking, build, and documentation.

Do not mark a phase complete until its acceptance criteria have been tested. If a platform capability is blocked by permissions or current SDK limits, implement a working fallback, document the limitation, and tell the user exactly what authorization or manual step is still required.

## 13. Definition of done

The project is done only when all are true:

1. The app builds cleanly with the generated starter's build script.
2. Type-check / lint passes using the project's scripts.
3. A player can load, edit, run, reset, and solve a challenge.
4. Each MVP part has a distinct observable effect.
5. A blueprint can be saved and reloaded without losing data.
6. A second user / playtest session can load a published community challenge from the backend / Reddit post flow.
7. The community list and stats come from persisted data or honest empty states.
8. Responsive desktop and mobile layouts are checked.
9. No critical controls are decorative or inert.
10. Asset licenses and remaining user-provided audio assets are documented.
11. README explains setup, playtest, controls, app architecture, and known limitations.
12. Final response reports files changed, commands run, tests passed/failed, deployed/playtest status, and any manual steps. Do not claim deployment without a successful CLI result.

## 14. Start now

Inspect the actual workspace and the included image first. Then implement Phase A and Phase B. Give the user a concise progress update after the audit and after the first playable board is working. Do not stop at recommendations, pseudocode, mockups, or a static screenshot. Build the real application.
