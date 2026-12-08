# RUBE RELAY — Devvit Technical Architecture

> This is a target architecture, not a substitute for checking the exact SDK version and APIs present in the generated repository. Read the installed starter code and current official docs before implementing imports or configuration.

## 1. Official starting point

Reddit maintains a Phaser Devvit starter:

```bash
npm create devvit@latest --template=phaser
```

Its repository describes Vite, Phaser, Hono, and TypeScript, plus `npm run dev`, `build`, `deploy`, `launch`, and `type-check`. Its README says Node 22. The generic Devvit quickstart currently reports a different Node requirement, so **obey the exact `.nvmrc`, `engines`, package manager, and CLI output of the Phaser starter used for this project**.

References:

- https://github.com/reddit/devvit-template-phaser
- https://developers.reddit.com/docs/introduction/intro-games
- https://developers.reddit.com/docs/quickstart

## 2. Runtime architecture

```text
Reddit interactive/custom post
        |
        v
Devvit Web app shell
        |
        +-- React / CSS UI shell
        |      +-- Navigation / tabs
        |      +-- Community challenge rail
        |      +-- Part palette / dialogs / result panels
        |
        +-- Phaser 3 game scene
        |      +-- Board rendering
        |      +-- Drag / tap / keyboard input
        |      +-- Physics simulation
        |      +-- Component animations / sound hooks
        |
        v
Devvit server (Hono in official Phaser starter)
        |
        +-- Challenge API / validation
        +-- Blueprint repository
        +-- Attempt / score service
        +-- Reddit custom-post integration
        +-- Moderator / deletion lifecycle handling
        |
        v
Devvit Redis (per subreddit installation)
```

Keep the game simulation independent from React state. React owns shell/UI state; Phaser owns canvas-local state; shared typed payloads cross the boundary. Avoid a monolithic React component that also runs the entire physics loop.

## 3. Suggested source organisation

Adapt to the actual starter rather than forcing this exact tree:

```text
src/
  client/
    app/                 # React root / app shell, if starter uses React
    components/          # Tabs, cards, buttons, palette, dialogs
    styles/              # Tokens, responsive styles, accessibility
    game/
      config/             # Phaser configuration
      scenes/             # Boot, machine editor / simulation
      entities/           # Ball, components, target
      physics/            # World construction, fixed-step runner
      input/              # Pointer, touch, keyboard interactions
      rendering/          # Sprite mapping and effects
      audio/              # Audio manager and sound manifest
      serialization/      # Blueprint mapping for runtime
  server/
    routes/               # Challenge, attempts, feed, post APIs
    services/             # Challenge / attempt / post orchestration
    repositories/         # Redis access
    validation/           # Server-side input validation
    triggers/             # Reddit lifecycle / deletion triggers
  shared/
    contracts/            # DTOs / shared API types
    schemas/              # Blueprint and payload schemas
    constants/            # Component catalogue / limits
    utils/                # Deterministic seed and safe helpers
```

## 4. Suggested API contracts

Use the starter's server routing conventions. These are logical routes; adjust naming and transport to actual starter patterns.

| Operation | Purpose | Input | Output |
|---|---|---|---|
| `GET /api/bootstrap` | Context, daily challenge, counts | none | context + daily challenge |
| `GET /api/challenges` | Feed | sort, cursor | paginated challenge cards |
| `GET /api/challenges/:id` | Full blueprint | challenge ID | validated blueprint + metadata |
| `POST /api/challenges` | Save draft / create challenge | validated blueprint + metadata | new challenge ID |
| `POST /api/challenges/:id/publish` | Publish challenge post | challenge ID | Reddit post ID / URL if successful |
| `POST /api/challenges/:id/attempts` | Submit attempt result | outcome + metrics | accepted record / validation error |
| `GET /api/leaderboard` | Sorted records | period + metric | leaderboard rows |
| `POST /api/challenges/:id/reactions` | Optional feedback | reaction | updated aggregate |

Every route must authenticate / identify the requester using Devvit's current server context where applicable. Do not accept a client-supplied username as trusted identity. The user-facing UI can display public attribution from the verified context.

## 5. Data model

### Challenge record

```ts
interface ChallengeRecord {
  id: string;
  schemaVersion: 1;
  subredditName: string;
  creatorId: string;       // platform ID only if current API provides it
  creatorName: string;     // display handle from verified context
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  blueprint: MachineBlueprint;
  status: 'draft' | 'published' | 'hidden' | 'deleted';
  createdAt: number;
  updatedAt: number;
  publishedPostId?: string;
  attemptCount: number;
  successCount: number;
  featuredRank?: number;
  remixedFrom?: string;
}
```

### Attempt record

```ts
interface AttemptRecord {
  challengeId: string;
  userId: string;
  outcome: 'success' | 'failure' | 'timeout';
  elapsedMs?: number;
  partCount: number;
  submittedAt: number;
  simulationVersion: string;
}
```

Minimize retained personal information. Store only what is required for gameplay, moderation, and attribution. Define a cleanup policy and respect Reddit deletion events.

## 6. Redis key strategy

Current Devvit Redis documentation says app data is namespaced per subreddit installation. It supports a subset of Redis including strings, hashes, sorted sets, and transactions. It does not support every Redis command or data type, and key scanning should not be assumed.

Use known keys / indexes, for example (adapt to exact supported API):

- `rr:challenges` — hash keyed by `challengeId` containing compact serialized challenge records.
- `rr:challenge:new` — sorted set, score = created timestamp.
- `rr:challenge:trending` — sorted set, score = explicitly defined trending score.
- `rr:challenge:featured` — sorted set or explicit curated list using supported structure.
- `rr:leaderboard:daily:fastest` — sorted set for best completion times.
- `rr:leaderboard:daily:clears` — sorted set for successful clears.
- `rr:profile:<verified-user-id>` — compact user profile / aggregate stats if needed.
- `rr:attempts:<challenge-id>` — bounded attempt history or aggregate only.

Do not assume a list or set command is available. Verify all Redis methods against the installed package and current docs. Use bounded result counts and cleanup old history. Use transactions for read-check-write correctness (for example, one vote / one submission per user); single atomic increments may not need a transaction.

Current docs describe 5 MB per Redis request and different storage quotas for unpublished and published app installations. Handle Redis write failures gracefully; keep read-only gameplay working where possible and show a clear message when publishing / recording is temporarily unavailable.

Official reference: https://developers.reddit.com/docs/capabilities/server/redis

## 7. Reddit post data and custom posts

The current official post-data documentation states:

- Post data maximum is **2 KB**.
- It is attached to a post, shared across users, and sent to clients.
- Never store secrets or sensitive information in it.
- Larger records belong in Redis.
- `setPostData()` replaces the full object; merge existing fields intentionally.
- Updating post data does not automatically rerender every client.

Recommended post data:

```json
{
  "app": "rube-relay",
  "schemaVersion": 1,
  "challengeId": "rr_...",
  "title": "Get the ball into the basket!",
  "difficulty": "medium"
}
```

Full component arrays / blueprint stay in Redis. The client reads the `challengeId` from the post context and requests the full blueprint from the server. Validate that the blueprint belongs to the current subreddit installation / post context before loading it.

Use the current Devvit custom-post APIs (the docs show `reddit.submitCustomPost`) only after verifying the installed SDK signatures and permissions. Store the resulting Reddit post ID against the challenge record. If a publish API is unavailable for the current setup, allow saving to the community feed as a fallback and explain the missing permission / step.

Official reference: https://developers.reddit.com/docs/capabilities/server/post-data
Interactive post overview: https://github.com/reddit/devvit-docs/blob/main/docs/capabilities/interactive-posts/interactive_posts_overview.mdx

## 8. Realtime (optional, not MVP-critical)

Devvit Realtime is available to Devvit Web apps and has client subscriptions (`connectRealtime`) and server-side sends (`realtime.send`). The game is asynchronous-first, so do not require realtime for a player to create, publish, or solve a challenge. Add realtime only for live aggregate updates / event announcements after persistence is correct.

Official reference: https://developers.reddit.com/docs/capabilities/realtime/overview

## 9. Data safety and lifecycle

- Validate blueprint schema at every server write and read boundary.
- Store no executable code or user-provided scripts.
- Keep all challenge metadata bounded.
- Rate-limit create / publish / attempt endpoints.
- Use verified Devvit user context for ownership and attribution.
- Ensure only creator / authorised moderators can edit or hide a challenge.
- Remix creates a new record and records source attribution.
- Respect post / comment deletion events and remove retained user content where required by Reddit policy.
- Return structured errors; never leak raw stack traces, secrets, Redis keys, or user IDs to clients.
- Do not assume Redis data is shared across subreddit installations. A cross-community global leaderboard would require a separately authorised and explicitly designed shared service; it is out of MVP scope.

## 10. Devvit development cycle

1. Confirm Reddit Developer account / Devvit auth.
2. Start the generated template's `npm run dev` and wait for a successful playtest URL.
3. Open the actual Reddit playtest URL and refresh after code updates as instructed by CLI.
4. Test in a community / development subreddit where app installation and playtest are allowed.
5. Use the template's actual `build`, `type-check`, `deploy`, and `launch` scripts after inspecting `package.json`.
6. Never tell the user a build, deployment, or Reddit playtest passed without the corresponding successful command output and a real verification.

## 11. Kiro + Devvit MCP

Kiro's official docs support local stdio MCP servers via workspace MCP JSON configuration. Reddit's AI tools page documents the Devvit MCP package for agent-driven documentation search.

Optional Kiro workspace config entry (merge with existing config; do not overwrite other servers):

```json
{
  "mcpServers": {
    "devvit": {
      "command": "npx",
      "args": ["-y", "@devvit/mcp"],
      "disabled": false
    }
  }
}
```

Kiro command palette: **Kiro: Open workspace MCP config (JSON)**. Save and verify connection in the Kiro MCP panel. Use only when desired and trusted; the app must not depend on MCP at runtime.

References:

- https://kiro.dev/docs/mcp/
- https://developers.reddit.com/docs/guides/ai
