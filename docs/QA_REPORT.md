# Rube Relay — QA report

## Environment

Windows, Node 26.14.0, npm 11.21.3, Chrome (installed) driven by playwright-core 1.65.2. The server is `npm run preview:local` with `RR_DATE=2026-12-06` (daily = "Opposites Attract"). It runs the real built client, the real `createApi` server code, the real engine for verification and an in-memory store. Raw results: `tests/e2e/results/*.json`, full log: `tests/e2e/run-log.txt`, screenshots: `tests/e2e/screenshots/`.

## A. Static checks

| Command | Result |
|---|---|
| `npm run type-check` | pass |
| `npm run lint` | pass (0 problems) |
| `npm test` | 83 / 83 pass (engine 24, levels 15, server 37, validation 7) |
| `npm run build` | pass: `dist/client`, `dist/server/index.cjs` |

## Browser suite (`node tests/e2e/run.mjs`): 177 passed, 0 failed

| Section | Checks | Highlights / evidence |
|---|---|---|
| B First session | 9/9 | Tutorial shows, dismisses and stays dismissed; daily objective + Run + 9 tiles visible; no console errors. `B-first-view-1672x941.png` |
| C Editor + physics | 25/25 | Arm + tap-to-place, palette drag, move, rotate 15° (buttons and R), resize, flip (F), nudge, delete, undo/redo (buttons and keys), budget "0 of 1 left", overlap rejected, Reset restores parts exactly, Fast outcome identical. `C-*.png` |
| D Solve daily | 8/8 | Success "5.42s", server "Verified: 5.42s · New personal best! · Rank #1", server stats `{attempts:3, clears:1, players:1, bestMs:5425}`, parts persist across reload. `D-success.png` |
| E Failure | 3/3 | "The ball got stuck…", Try again, attempt count 1→2 |
| F Build / publish | 19/19 | Validation summary, inventory steppers, Save Draft → reload → draft loads intact, unsaved-changes warning, unsolved machine can't be published, publish after solving, honest Reddit-post error locally |
| G Second user | 14/14 | Bob sees u/alice's machine in New, loads the identical blueprint, solves it (server-verified 2.24s), alice sees 2 plays and 50% clear rate, real leaderboard rows, alice credited in Top creators, countdown ticks |
| H Moderation | 7/7 | Bob has no mod UI (403 on the API); mod can feature (star) and hide (removed from all feeds, 404 for others) |
| I Logged out | 6/6 | Can play; "couldn't be recorded"; drafts / publish say "Log in to Reddit…" |
| J Malformed API | 14/14 | Bad blueprint, oversized / non-JSON body, unknown sort, bad cursor / id, over-inventory solution, bad clientResult → 400 JSON, no stack traces |
| K Responsive | 39/39 | 1672×941, 1366×768, 1024×768, 390×844, 360×800 × Play / Build / Daily / Leaderboard: no horizontal overflow, canvas aspect 2.667, mobile controls ≥ 44 px, touch tap-to-place at 390×844 |
| L Accessibility | 19/19 | All controls named, dialog focus trap + Escape restores focus, Tab reaches tabs / Run / tiles, focus ring on 70 stops, aria-live on placement, prefers-reduced-motion respected, contrast text ≥ 9.1:1 and muted ≥ 5.7:1 on all panels |
| M Integrity | 9/9 | `innerHTML` used only for static SVG; no TODOs; no hardcoded metrics; post-data size check; success UI driven only by simulation outcome; 56 buttons clicked across tabs, none dead |
| N Cleanup | 5/5 | One board canvas after 24 tab switches and 5 challenge loads; heap 41.2→41.6 MB; audio loops stop on reset and on finish |

## Issues found and fixed

| Severity | Issue | Fix |
|---|---|---|
| Medium | Seeded samples tied with or outranked moderator-featured and new community machines in Featured / New | `src/server/challenges.ts`: samples get tiny index scores, so real picks always rank first |
| Low | The e2e scripts assume one particular daily level and broke when the UTC day changed | `tools/local-preview.ts`: `RR_DATE` pins the server day; documented in `tests/e2e/run.mjs` |
| Low | Favicon 404 in the console | `<link rel="icon" href="data:,">` in `game.html` / `splash.html` |
| Low | Ball tile cycled `selectNext` to find the ball | Contract gained `BoardController.select(id)`; UI uses it |

## Open

- Not yet checked on real Reddit: Devvit playtest (`npm run dev`), Reddit post creation, postData loading and moderator detection. The CLI is logged in as u/kuttappisir; the playtest command hasn't been run.
- The checklist's post-deletion check (I.7) is covered only by a server unit test. It also needs checking in a playtest subreddit.
