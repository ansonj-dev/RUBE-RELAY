# RUBE RELAY — Screens and Interaction Specification

## 1. App shell

- Load a stable app shell with a visible brand mark and selected primary tab.
- Retrieve subreddit/community context from Devvit. Do not assume the app is installed in `r/RubeRelay` until that subreddit exists and is configured.
- Retrieve player state and community summary from server endpoints.
- If the backend is still loading, show skeleton cards and keep the local seeded challenge playable.

## 2. Play Challenge screen

### Layout

- Header: today's challenge, objective, challenge author, attempts.
- Main: Phaser canvas / machine board.
- Right rail: community challenges.
- Under canvas: Run, Reset, Fast; solve rate or empty state.
- Bottom: component palette.

### Interaction

- Click / tap a component tile to select it.
- Drag to place on desktop; on touch, tap a board location to place selected part.
- Drag a placed component to move it.
- A rotate button / keyboard shortcut rotates selected item by a fixed increment (default 15° or 45°, choose one and keep consistent).
- Delete button / Delete key removes selected component.
- Escape clears selection.
- Run disables edit interactions until the simulation ends or is reset.
- Reset stops simulation, clears transient forces, restores original saved edit state, and resets animation state.
- Fast toggles accelerated visual playback; preserve consistent physics outcome or explicitly label if this is visual-only speed mode.
- On target success, show success modal / panel and a submit result action.
- On run timeout or ball lost, show failure reason and retry.

## 3. Build a Machine screen

### Required editor tools

- New / blank machine.
- Start marker and target marker.
- Part palette with quantities / costs.
- Select, move, rotate, delete.
- Undo / redo if implemented.
- Test Run and Reset.
- Machine title and description fields.
- Difficulty / parts budget selector.
- Save Draft.
- Publish Challenge.

### Validation before save / publish

- Board has exactly one valid start and one target.
- All parts are within allowed bounds.
- Component count does not exceed the challenge limit.
- Component types exist in the schema.
- Position / rotation / numeric settings are within valid ranges.
- Text fields have length limits and are sanitized.
- Blueprint JSON is below the app's configured size budget.
- The machine can at least start a simulation. Whether it must be solvable is a product decision; if required, test with a verified solution.

### User feedback

Every editor action must have visible feedback: selected part, remaining budget, saved status, unsaved changes, validation errors, publish success or failure.

## 4. Daily Event

- One challenge shared by all players within the same intended community / installation.
- Stable daily challenge ID from a server-selected date and seed; refreshing does not roll a new challenge.
- Show countdown only if based on the actual server reset policy.
- After daily reset, archive yesterday's result and display a new puzzle.
- Allow practice attempts separately from the official record if fairness requires it.

## 5. Community Challenge feed

### Tabs

- Featured: editor / moderator picks or curated list, backed by explicit stored status.
- New: newest valid published challenges.
- Trending: attempts / clears / saves over an appropriate rolling window; define formula in code and docs.

### Challenge card

- Preview thumbnail (rendered from a local board snapshot or deterministic card art).
- Title.
- Creator handle (only from approved Reddit context / public attribution field).
- Attempt count (actual value).
- Difficulty (defined enum).
- Optional clear rate (attempts with success / attempts; handle zero attempts).

### Feed actions

- Open / Play.
- Save / favourite only if implemented and persisted.
- Report or hide path if supported by current platform permission; otherwise provide a documented fallback for moderators.
- Remix must create a new blueprint owned by the remixer and preserve `remixedFrom` attribution; never overwrite the creator's source.

## 6. Leaderboard

- Tabs or filter for daily / weekly / all-time within one subreddit installation.
- Display the exact metric: fastest clear, most successful clears, or top creators.
- Resolve ties consistently (e.g., earlier submission timestamp).
- Do not show fake player names or simulated online counts.
- Use a friendly empty state for fresh installations.

## 7. Dialogs / overlays

- First-run mini tutorial: “Choose a part → place it → Run → get the ball into the basket.”
- Challenge details.
- Save / publish confirmation.
- Validation error summary.
- Success result.
- Failure result.
- Leave editor with unsaved changes warning.
- Sound / motion preferences.

## 8. Accessibility

- All buttons keyboard reachable and have accessible names.
- Avoid relying only on colour to communicate selected / success / failure states.
- Provide text feedback for important simulation events.
- Use visible focus ring.
- Provide keyboard equivalents for key pointer interactions.
- Touch targets should be large enough for thumb use (target 44px minimum wherever practical).
- Do not depend on hover to expose a core action.

## 9. Analytics events (minimal)

Record only useful aggregate gameplay events: challenge_opened, run_started, run_completed, run_succeeded, blueprint_saved, challenge_published, community_challenge_opened. Avoid collecting sensitive data. Document retention and deletion.
