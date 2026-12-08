# Rube Relay server

Hono app on Devvit Web. `index.ts` mounts `createApi(deps)` at `/api` and
`createInternal(deps)` at `/internal`. Only `devvit.ts` and `index.ts` import
`@devvit/web/server`; everything else gets its dependencies via `ServerDeps`
(`deps.ts`) so it runs in node tests and in `tools/local-preview.ts`.

| File | Purpose |
|---|---|
| `app.ts` | All `/api` routes from `src/shared/api.ts` |
| `internal.ts` | Menu action + `on-app-install` / `on-post-delete` triggers |
| `challenges.ts` | Daily / sample / community resolution, DTOs, seeding, feeds |
| `attempts.ts` | Attempt validation, rate limit, de-duplication, recording |
| `publish.ts` | Create, Reddit post, moderation, deletion purge |
| `leaderboard.ts` | Board scoring + queries |
| `drafts.ts` | Per-user drafts |
| `kv.ts` | Narrow Redis interface, outage guard, `transact` helper |
| `memoryStore.ts` | In-memory KV for tests / local preview |
| `keys.ts` | Redis key layout |

## Redis keys (all under `rr:`; no scans)

| Key | Type | Content |
|---|---|---|
| `rr:ch:<id>` | string | Challenge record JSON (community + samples; sample blueprints come from `src/shared/levels`) |
| `rr:sol:<id>` | string | Creator's verification solution. Never returned to clients |
| `rr:idx:new` / `rr:idx:featured` | zset | createdAt / featuredAt |
| `rr:trend:<YYYY-MM-DD>` | zset | Trending points earned that UTC day (expires after 4 days) |
| `rr:stats:<id>` | hash | attempts, clears, players |
| `rr:players:<id>` | hash | userId → 1 (first-attempt marker, `hSetNX`) |
| `rr:pb:<id>` | hash | userId → personal best ms |
| `rr:cleared:<userId>` | hash | challengeId → 1 (first-clear marker, `hSetNX`) |
| `rr:lb:ch:<id>:fastest`, `rr:lb:daily:<date>:fastest` | zset | fastest boards |
| `rr:lb:clears`, `rr:lb:creators` | zset | count boards (backed by `rr:count:clears` / `rr:count:creators` hashes) |
| `rr:names` | hash | userId → latest verified username |
| `rr:count:community` | string | visible published community challenges |
| `rr:drafts:<userId>` | hash | draftId → draft JSON (max `LIMITS.maxDrafts`) |
| `rr:post2ch` | hash | Reddit postId → challengeId |
| `rr:seed:v1` | string | signature of seeded sample slugs |
| `rr:rl:<scope>:<userId>:<bucket>` | string | rate-limit counters with expiry |
| `rr:dup:<userId>` | hash | `<challengeId>:<solutionHash>` → `<at>|<response JSON>` (30 s window) |
| `rr:locks` | hash | short-lived locks (one Reddit post per challenge) |

## Formulas

- **Trending** = sum over the last 3 UTC days (today included) of
  `1 × verified attempts + 3 × verified clears`. Each day bucket is read top
  200, merged, sorted by score desc; ties go to the newer challenge. The daily
  challenge is not part of the feed and is not scored.
- **Fastest boards**: score `elapsedMs + submittedAt / 1e13`, ascending. The
  fraction stays below 1, so `floor(score)` is the time and equal times rank
  the earlier submission first. Written only on a new personal best. Double
  precision resolves submission order to about 10–40 ms; closer ties fall back
  to member order.
- **Count boards** (`clears`, `creators`): score `count + (1 − reachedAt / 1e13)`,
  descending, so equal counts rank whoever reached the count first.
  `clears` = distinct challenges cleared; `creators` = +1 each time a different
  player first-clears one of the creator's community challenges.

## Integrity

- Identity comes only from Devvit `context.userId` / `context.username`.
- Every attempt and every publish is re-simulated with `deps.verify`
  (`runToCompletion`); the client result is informational (`mismatch`).
- Moderator check: `reddit.getModerators({ subredditName, username }).all()`
  and a case-insensitive username match, cached per request.
- Rate limits: 5 creations / hour, 30 attempts / minute per user.
- Read-check-write paths use `watch`/`multi`/`exec` through `transact()`
  (PB + fastest boards, record updates, draft cap) or atomic `hSetNX` /
  `hIncrBy` (players, first clears, counters).
- Store failures map to `503 unavailable`; no stack traces, keys or user ids
  reach clients.
- On post deletion the linked community challenge's title, description,
  blueprint, solution, stats and boards are purged and it leaves every index.
