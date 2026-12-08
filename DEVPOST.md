# Rube Relay: Build • Share • Solve

**A Reddit-native Rube Goldberg puzzle where every machine you build becomes someone else's challenge.**

![Rube Relay gameplay: the ball rolls through a machine of ramps, a see-saw and a gear](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/banners/banner-desktop-2144x256.png)

Each puzzle is a contraption with a red ball and a basket, plus one missing link. You get a small tray of parts, place them on the board, press **Run** and watch the chain reaction. If the ball settles in the basket, you've solved it. Then you open the editor, build a machine of your own, prove it can be solved, and publish it to the subreddit for everyone else to try.

---

## 🎬 See it in action

### Play a challenge
![Playing a challenge: placing parts, pressing Run, the ball lands in the basket](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/record/1-play-a-challenge.gif)

### Build a machine
![Building a machine in the editor and test-running it](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/record/2-build-a-machine.gif)

### Community, daily event and leaderboards
![Opening a community machine, the Daily Event countdown and the leaderboards](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/record/3-game-features.gif)

Full-quality MP4 versions: [Play](https://github.com/ansonj-dev/RUBE-RELAY/blob/main/record/1-play-a-challenge.mp4) · [Build](https://github.com/ansonj-dev/RUBE-RELAY/blob/main/record/2-build-a-machine.mp4) · [Features](https://github.com/ansonj-dev/RUBE-RELAY/blob/main/record/3-game-features.mp4)

---

## Inspiration

Rube Goldberg machines are fun to watch: dominoes knock over marbles that tip buckets that ring a bell. Half the fun is watching them run. The other half is showing them off and saying "bet you can't figure out how this works."

Reddit already has that energy. Communities love puzzles, daily rituals and one-upping each other. Most web puzzle games are played alone, though, and their content runs out when the developer stops making levels. We wanted a game where **the community is the level designer**. Every player can be a creator, and every creation becomes a puzzle for someone else, right inside the subreddit feed.

## What it does

Rube Relay is a physics construction puzzle that runs inside a Reddit post.

- **Solve.** Every challenge is a machine that *almost* works. Pick parts from a limited tray, place them on the grid, press **Run**, and the ball travels through ramps, levers, gears and fans. It counts only if the ball *settles* in the basket; bouncing straight through doesn't.
- **Build.** The **Build a Machine** editor uses the same parts as the puzzles. Lay out a contraption, choose which parts the solver gets in their tray, and test it. You can't publish until **you've solved it yourself**, so every published machine is guaranteed to be solvable.
- **Share.** Published machines appear under **Community Challenges** with **Featured**, **New** and **Trending** sorts, credited to their creator. Moderators can feature or hide machines.
- **Daily Event.** A new built-in challenge every day at 00:00 UTC, with a live countdown and a fastest-time board, so the subreddit has a shared puzzle to talk about.
- **Leaderboards.** Today's fastest, Most clears, and Top creators, ranked by how many players cleared your machines.

**10 parts**, each with its own physics:

| Part | What it does |
|---|---|
| 🪵 Ramp | A solid plank the ball rolls along, rotatable in 15° steps |
| ⚖️ Lever | A see-saw that tips toward whichever side the ball lands on |
| 🔴 Bumper | A spring pad that launches the ball at a fixed speed |
| 🌀 Fan | Blows the ball along a visible air zone, weaker with distance |
| ⚙️ Gear | A spinning wheel that grabs the ball and flings it |
| ➡️ Conveyor | A moving belt that carries the ball, and can be reversed |
| 🧲 Magnet | Pulls or pushes the ball within a 240-unit radius |
| 📦 Crate | A solid block for walls, stoppers and steps |
| ⚪ Ball / 🧺 Basket | The start and the goal |

The game ships with a **7-level daily rotation** and **11 sample community machines**, running from one-part warm-ups to multi-step chains where every part matters.

## 📸 Screenshots

| | |
|---|---|
| ![Splash card in the Reddit feed](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/docs/screenshots/01-splash.png) | ![Today's challenge on the Play tab](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/docs/screenshots/02-play-today.png) |
| **The splash card** players see in their feed | **Today's challenge** with the parts tray and community feed |
| ![Placing parts on the board](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/docs/screenshots/05-placing-parts.png) | ![Machine complete result](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/docs/screenshots/06-machine-complete.png) |
| **Placing parts**, with grid snap and placement checks | **Machine complete!** The time is verified by the server |
| ![The build editor](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/docs/screenshots/08-build-editor.png) | ![Machine published](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/docs/screenshots/09-machine-published.png) |
| **The Build editor**: design the machine and pick the solver's tray | **Published** to the subreddit after you solve it yourself |
| ![Solving a community machine](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/docs/screenshots/10-community-solve.png) | ![Daily event](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/docs/screenshots/11-daily-event.png) |
| **Another player solves it**, and the creator gets the credit | **Daily Event** with a live countdown to the next puzzle |
| ![Leaderboard fastest](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/docs/screenshots/12-leaderboard-fastest.png) | ![Leaderboard top creators](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/docs/screenshots/13-leaderboard-creators.png) |
| **Today's fastest**, with server-verified times | **Top creators**, ranked by clears on their machines |
| ![All parts working together](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/docs/screenshots/14-all-parts-success.png) | ![Chain Reaction Chaos run](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/docs/screenshots/16-chain-reaction-run.png) |
| **Every part type** in one machine | **Chain Reaction Chaos**: lever → belt → fan → basket |

**On mobile**

| | | |
|---|---|---|
| ![Mobile play](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/docs/screenshots/18-mobile-play.png) | ![Mobile build](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/docs/screenshots/19-mobile-build.png) | ![Mobile tap to place](https://raw.githubusercontent.com/ansonj-dev/RUBE-RELAY/main/docs/screenshots/20-mobile-touch-place.png) |
| Play | Build | Tap to place |

## How we built it

**Stack:** Devvit Web · TypeScript · Phaser 4 · Vite · Hono · Devvit Redis

- **Started from the official `reddit/devvit-template-phaser` starter**, so the game runs as an interactive Reddit post with a lightweight splash card in the feed and the full game when expanded.
- **A custom deterministic physics engine.** We wrote a small fixed-step (120 Hz) solver in plain TypeScript instead of using Phaser's Matter plugin. Because it has no browser dependencies, the *same code* runs in the player's browser and on the Devvit server.
- **The server re-checks every result.** Each submitted solve and each published machine is re-simulated on the server, and the server's result is what goes on the leaderboard. A modified client can't post a fake time or publish an impossible machine.
- **Phaser board, DOM interface.** Phaser draws the board, parts and particles. Everything around it (tabs, tray, editor, dialogs, leaderboards) is plain DOM and CSS, which keeps it accessible, responsive and quick to load.
- **Devvit Redis for persistence:** challenge records, New / Featured / Trending feeds, per-challenge stats, personal bests and sorted-set leaderboards. Updates use watch/multi/exec transactions, and Reddit post data stores only a small pointer, checked to be under 2 KB.
- **Built with Kiro.** We split the project into owned areas (lead, physics, UI, backend, levels, QA), each with its own agent and a set of shared contracts (`blueprint.ts`, `api.ts`, `validation.ts`) that only the lead could change. That let the parallel work fit together without breaking.
- **All art and sound is original**, drawn in code with Canvas and SVG, plus our own audio pack. No third-party images or fonts.

## Challenges we ran into

- **Determinism.** Server checking only works if the browser and the server get *exactly* the same outcome. Fast mode had to run more steps per frame with the same timestep, so watching at 2× can never change the result.
- **Physics that feels fair.** Realistic springs and magnets are hard to predict. So the bumper always launches at the same capped speed, with a cooldown. The magnet's force is capped and falls off with distance, and the fan weakens toward the end of its air zone. Each part has to behave the way its tooltip says.
- **Keeping levels solvable as the physics changed.** One small change to friction could quietly break a level. Our level tests run every level's known solution through the real engine, check that the empty board *fails*, check that every part of a multi-part solution is actually needed, and nudge each placement ±10 units to make sure the puzzle doesn't depend on pixel-perfect placement.
- **Untrusted input everywhere.** Titles, descriptions and blueprints come from players. Everything is validated at the server boundary, user text is rendered with `textContent` only, and we added rate limits on publishing and attempts.
- **A tiny screen with a full editor.** The drag-and-drop editor also has to work inside a Reddit post on a 360-px-wide phone. That meant tap-to-place, touch targets of at least 44 px and a "More" pop-out for the extra tray parts, all checked at five screen sizes.

## Accomplishments that we're proud of

- **Every published machine is provably solvable,** because the creator has to solve it first and the server replays that solution before publishing.
- **Leaderboard times can't be faked** with a modified client, since they come from the server's own replay.
- **Every built-in level has a tested solution** and passes the ±10-unit nudge check, so the puzzles reward ideas rather than precise clicking.
- **Tests:** 83 unit tests (engine, levels, server, validation) and a **177-check browser suite**. The suite covers first-time play, the editor, publishing, two-user flows, moderation, logged-out play, malformed API calls, five screen sizes, accessibility and memory cleanup. All of them pass.
- **Accessible:** every control is labelled, it works from the keyboard (R to rotate, F to flip, arrow keys to nudge, Ctrl+Z to undo), dialogs trap focus correctly, reduced-motion settings are respected, and body text contrast is at least 9.1:1.
- **No fake numbers.** Every play count, clear rate and leaderboard row is real. If there's no data yet, the game says so.

## What we learned

- **Server-side checking changes the design.** Once the server could replay any solution, features like "publish only if solvable" and trustworthy leaderboards became easy to build.
- **A good puzzle is mostly about the missing link.** The best levels came from building a machine that *nearly* works and removing one piece, not from adding more parts.
- **Predictable beats realistic.** A puzzle is only fair if each part does the same thing every time, so capped, consistent forces matter more than real-world accuracy.
- **Clear contracts make parallel work possible.** Freezing the data formats and API early let several agents build the engine, interface, server and levels at the same time without stepping on each other.
- **Devvit's model** (interactive posts, a Redis store per subreddit, menu actions and triggers) suits community-made content well, because each subreddit grows its own library of machines.

## What's next for Rube Relay

- **Weekly creator themes** (for example "magnets only" or "three parts max") voted on by the subreddit.
- **Remix:** fork someone's machine, add a twist and publish it as a new challenge, with credit going to the original creator.
- **Replays:** watch the fastest solution after you clear a machine.
- **More parts:** portals, springs, trapdoors and dominoes.
- **Moderator tools:** scheduled featured machines and community-curated level packs.
- **A full Reddit playtest and launch** in a live subreddit, then tuning difficulty based on real clear rates.

## Built with

`devvit` · `devvit-web` · `reddit` · `typescript` · `phaser` · `vite` · `hono` · `redis` · `kiro`

## Try it out

- **Source code:** https://github.com/ansonj-dev/RUBE-RELAY
- **Run locally:** `npm install && npm run preview:local`, then open http://localhost:5190
