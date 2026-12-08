# Rube Relay — agent guide

Devvit Web app (Vite + Phaser 4 + Hono + TypeScript) built from the official
`reddit/devvit-template-phaser` starter. Design source of truth:
`RUBE_RELAY_KIRO_BUILD_KIT/` (start with `prompts/MASTER_BUILD_PROMPT.md`).

## Commands

- `npm run type-check` — `tsc --build` over client, server, shared, tests.
- `npm run lint` — ESLint.
- `npm test` — node:test unit tests (`src/**/*.test.ts`, run with `--experimental-strip-types`).
- `npm run build` — Vite build of client + server into `dist/`.
- `npm run preview:local` — local browser harness with an in-memory store (dev only, not shipped).
- `npm run dev` — `devvit playtest` (needs `npm run login` first).

## Rules

- Shared and server code import relative modules with explicit `.ts` extensions so node tests run them directly.
- Only erasable TypeScript syntax (no enums, namespaces, parameter properties).
- No `any`. Avoid casts; validate unknown data instead.
- Client UI is plain DOM + CSS (the starter has no React). Never use `window.alert`; use in-app dialogs.
- Use `navigateTo` from `@devvit/web/client` instead of `window.location`.
- Never fabricate metrics, user names, or online counts. Show real data or an honest empty state.
- Treat titles / descriptions as untrusted: render with `textContent`, never `innerHTML` with user data.

## File ownership

| Area | Owner | Paths |
|---|---|---|
| Contracts, config, entrypoints, tokens | Lead | `package.json`, `devvit.json`, `vite.config.ts`, `tsconfig*.json`, `tools/tsconfig.*`, `eslint.config.js`, `src/shared/blueprint.ts`, `src/shared/geometry.ts`, `src/shared/validation.ts`, `src/shared/daily.ts`, `src/shared/api.ts`, `src/shared/sim/types.ts`, `src/client/board/contract.ts`, `src/client/api/**`, `src/client/app/**`, `src/client/game.html`, `src/client/styles/tokens.css`, `README.md` |
| Physics engine + Phaser board | Physics agent | `src/shared/sim/**` (except `types.ts`), `src/client/board/**` (except `contract.ts`) |
| UI shell, screens, audio | UI agent | `src/client/ui/**`, `src/client/audio/**`, `src/client/styles/**` (except `tokens.css`), `src/client/splash.*`, `public/assets/**` |
| Devvit server + persistence | Backend agent | `src/server/**`, `tools/local-preview.ts` |
| Levels and content | Gameplay agent | `src/shared/levels/**`, `docs/GAMEPLAY.md` |
| QA | QA agent | `tests/**`, `docs/QA_REPORT.md`; fixes elsewhere only via lead |

Changes to a frozen contract go through the lead.
