# RUBE RELAY — Game and Product Design

## Product statement

**Rube Relay** is a Reddit-native physics construction puzzle where players assemble playful chain-reaction machines, solve daily objectives, publish their creations as challenges, and attempt machines built by other community members.

**Tagline:** Build • Share • Solve

## Core fantasy

You are a playful inventor. A few simple objects, one clear objective, and a little mechanical imagination can produce a surprising chain reaction. Your creation is not trapped in your own editor: it becomes something another person can discover, solve, remix, and talk about.

## One-sentence hook

Build a tiny Rube Goldberg machine to get the red ball into the basket, then publish it so the rest of Reddit can try to solve or improve it.

## Why this direction

The supplied 55-project research report repeatedly identifies a strong combination: one clear action, meaningful community consequence, player-created content, recurring freshness, low-friction first play, and finished product quality. Rube Relay combines physics construction (BridgeDit!), challenge creation (Tower Race / Tankdit! / Golfddit!), constrained contributions (Oneline / TinTen), and community discovery. This is a design synthesis, not a claim that Reddit judges have promised a win.

## Audience

- Casual players who enjoy short physics or puzzle challenges.
- Tinkerers who like building contraptions and optimizing solutions.
- Community creators who want their machine played by others.
- Reddit communities that enjoy puzzles, engineering, playful experiments, and asynchronous competition.

## Design pillars

1. **Instant clarity:** red ball must reach the basket. The player understands the challenge before reading a tutorial.
2. **Toy-like satisfaction:** every part has a satisfying visual and audio response.
3. **Creative constraints:** a limited parts budget encourages inventive solutions rather than long, expensive machines.
4. **Creation becomes content:** a published machine is directly playable by other people.
5. **Asynchronous community:** a creator can publish now and other players can attempt it later.
6. **Visible consequences:** attempts, clears, creator credit, and community discovery change the challenge's status.
7. **Small complete product:** polish the first 60 seconds before adding dozens of features.

## Primary gameplay loops

### Loop A — Solve a challenge

1. Open Play Challenge.
2. Read the objective and parts budget.
3. Inspect a partially built or constrained machine board.
4. Place / adjust permitted parts.
5. Press Run.
6. Watch the red ball travel through the machine.
7. See success or failure and retry.
8. Submit a successful attempt if the challenge supports shared records.

### Loop B — Create a challenge

1. Open Build a Machine.
2. Choose a template: blank board, ramp test, domino chain, or daily theme.
3. Place a start point, target, and available machine parts.
4. Run the machine to test it.
5. Set the allowed part budget and difficulty.
6. Add title and short description.
7. Preview the challenge.
8. Save and publish it to the community feed / Reddit interactive post when available.

### Loop C — Community discovery

1. Browse Featured, New, or Trending challenges.
2. Open another player's machine.
3. Try it without editing the author's original blueprint.
4. Record an attempt and (where the app supports it) leave a reaction / vote.
5. Discover the creator's other machines or remix with attribution.

## MVP scope

### Required

- Play challenge board with one seeded daily level.
- Real editable Phaser board.
- Drag / tap-to-place parts; move, rotate, remove.
- At least eight working components plus target basket.
- Run, Reset, Fast playback control.
- Clear success and failure states.
- Blueprint serialization and loading.
- Create and save community challenge.
- Community challenge list backed by server data.
- Basic attempts and leaderboard.
- Devvit custom post flow if supported in the actual app setup.
- Responsive desktop / mobile layouts.
- Empty, loading, and error states.

### Nice after the MVP is stable

- Undo / redo.
- Ghost replay of best attempt.
- Remix a challenge with attribution.
- Creator profiles / badges.
- Weekly community event.
- Realtime viewer count / live status only if truly supported and useful.
- More machine pieces and challenge modifiers.

### Explicitly out of scope for MVP

- Real-time simultaneous multiplayer.
- 3D world / 3D camera gameplay.
- Complex economy, paid boosts, loot boxes, or monetization.
- User-authored scripts or programmable components.
- External hosted accounts / database.
- Massive level editor or unlimited blueprint sizes.
- Full community moderation platform beyond safe submission handling and moderator controls.

## Game board and challenge model

- Board uses normalized world coordinates mapped to a fixed logical playfield; canvas resizes without changing blueprint geometry.
- Default board is landscape with a clear left-side launch zone and right-side target zone.
- The challenge supplies fixed anchors, allowed component types, inventory counts, and optional target constraints.
- User-added parts are stored as normalized position, rotation, type, and configuration.
- The starter challenge uses a red ball start platform and orange basket target. Players can place parts to guide the ball.
- Creation mode may allow creators to define a start point, target, and inventory, but the MVP must limit the board and part count.

## Scoring

Use transparent, understandable scoring. For MVP:

- Primary result: solved / not solved.
- Secondary result: elapsed simulation time to first successful target contact.
- Optional efficiency result: number of parts used / remaining budget.
- Creator metric: attempts and clear percentage.

Do not mix speed, efficiency, and completion into one opaque score until playtesting proves it is understandable. A leaderboard must identify which metric it ranks.

## Challenge difficulty

- Easy: straightforward routes, few parts, broad target.
- Medium: more parts, moving hazards, constrained placement.
- Hard: several dependent interactions, limited inventory, tighter target timing.

Difficulty must be estimated from the actual level design and playtest feedback, not randomly generated labels.

## Retention

- One stable daily puzzle shared across the community.
- Featured player challenge rotation.
- Weekly machine theme (e.g., gravity, wind, bounce, conveyor).
- Creator recognition for challenges that attract genuine attempts and clears.
- Community milestones where participation unlocks a new component or board theme.

Do not make streaks compulsory or punish missed days. The puzzle itself is the reason to return.

## Moderation and integrity

- Length limits for titles / descriptions.
- Maximum component count and payload size.
- Reject out-of-bounds or invalid components.
- Prevent scripts, HTML, arbitrary URLs, and executable uploads.
- Rate-limit challenge submissions and attempts.
- Allow a moderator/admin pathway to hide, reset, or remove a challenge if platform permissions allow.
- Do not expose private account details.
- Respect deleted Reddit posts and user content.

## Success measures for internal playtesting

Track only the minimum data needed:

- First board load success.
- First attempt started.
- First attempt completed.
- Challenge clear rate.
- Builder completion rate.
- Number of unique creators.
- Number of distinct players attempting each creation.
- Return plays on the next daily challenge.
- Crash / failed write rate.

Use data to improve onboarding, fairness, and fun—not as unsupported claims in the submission.
