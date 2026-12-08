# From 55 Reddit Games to Rube Relay — Research-to-Design Decisions

This document condenses the supplied `06_full_55_project_winner_analysis.md` into build decisions. The original user-supplied research report and five inventory files are included in this folder for the agent to inspect directly.

## Important evidence boundary

The research report is desk research based on official award announcements, event briefs, project pages, and creator descriptions. It explicitly does not claim that every one of the 55 games was personally play-tested end-to-end, and it does not reconstruct unpublished judge scores. Some of the first 11 items in each gallery screenshot are not official winners or honorable mentions. The report's award audit—not gallery order—is the reliable classification.

## Official winner examples in the report

- **Fun and Games with Devvit Web (2025):** Oneline — Best UGC App; Hexaword — Best Daily Game App.
- **Games with a Hook (2026):** Sketchy Solutions — Best App with a Hook; Cattack! — Best Use of Phaser; TinTen — Best Use of User Contributions. Dictionary Fills was a retention award winner missing from the user's 11-project slice.
- **Community Games Challenge (2025):** Tower Race — Community Game Winner. BlockRift — separate Kiro Challenge Winner, not the main community game winner.
- **Games and Puzzles (2024):** multiple first / second / third awards across Word Game, Puzzle Game, and Tabletop Game, plus a separate UGC award for 575.
- **Reddit Daily Games (2026):** BridgeDit! — Best Daily Game; Sneakle — Best Use of GameMaker; krawlings — Best Use of User Contributions; SerpenTiles — Best Mobile Gameplay.

## Repeated patterns

1. One clear core action.
2. A meaningful community consequence.
3. User contributions become playable content.
4. Daily or evolving freshness gives people a shared reason to return.
5. Social judgement (votes, theories, comments) changes game outcomes.
6. Asynchronous participation fits Reddit better than requiring everyone to be online at once.
7. Strong UX and polished first session matter.
8. The demo should make the best mechanic easy to discover and test.

## Specific design inspirations

| Research example | Observed pattern | Rube Relay application |
|---|---|---|
| Oneline | constrained contribution creates open-ended community interpretation | constrained machine parts create many possible machine solutions |
| BridgeDit! | accessible physics construction with alternative solutions and daily play | daily contraption objectives and clear success feedback |
| Tower Race | a player's creation becomes another player's challenge | machine blueprints become playable challenge posts |
| Tankdit! / Golfddit! | user-created maps / courses supply new content | user-created contraptions supply the challenge feed |
| Pixel Together | shared outcome from small contributions | community challenge metrics and featured creations show collective activity |
| Daily Dungeon | Reddit participation affects game state | use post / community interaction for challenge distribution and optional feedback; do not force comments as the only controller |
| Sketchy Solutions | audience curiosity about other people's creations | creator cards, solve rate, and featured machines invite discovery |
| krawlings | persistent identity and multiple linked loops | creator reputation / machine history as a later feature, after the core loop |
| Fully Packed | community votes can select future game content | optional community feature vote for future part / theme rotation |

## Why Rube Relay is a defensible synthesis

Rube Relay has a short objective (“get the ball into the basket”), a visible and tactile action (place / rotate mechanical parts), a contribution artifact (the saved blueprint), a social consequence (other people play your machine), and a recurring loop (daily and featured community challenges). It brings together several patterns without cloning one winner's game.

## What not to infer

- No research supports a guarantee that this concept will win.
- A technically complex game is not automatically more competitive.
- The existence of an award in a special tool / engine category does not mean every future submission should use that tool.
- A leaderboard alone is not strong social integration.
- A streak counter alone is not a meaningful retention mechanic.
- A Reddit logo / avatar alone does not make gameplay Reddit-native.
