# RUBE RELAY — Kiro Build Kit

**Build • Share • Solve**  
A Reddit-native, physics-based construction puzzle where players build compact Rube Goldberg machines, publish them as challenges, and let other Redditors attempt them.

## What is in this kit?

- `prompts/MASTER_BUILD_PROMPT.md` — the main prompt to paste into Kiro with your strongest Claude model.
- `prompts/PHASE_PROMPTS.md` — smaller prompts for controlled build phases and reviews.
- `design/01_GAME_AND_PRODUCT_DESIGN.md` — complete product concept, game loop, rules, modes, and MVP scope.
- `design/02_VISUAL_DESIGN_SYSTEM.md` — detailed visual specification based on the supplied reference image.
- `design/03_SCREENS_AND_INTERACTION_SPEC.md` — screen-by-screen layout, controls, interactions, and responsive behaviour.
- `design/04_PHYSICS_AND_COMPONENT_SPEC.md` — simulation rules and component behaviours.
- `build/05_DEVVIT_ARCHITECTURE.md` — Devvit app architecture, persistence, Reddit post integration, and deployment notes.
- `build/06_KIRO_AGENT_WORKSTREAMS.md` — agent roles, ownership boundaries, and parallel work plan.
- `build/07_TESTING_AND_RELEASE_CHECKLIST.md` — required acceptance tests and submission readiness.
- `production/08_BLENDER_ASSET_BRIEF.md` — optional Blender workflow for polished 2D render assets.
- `production/09_AUDIO_PRODUCTION_BRIEF.md` — Freesound and ElevenLabs asset plan, exact sound list, and prompts.
- `production/10_ASSET_CREDITS_TEMPLATE.md` — licensing and attribution register.
- `research/06_full_55_project_winner_analysis.md` and the five inventories — the original research used to select the product strategy.
- `reference/RUBE_RELAY_UI_REFERENCE.png` — the generated visual target. Use it as a design reference, not as a flattened background image.

## Recommended way to start

1. Open the actual Rube Relay workspace folder in Kiro.
2. Make sure this kit folder is visible inside the workspace. Ideally keep it at `docs/rube-relay-build-kit/` so the agent can read it.
3. Attach or open `reference/RUBE_RELAY_UI_REFERENCE.png` in Kiro so the model can visually inspect it. The file is also available in this kit.
4. Select the strongest Claude reasoning/coding model available in Kiro for the lead agent. Use focused sub-agents only for bounded workstreams described in `build/06_KIRO_AGENT_WORKSTREAMS.md`.
5. Paste `prompts/MASTER_BUILD_PROMPT.md` into Kiro.
6. Let the lead agent inspect the workspace before changing it. The prompt explicitly says to preserve existing work and scaffold only if the repository is empty.

## Devvit project setup

The official Reddit Phaser starter currently documents this command:

```bash
npm create devvit@latest --template=phaser
```

The starter uses Vite, Phaser, Hono, and TypeScript. Its README currently says Node 22; the generic Devvit quickstart has a different Node requirement. **Follow the Node version pinned by the Phaser starter's `.nvmrc` / `package.json` and the current CLI output**, rather than overriding it from this document.

If the user workspace is already a valid Devvit app, do not run the scaffolding command over it. Inspect the current structure and use it.

After setup, the official Phaser starter documents these scripts (verify the actual generated `package.json` before use):

```bash
npm run dev
npm run build
npm run type-check
npm run deploy
npm run launch
```

`npm run dev` starts a Reddit playtest workflow. Reddit authentication and a development subreddit may be required. The agent must not pretend a playtest succeeded unless the command returns a ready URL and it has been opened and checked.

## Optional Devvit MCP in Kiro

Kiro supports workspace MCP configuration. If you want the agent to query Devvit docs/tools from inside Kiro, open the Command Palette and choose **Kiro: Open workspace MCP config (JSON)**. Merge this server entry into your existing file; do not overwrite other MCP servers:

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

Save and confirm the server reports as connected in Kiro. Only install MCP servers you trust. The project must remain buildable even when MCP is not connected; the agent can use the official docs linked in `build/05_DEVVIT_ARCHITECTURE.md`.

## Important product decision

The reference image is a high-level target for the **Play / Challenge desktop layout**. It is not permission to fake the game as a screenshot. Build the layout as real responsive React/CSS components and the machine board as a functional Phaser scene. The ball, ramps, levers, fans, bumpers, gears, conveyor, magnet, Run, Reset, and challenge feed must work.

The visual target should be recognisable, but adapt it responsibly to Reddit's actual interactive-post viewport and mobile. Do not draw an imitation Reddit platform header or use an unofficial Reddit Snoo asset; the app can show its own Rube Relay branding and the subreddit name supplied by Devvit context.

## Do not skip this gate

Before expanding beyond the first playable loop, get these all working:

- A player can load a seeded daily challenge.
- The player can place, move, rotate, and remove permitted components.
- Run starts the physics simulation and produces a visible win/fail result.
- Reset restores the exact editable state.
- The player can save a blueprint and reload it.
- Another player can load and attempt a shared blueprint.
- The UI is usable on desktop and a narrow mobile viewport.
- `npm run build` and `npm run type-check` pass.
