# Rube Relay — Gameplay and content

Built-in content lives in `src/shared/levels/`:

| File | Contents |
|---|---|
| `index.ts` | Public exports: `BuiltInLevel`, `DAILY_POOL`, `SAMPLE_CHALLENGES`, `ONBOARDING_STEPS` |
| `daily.ts` | The 7-level daily rotation. `DAILY_POOL[0]` is also the offline fallback |
| `samples.ts` | The 11 sample community challenges (shown with a "Sample" badge) |
| `build.ts` | Authoring helpers (`part`, `basketAt`, `floorCrate`, `backstop`, `machine`, `solution`) |
| `types.ts` | The `BuiltInLevel` type |
| `levels.test.ts` | Verifies every level against the real engine |

The daily level for a date is `DAILY_POOL[dailyPoolIndex(dateKey, 7)]` (days since epoch mod 7, UTC), so the order of `DAILY_POOL` is part of the schedule. Append new levels at the end; reordering changes which level runs on which day.

## Level list

> **Spoilers.** The solution column is for maintainers. Coordinates are world units (board 1200 × 450, y down, floor top at y = 436). Rotation is in degrees, clockwise-positive.

### Daily pool

| # | Slug / title | Difficulty | Idea | Fixed parts | Inventory | Known solution |
|---|---|---|---|---|---|---|
| 0 | `first-relay` — "Get the ball into the basket!" | easy | The reference board. A fan pushes the ball off the left wooden deck onto a see-saw. The see-saw tips it onto a gear that flings it right, and then the ball falls to the floor short of the basket. | fan, ramps (deck and posts), lever, gear, crates, basket, backstop | ramp ×2, bumper ×1 | One flat ramp (length 320) under the gear's throw at (820, 290). The ball rolls along it and drops into the basket. |
| 1 | `bounce-house` — "Bounce House" | easy | The chute drops the ball into a pit in front of a two-crate wall. | ramps, crates, basket, backstop | bumper ×1, ramp ×1 | A bumper on the floor where the ball lands, (460, 420). It springs the ball over the wall. |
| 2 | `wrong-way` — "Wrong Way!" | easy | The slide rolls the ball left onto a shelf, away from the basket. | ramps, crate, basket, backstop | conveyor ×1, ramp ×1 | A conveyor (default direction, runs right) lying on the shelf at (250, 220). It reverses the ball onto the delivery ramp. |
| 3 | `opposites-attract` — "Opposites Attract" | medium | The ball rolls slowly off a long shelf and lands just short of the basket. | ramps, crate, basket | magnet ×1, ramp ×1 | An attract magnet hung about 220 units above the basket floor, at (770, 200). It tugs the falling ball over the rim, and it is too far away to lift the ball back out. |
| 4 | `spin-cycle` — "Spin Cycle" | medium | The slide sends the ball left; the basket is to the right. | ramp, crate, basket, backstop | gear ×1, crate ×1 | A clockwise gear (the default) under the drop at (440, 220). It flings the ball back right into the basket. |
| 5 | `stop-right-there` — "Stop Right There" | easy | A belt carries the ball onto a fixed bumper, which launches it high over the basket and off the board. | ramp, conveyor, bumper, basket | crate ×2, ramp ×1 | A floating crate in the flight path above the basket, at (1000, 130). The ball hits it and drops in. |
| 6 | `the-gauntlet` — "The Gauntlet" | hard | Two gaps. The ball falls into a pit before a wall, and then lands on an uphill shelf it cannot climb. | ramps, crates, basket, backstop | bumper ×1, conveyor ×1, ramp ×1 | A bumper in the pit at (330, 420) and a conveyor lying on the shelf at (740, 170), rotation −15°. Both parts are needed. |

Difficulty curve: 4 easy, 2 medium, 1 hard. The hard level sits at the end of the week.

### Sample challenges

| Slug / title | Difficulty | Idea | Fixed parts | Inventory | Known solution |
|---|---|---|---|---|---|
| `gravity-flip` — "Gravity Flip" | medium | The ball rolls down a low lane toward a raised basket. | ramps, crates, basket | fan ×2, ramp ×1 | Two upward fans (rotation −90°) side by side just past the lane end, at (420, 400) and (480, 400). The updraft floats the ball over the rim. Both fans are needed. |
| `chain-reaction-chaos` — "Chain Reaction Chaos" | hard | The ball drops from the top shelf into empty space. Even once it reaches the belt, the belt drops it short of the basket. | ramps, conveyor, crates, basket, backstop | lever ×1, fan ×1, bumper ×1, ramp ×1 | A flat lever at (320, 210) tips the ball onto the belt. A fan under the belt end at (680, 350), rotation −30°, blows the falling ball into the basket. Both parts are needed. |
| `the-big-drop` — "The Big Drop" | easy | A long fall from the top-left ledge onto the floor. | ramps, crate, basket, backstop | ramp ×3 | One ramp (length 320, rotation 15°) at (350, 240) catches the fall and rolls the ball into the basket. A wide range of positions works. |
| `bank-shot` — "Bank Shot" | easy | The ball falls straight down a chute. A two-crate wall stands between it and the basket. | ramps (chute), crates, basket, backstop | bumper ×1, ramp ×1 | A bumper tilted 30° under the chute at (190, 380). It launches the ball up and right over the wall. A flat bumper only bounces it straight up. Works from x 160 to 220 and y 300 to 390. |
| `seesaw-express` — "Seesaw Express" | hard | The ball rolls off a shelf to the right and falls into open space. The basket is far left, behind a two-crate wall. | ramp, crates, basket, stopper plank | lever ×1, conveyor ×1, bumper ×1, fan ×1 (spare) | A flat lever at (810, 220), with the ball landing on its left half, tips the ball left. A **reversed** conveyor (direction −1) at (600, 330) carries it left and drops it. A flat bumper on the floor at (460, 420), in the slot between the wall and the belt, bounces it back onto the belt, and the belt throws it over the wall. All three parts are needed. |
| `backspin` — "Backspin" | medium | The ball rolls right off a long shelf. The basket sits under the shelf, back on the left. | ramp, crate, basket | gear ×1, crate ×1 (spare) | A **counter-clockwise** gear (direction −1) at (560, 240) under the drop. It throws the ball back left into the basket. The default clockwise gear throws it off the board. The tray has no ramp on purpose, because a ramp alone solves this board. |
| `pinball-wizard` — "Pinball Wizard" | hard | The ball falls down a central chute. A fixed floor bumper (the kicker) is out of the ball's reach, and there is no backstop. | ramps (chute), bumper, basket | bumper ×2, crate ×1, gear ×1 (spare) | A bumper tilted −30° under the chute at (600, 380) fires the ball left. A bumper tilted 60° at the left edge, at (40, 290), returns it high to the right. The ball lands on the kicker, which launches it far past the basket. A floating crate at (1130, 140) stops it and drops it into the basket. All three parts are needed. |
| `tail-wind` — "Tail Wind" | easy | The ball sits at rest on a flat high shelf. | ramps, basket, backstop | fan ×1, ramp ×1 | A fan behind the ball, blowing right, at (170, 200). It pushes the ball off the shelf end and into the basket. Works for any x from 100 to 210 at y 170 to 200. |
| `hover-bridge` — "Hover Bridge" | hard | The far shelf is about 28 units higher than the near one, and the ball arrives too slowly to roll up any ramp. Past the far shelf, a two-crate wall guards the basket. | ramps, crates, basket, end wall | fan ×1, ramp ×1, crate ×1 (spare) | An **upward** fan (rotation −90°) under the first gap at (390, 310) lifts the ball onto the higher shelf. A flat ramp (length 320) at (870, 280) bridges the ball over the wall. The obvious move is to bridge the first gap with the ramp, but that cannot work: the tests confirm that no ramp or crate gets the ball across the first gap. |
| `personal-space` — "Personal Space" | medium | The ball rests at the bottom of a V-shaped dip at the top left. | ramps, basket, backstop | magnet ×1, ramp ×1 | A **repel** magnet at (120, 130), up and to the left of the ball. It pushes the ball over the right lip onto the slide. An attract magnet never works anywhere on the board, because it lifts the ball out and then the ball sticks to it. Works from x 100 to 170 at y 110 to 140. |
| `spin-doctor` — "Spin Doctor" | hard | The ball falls down a chute onto a low shelf and stops. The basket is far to the left. | ramps (chute, shelf), basket | conveyor ×1, gear ×1, magnet ×1, fan ×1 (spare) | A conveyor (default direction) at (880, 200) under the chute carries the ball right at belt speed. A **counter-clockwise** gear (direction −1) at (1120, 300) throws it back left onto the low shelf. The ball leaves the shelf slowly and falls short of the basket. An attract magnet at (520, 190) pulls it in. The magnet is more than 240 units from the chute, so it can't grab the ball on its own. The spare fan can replace one link in some other ways. |

Every placeable part type appears in at least one known solution, and the sample solutions alone cover all 8 types: ramp, lever, bumper, fan, gear, conveyor, magnet and crate. The tests enforce both rules.

Sample order matters. The server gives earlier samples higher featured scores (`SAMPLE_CHALLENGES.length - i`), and live records use `sample-<slug>` ids, so always append new samples. The second batch alternates easy, hard, medium and hard so that Featured shows a mix. Sample difficulty: 3 easy, 3 medium, 5 hard.

## Component cheat-sheet (player language)

| Part | What it does | Tips |
|---|---|---|
| **Ramp** | A solid wooden plank. The ball rolls down it. | Rotate it in 15° steps. A ball rolling along the floor can't climb onto a ramp lying on the floor, because the plank's edge is as tall as the ball's middle. Catch the ball from above instead. |
| **Lever** | A see-saw on a fixed pivot. It tips toward whichever side the ball lands on, up to 40° from where you placed it. | Land the ball on the side you want it to roll toward. |
| **Bumper** | A spring pad. A ball landing on the pad is launched straight out of it at a fixed speed. Sideways speed is kept. | Only the top of the pad springs; hitting the side just bounces. It always launches at the same speed, however hard the ball hits. |
| **Fan** | Blows the ball along the way it faces, in a strip 300 long and 100 wide in front of it. The push is strongest near the fan. | Point it up to make an updraft that floats a slow ball. It can't stop a ball falling fast from high up. |
| **Gear** | A spinning wheel. Its rim grips the ball and flings it. Clockwise gears throw a ball landing on top to the right. | Flip it to spin the other way. Drop the ball onto the top; a ball rolling into the side just bounces off. |
| **Conveyor** | A moving belt. A ball on top is carried at belt speed, even up moderate slopes. | Flip it to reverse. The ball must land on the belt from above. |
| **Magnet** | Pulls the ball (or pushes it, after a flip) from up to 240 away. It gets much stronger up close, and within about 75 it beats gravity. | Keep it far enough from where the ball should end up, or the ball sticks to the magnet instead. |
| **Crate** | A solid wooden block. | Use it as a wall, a stopper or a step. It can float anywhere. |
| **Basket** | The target. The ball has to settle inside for a moment. Bouncing straight through doesn't count. | |

## Onboarding copy

`ONBOARDING_STEPS` (shown in the How-to-play dialog, one icon per step, so keep exactly 4):

1. Pick a part from your tray
2. Place it on the board
3. Press Run and watch
4. Land the ball in the basket

## Difficulty guidelines

- **Easy:** one missing link and one obvious part type. A wide placement window (±20 units or more) and a forgiving finish, using a backstop or a broad target.
- **Medium:** one missing link that needs a less obvious part or setting: magnet range, gear spin direction, fan orientation, or two parts working together.
- **Hard:** two or more dependent gaps where every placed part is needed, plus at least one placement that has to match a fixed part's angle. Keep the ±10 tolerance anyway. Hard means more thinking, not pixel hunting.
- Keep inventories small (2–6 parts in total). A spare part (often a ramp) gives players room to try alternative ideas.
- Label difficulty from playtesting, not from part count alone.

## How to add a level

1. Sketch the machine in world units using the helpers in `build.ts`:
   - `part(id, type, x, y, rotation, config)` places a component by its centre.
   - `basketAt(x)` and `floorCrate(id, x)` rest a basket or crate on the floor.
   - `backstop(basketX)` adds a crate with a tall plank flush against the basket's right wall, so overshoots drop in. It needs `basketX <= 1075`.
   - `machine(components, inventory)` builds the blueprint with ball id `ball` and basket id `basket`.
2. Give it a unique slug (`[a-z0-9-]`), a title of 3–48 characters, and a description of 160 characters or fewer that hints at the idea without giving away the answer.
3. Write a `solution` that a player can actually build with the editor:
   - positions on the 10-unit grid;
   - rotation in 15° steps (gears have no rotation);
   - lengths equal to the default ± multiples of 20, or the min/max;
   - default conveyor/gear direction and magnet mode, unless flipping is part of the puzzle.
4. Append the level to `DAILY_LEVELS` (daily.ts) or `SAMPLE_LEVELS` (samples.ts).
5. Run `npm test`. `levels.test.ts` checks that:
   - the blueprint and solution are valid;
   - the solution succeeds and the empty board does not;
   - every part of a multi-part solution is needed;
   - the solution is editor-reachable;
   - every ±10-unit x-nudge still succeeds for easy and medium levels, and at least 75% do for hard levels;
   - hard levels use at least 2 solution parts from an inventory of 3–5;
   - the sample solutions together use every placeable type.
   The test prints the solve time and nudge results per level.
6. Optional visual check: start the board harness (`npx vite --config tests/harness/board/vite.config.ts --port 5181`). Then open `http://localhost:5181/?level=<slug>` (add `&sol=1` to place the solution), or run `node tests/harness/board/capture-levels.mjs` to screenshot every level into `tests/harness/board/screenshots/levels/`. Add new slugs to the list in that script.

Design notes learned from the engine:
- Only the ball moves (plus levers around their pivots). Everything else is static, so floating parts are fine.
- Fast falling balls bounce off fan and magnet housings. Put the influence zone where the ball arrives slowly or passes through, not where it slams in.
- Changes to engine tuning (`src/shared/sim/parts.ts`) can change level outcomes. Re-run `npm test` after any physics change.
