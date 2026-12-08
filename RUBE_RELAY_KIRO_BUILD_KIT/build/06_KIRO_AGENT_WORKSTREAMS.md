# RUBE RELAY — Kiro Agent Workstreams

## Operating model

Use one lead Claude agent as the architect / integrator. Sub-agents are specialists with clear folder ownership. The lead agent owns shared types, package files, Devvit configuration, global architecture, app integration, and final QA.

Do not launch all agents before the lead has inspected the current repo and agreed the data contracts. Parallel work without shared contracts creates conflicting React state, physics models, API shapes, and package changes.

## Lead agent — Architect / integrator

**Owns:** repository audit, scaffolding, project structure, shared types, core architecture, `package.json`, `devvit.json`, app entrypoints, global CSS / tokens, integration, final testing, README.

**Responsibilities:**

- Read every build-kit document and the reference image.
- Check official Devvit docs and the exact installed SDK.
- Define blueprint and API contracts before delegating.
- Create a clean working baseline and `AGENTS.md` / `.kiro/steering/` guidance.
- Assign folders and avoid overlapping writes.
- Review all sub-agent output and run integration tests.
- Never claim a task is finished without evidence.

## Agent 1 — Game engine / physics specialist

**Owns:** `src/client/game/**` and physics-focused tests, except shared contract files owned by lead.

**Task:** Implement Phaser board, machine rendering, fixed-step simulation, component behaviours, editor pointer/touch input, Run/Reset/Fast, success/failure, cleanup. Use the lead's frozen blueprint schema. Do not change global app shell, package scripts, `devvit.json`, or server routes without requesting coordination.

**Acceptance:** All nine component types have observable behaviour; reset is exact; no listener / timer leaks; board scales without distorting blueprints.

## Agent 2 — UI / responsive design specialist

**Owns:** `src/client/components/**`, `src/client/styles/**`, and agreed React screen modules. Do not own Phaser internals.

**Task:** Recreate the reference image's design hierarchy, panels, typography, hero banner, tabs, challenge feed, results, part palette, mobile reflow, focus states, and empty/loading/error states. Mount the Phaser scene through the agreed component interface.

**Acceptance:** Actual UI components, not screenshot background; desktop and mobile checked; no inert controls; keyboard/touch alternatives.

## Agent 3 — Devvit backend / persistence specialist

**Owns:** `src/server/**` and backend tests. Shared API types are owned by lead.

**Task:** Use current Devvit server APIs and `@devvit/redis` version from the generated template. Build validated challenge storage, community feed indexes, attempts, leaderboard, custom-post integration, deletion handling, and safe error contracts.

**Acceptance:** Persistence survives refresh / separate playtest sessions; no reliance on global key scan; post data only contains compact challenge pointer; no fake metrics; transactional operations where required.

## Agent 4 — Product / gameplay content specialist

**Owns:** `docs/`, `src/shared/constants/` only when lead grants it, and seed challenge fixtures. Do not edit shared contracts or engine implementation.

**Task:** Design a first daily challenge, three community sample blueprints, clear instructions, component inventory / difficulty values, result copy, empty states, and beginner onboarding. Ensure fixture machines can be played in the actual simulation.

**Acceptance:** Seed levels are valid, solvable where labelled solvable, and understandable in under 15 seconds.

## Agent 5 — QA / accessibility reviewer

**Owns:** `tests/**`, test reports, and clearly isolated fixes approved by lead.

**Task:** Create unit / integration test plan, run component behaviour tests, verify mobile layouts, test save/load and malformed payloads, inspect keyboard access, contrast, reduced motion, and game-state cleanup. Find dead buttons and state race conditions.

**Acceptance:** A concrete report lists command, result, issue severity, and reproduction steps. Fix the high-severity issues, not just report them.

## Agent 6 — Asset / audio pipeline specialist (optional)

**Owns:** `assets/**`, `production/**`, manifests, preview renders, and sound hooks only through agreed interface.

**Task:** Prepare local sprite manifests and fallback assets; document Blender render workflow; add sound hooks and manifest entries. Do not generate unlicensed audio or download arbitrary assets. The user will create ElevenLabs outputs or source Freesound files and place them into the named asset paths.

**Acceptance:** All assets have consistent naming, dimensions, license / provenance records, and fallback behaviour.

## Parallel execution order

### Stage 1 — Lead only

Audit repo, scaffold if necessary, freeze file structure, blueprint schema, API contracts, Phaser scene mount interface, and design tokens.

### Stage 2 — Parallel specialists

- Physics agent implements the scene and component runtime.
- UI agent implements the shell and responsive layout.
- Backend agent implements the persistence contract.
- Product agent prepares fixtures and daily challenge content.

Lead agent reviews shared types and package changes before merging.

### Stage 3 — Integration

Lead merges and connects React ↔ Phaser ↔ Devvit API. Agents do not change each other's files without coordination.

### Stage 4 — QA and assets

QA agent tests integrated flows; asset agent adds sprites / sound hooks; lead resolves issues and signs off.

## Required sub-agent handoff format

Every agent returns:

1. Goal completed.
2. Files created / changed.
3. Exact commands and tests run.
4. Test results.
5. Known limitations / assumptions.
6. Any change needed in another agent's contract.
7. Next dependency or blocker.

## Conflict rules

- One owner per file at a time.
- Only lead edits `package.json`, `devvit.json`, Vite configuration, shared type contracts, global route registration, and root app entrypoints.
- Do not add dependencies independently from multiple agents.
- No agent may replace the chosen framework or template.
- If a platform API signature is unclear, inspect local package types and official docs; do not guess and ship.
