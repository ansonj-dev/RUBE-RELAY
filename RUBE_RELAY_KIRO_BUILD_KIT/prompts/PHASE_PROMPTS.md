# RUBE RELAY — PHASE PROMPTS FOR KIRO

Use these after the master prompt when you want controlled, reviewable milestones. Do not paste all phases at once if the repository is still being scaffolded.

## Prompt 1 — Repository audit and architecture

Read the Rube Relay build kit. Audit the current workspace and preserve existing code. Confirm Devvit / Phaser / Hono / TypeScript / Node versions, inspect scripts and app permissions, and map the current architecture. If the repo is empty, scaffold from the official Phaser Devvit template. Create the minimal shared contracts, a project README, and Kiro steering files. Run the baseline type-check and build. Report exact commands and results. Do not implement UI yet.

## Prompt 2 — Visual shell from the reference image

Use `reference/RUBE_RELAY_UI_REFERENCE.png`, `design/02_VISUAL_DESIGN_SYSTEM.md`, and `design/03_SCREENS_AND_INTERACTION_SPEC.md`. Implement the responsive Rube Relay shell with the brand banner, tabs, challenge stage, community challenge rail, actions, and component palette. Use real React/CSS components and real assets/SVGs. Do not use the screenshot as a background or flattened UI. The board must mount a real Phaser scene, even if the first commit only has the seeded ball/ramp/target prototype. Verify desktop and mobile layout.

## Prompt 3 — Physics board and builder

Implement the Phaser simulation and machine editor according to `design/04_PHYSICS_AND_COMPONENT_SPEC.md`. Build component data models and fixed-step simulation. Implement ball, ramp, lever, bumper, fan, gear, conveyor, magnet, and basket behaviours. Support drag/drop, touch, move, rotate, delete, Run, Reset, Fast, undo, and redo. Add deterministic reset and win detection. Add focused unit tests for component rules and simulation edge cases. Do not add backend or community feed until the local loop works.

## Prompt 4 — Devvit backend and community loop

Use `build/05_DEVVIT_ARCHITECTURE.md`. Inspect the exact installed Devvit SDK APIs before coding. Add Redis persistence, schema validation, challenge creation / update / retrieval, attempt records, featured/new/trending indexes, per-community leaderboard, and safe custom-post creation/loading. Keep blueprint JSON in Redis and only a compact challenge reference in Reddit post data. Respect per-subreddit Redis isolation, quotas, deletion triggers, and transactional updates. Add integration tests or testable service-level tests. Do not fake live users or live metrics.

## Prompt 5 — Final polish and playtest

Use `build/07_TESTING_AND_RELEASE_CHECKLIST.md`. Test every primary interaction, desktop and mobile layouts, persistence, refresh/resume, malformed blueprints, failure states, and real playtest path. Remove dead controls, placeholder data from production mode, console noise, and TODOs in primary flows. Confirm Node version and all scripts from the generated template. Run type-check, tests, and build. If Devvit authentication prevents playtest/deployment, state that precisely and leave all local build checks complete.

## Prompt 6 — Code review and integration audit

Review the entire implementation against every build-kit document. Look for race conditions in Redis, schema drift, client/server trust problems, memory leaks in Phaser, listeners not removed on scene shutdown, touch input gaps, mobile overflow, incorrect reset behaviour, bad physics edge-cases, non-working buttons, missing ARIA labels, and unused assets. Fix issues rather than only listing them. Return a prioritized final audit with test evidence.
