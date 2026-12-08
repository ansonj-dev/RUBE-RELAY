# RUBE RELAY — Visual Design System

## Reference image

Primary target: `reference/RUBE_RELAY_UI_REFERENCE.png` (1672 × 941 px). The intended visual experience is a polished, colourful, slightly toy-like physics puzzle inside a dark navy Reddit-community game shell.

**The screenshot is a visual reference only.** Build the UI from real responsive components and draw/render the board with Phaser. Never use the screenshot as a flattened app background.

## Art direction

- Personality: ingenious, friendly, energetic, tactile, playful engineering.
- Contrast: dark navy application framing around a bright blue blueprint board.
- Main materials: warm varnished wood, painted metal, red rubber ball, teal / cyan UI highlights.
- Motion: springy and expressive but never distracting.
- Texture: subtle blueprint grid, soft panel gradients, restrained shadows, tiny highlights on toy-like parts.
- Avoid: sterile enterprise dashboard, photorealistic machinery, muddy low-contrast colours, excessive neon, tiny unreadable labels, generic flat admin UI.

## Main palette

Use CSS variables and keep contrast accessible. Suggested values; refine visually while preserving the reference's mood.

| Token | Suggested value | Use |
|---|---|---|
| `--rr-bg` | `#0B1428` | Page background |
| `--rr-panel` | `#172744` | Main panels |
| `--rr-panel-raised` | `#21385E` | Raised cards / tabs |
| `--rr-border` | `#35527D` | Panel outlines |
| `--rr-blue` | `#1769B4` | Board / action areas |
| `--rr-board` | `#1675C5` | Physics canvas base |
| `--rr-cyan` | `#48E4D2` | Active focus / selected controls |
| `--rr-orange` | `#FFA928` | Logo / primary construction accents |
| `--rr-wood` | `#C98232` | Wood components |
| `--rr-wood-light` | `#F0B65E` | Wood highlight |
| `--rr-red` | `#F0444D` | Ball / reset warning / fail feedback |
| `--rr-green` | `#44D878` | Run / success |
| `--rr-text` | `#F4F7FF` | Primary text |
| `--rr-muted` | `#B8C7DD` | Secondary text |

## Typography

- Brand wordmark: bold rounded display face, slightly condensed if available; orange-to-yellow fill with dark outline and restrained depth.
- Navigation / panel headings: bold sans-serif with high legibility.
- Instructions and labels: clean sans-serif; do not go below 12–13 CSS px for essential labels on desktop.
- Numeric stats: tabular numbers where available.
- Keep all essential text legible on 360px mobile width.
- Use installed/system fonts or a properly licensed web font. Do not copy fonts from the reference image.

## Shape language

- Panels: 14–18px radius, 1px cool-blue outline, soft shadow.
- Active tabs: turquoise outline / subtle inner glow.
- Buttons: rounded rectangles with clear pressed / hover / focus states.
- Component art: rounded wooden beam ends, visibly metallic pivot joints, a bright red ball, high-contrast silhouettes.
- Icons: consistent illustrated / SVG icon family; never mix emoji icons with detailed 3D-rendered parts in the same toolbar.

## Desktop layout proportions

Reference canvas is 1672 × 941. Approximate layout:

1. Top app bar: about 56–64px tall.
2. Hero / brand banner: about 145–160px tall.
3. Primary tab row: about 60–70px tall.
4. Main workspace: about 500px tall, with central board occupying roughly 74–78% of width and right challenge rail 22–26%.
5. Bottom component palette / build dock: about 105–120px tall.

Use responsive CSS Grid rather than hard-coded pixel positions. A suitable desktop structure:

```css
grid-template-columns: minmax(0, 1fr) minmax(280px, 350px);
```

Use `min-width: 0` on grid children; prevent horizontal page overflow.

## Header and brand banner

- App identity at left: a custom gear + red-ball symbol and **RUBE RELAY** wordmark.
- Tagline: **Build • Share • Solve**.
- Supporting copy: “A community Rube Goldberg game where your creations become other people’s challenges!”
- Use a blueprint/engineering sketch treatment behind the wordmark.
- The in-app header can show the subreddit label when available from Devvit context, but do not draw an imitation Reddit Snoo or pretend to be Reddit's native navigation.
- On mobile, collapse secondary community stats into a compact menu / status strip.

## Main navigation

Primary tabs:

- Play Challenge (default / selected)
- Build a Machine
- Daily Event
- Leaderboard

Also expose Posts / Community context where appropriate without pretending app-local tabs are native Reddit chrome.

## Challenge stage

- Dominant rectangular board with blue grid background.
- Header strip inside stage: small date/challenge badge; objective text; author / attempt metadata.
- Board displays a side-view machine: ball at left, wooden ramps / supports, lever, domino-like elements, gear, fan, conveyor, magnet, basket at right.
- A soft glow on selected / interactive parts; clear placement handles in build mode.
- Board baseline / floor must be visible so physics reads clearly.
- Use a camera / scale strategy so the whole board and start-to-target direction remain visible.

## Controls and result strip

- Run: bright green primary action, left-aligned.
- Reset: cool slate secondary action.
- Fast: secondary playback-speed toggle with clear active state.
- Right side: “Solved by X%” only when backed by real attempt data; otherwise show “No attempts yet”.
- Success overlay: celebratory green / cyan, concise, includes next action.
- Failure overlay: gentle orange / red, gives a retry action; do not shame the player.

## Right-hand community rail

Panel title: **Community Challenges**.

- Filters: Featured / New / Trending.
- Each card: thumbnail, short title, creator attribution, real play count if available, small indicator of difficulty / clear rate.
- Use actual challenge records; sample fixtures only in development / demo mode.
- Empty state: “No community machines yet — build the first one.”

## Bottom build palette

Label: **Build Your Machine** and short helper: “Drag parts onto the grid to create your contraption!”

Parts shown in the reference:

- Ramp
- Lever
- Bumper
- Fan
- Gear
- Conveyor
- Magnet
- Ball
- More

Each part tile has: illustrated icon, clear name, inventory count or cost, selected state, disabled state.

Mobile: horizontally scrollable part tray with large touch targets; retain a clear selected part label.

## Responsive behaviour

- Desktop wide: board + right rail + bottom palette.
- Tablet: board stays first; community list moves below or becomes a collapsible drawer.
- Mobile portrait: compact header, tabs as scrollable row, board at top, controls under board, challenge feed below, part palette as scrollable tray. Provide a landscape hint only when it improves gameplay; do not lock rotation.
- Canvas should resize with `ResizeObserver` or the established Phaser scaling approach; always clean up listeners.
- Drag-and-drop must have a tap-to-select / tap-to-place alternative on touch devices.

## Asset style

- Parts should feel like polished illustrated toys, not realistic construction equipment.
- Use 2D sprite renders or SVGs for consistent front/side view.
- All assets share one light direction, shadow softness, camera angle, and stroke / outline treatment.
- Ensure every component has a high-contrast silhouette on the blueprint background.
- Avoid external image hotlinks. Bundle final files locally.

## Motion and micro-interactions

- Hover / focus: gentle lift / bright outline.
- Part placement: short scale-pop and soft placement tick.
- Ball run: visible rolling / bouncing and short impact squash.
- Lever: pivots around its anchor.
- Bumper: compresses and rebounds.
- Fan: rotating blades and subtle airflow cues.
- Gear: rotates while engaged.
- Conveyor: animated belt travel.
- Magnet: subtle field shimmer / particles near the ball.
- Success: brief burst / sparkle, no long blocking animation.
- Respect `prefers-reduced-motion` and provide sound mute control.

## Critical visual rule

Recreate the same **composition, style, hierarchy, colour, and personality** as the reference image. Do not copy its pixel positions rigidly or sacrifice usability on narrow viewports. The final interface should be recognisable as Rube Relay even when the board has a different machine blueprint.
