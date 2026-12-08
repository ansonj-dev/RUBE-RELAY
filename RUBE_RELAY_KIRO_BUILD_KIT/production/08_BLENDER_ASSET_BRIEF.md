# RUBE RELAY — Blender Asset Production Brief

## Purpose

Use Blender to create optional, polished machine-part art that matches the Rube Relay reference image. **The playable game remains a 2D Phaser game.** Blender is for producing individual 2D rendered sprites / thumbnails, not for implementing the Reddit app or replacing the physics engine.

## Visual target

Match the reference: friendly toy-like engineering objects, warm wooden planks, orange gear, blue fan, red ball, orange basket, clear outlines, clean front / side-facing perspective, soft contact shadows, and a consistent light direction.

Do not create realistic industrial machinery, a 3D first-person world, or a large environment. The player must recognise each part instantly at small sizes.

## Recommended Blender scene setup

1. Create one reusable asset scene and collection per component.
2. Use a consistent orthographic camera with a slight downward / side angle. Choose one view and keep it consistent across all assets.
3. Use a large area light from upper-left, a soft fill light, and a subtle rim light.
4. Use Eevee for fast iteration unless a specific render needs Cycles.
5. Use a transparent film background for sprite renders; keep contact shadows subtle and contained in the image.
6. Set each object's origin to its mechanical pivot / centre of rotation where appropriate.
7. Use simple bevels and highlights to give toy-like volume; do not add tiny geometry that disappears at game scale.
8. Apply transforms before export / rendering.
9. Render with transparent PNG RGBA.
10. Produce a contact sheet for approval before importing all sprites.

## Core sprite list

| Asset | Shape / appearance | Suggested render |
|---|---|---|
| `part_ball.png` | Glossy red rubber ball with one bright specular highlight | 256×256 transparent |
| `part_ramp_horizontal.png` | Warm wooden plank with rounded ends / visible grain | 1024×384 transparent |
| `part_lever.png` | Wooden beam and steel pivot / support | 1024×512 transparent |
| `part_bumper.png` | Red spring bumper / plunger | 512×512 transparent |
| `part_fan.png` | Blue painted fan housing and visible blades | 512×512 transparent |
| `part_gear.png` | Orange gear with dark inset hub | 512×512 transparent |
| `part_conveyor.png` | Short dark conveyor belt with rollers | 1024×384 transparent |
| `part_magnet.png` | Red / blue horseshoe magnet, soft highlight | 512×512 transparent |
| `part_basket.png` | Orange wire basket target, open top | 512×512 transparent |
| `part_domino.png` | Wooden domino / knockdown block | 256×512 transparent |
| `part_crate.png` | Wooden crate / support block | 512×512 transparent |
| `logo_gear_ball.png` | Custom gear + red ball icon; no copied Reddit character | 512×512 transparent |

These are art assets; the Phaser simulation should draw or instantiate corresponding physics bodies separately. The renderer and collider must use the same geometry / pivot rules.

## Asset consistency rules

- Shared palette: warm golden wood, orange metal, cool blue steel, vivid red rubber, deep brown outline.
- Shared light direction and softness.
- Shared outline / bevel depth.
- Shared view angle and scale so parts look like one game kit.
- Avoid baked-in text, labels, or UI panels.
- Keep sprites readable at 48–96 CSS pixels.
- Use consistent transparent padding. Do not crop shadows or tips.
- Make different orientations only where needed; Phaser can rotate a single sprite when appropriate.

## Blender modelling prompts

Use these as brief prompts for Blender AI / your own modelling workflow.

### A. Wooden ramp

“Create a stylized toy-game wooden ramp component for a polished 2D physics puzzle. One warm amber wooden plank with rounded bevelled edges, subtle natural grain, two darker support braces, tiny metallic fasteners, clean side-view silhouette, soft upper-left studio lighting, no text, no floor, transparent background, orthographic camera. Keep the plank's centre origin suitable for rotation in a 2D editor.”

### B. Lever

“Create a stylized toy-like seesaw lever for a colourful physics puzzle game. A warm wooden beam mounted on a compact steel pivot with a stable base, clear visible hinge, rounded edges, amber wood grain, soft upper-left light, front/side orthographic view, transparent background, no text. Place the origin exactly at the pivot.”

### C. Bumper

“Create a cheerful red spring bumper / plunger for a cartoon physics construction game. Red round cap, visible compressed metal spring, small dark steel base, glossy highlights, simple bold silhouette, orthographic view, transparent background, no text.”

### D. Fan

“Create a compact blue industrial toy fan for a polished puzzle game. Four broad blue blades inside a circular protective frame, visible central hub, small support stand, bright friendly highlights, orthographic side view, transparent background, no text. Make the blade assembly a separate object so it can rotate.”

### E. Gear

“Create one chunky orange mechanical gear for a playful physics game, with clear teeth and central steel hub, subtle bevels, bold simple silhouette, warm highlights, orthographic view, transparent background, no text. Keep centre origin at rotation axis.”

### F. Conveyor

“Create a short toy-game conveyor belt with two chunky end rollers, dark rubber belt, warm wooden / orange metal side supports, clean side silhouette, orthographic view, transparent background, no text. Separate belt from the support so the belt can animate.”

### G. Magnet

“Create a classic horseshoe magnet for a colourful physics puzzle game, red outer body and blue inner tip accents, clean shiny finish, thick friendly silhouette, slight bevels, orthographic view, transparent background, no text.”

### H. Basket target

“Create an orange wire-mesh basket target for a stylized physics puzzle game. Open top, sturdy rim, simple visible mesh, warm highlights, side view with a slight top opening visible, orthographic view, transparent background, no text.”

## Export and handoff

Place final approved renders in:

```text
public/assets/parts/
public/assets/branding/
```

Keep Blender source files in:

```text
assets/blender/
```

Recommended filenames are listed above. The code should have a graceful CSS / SVG / Phaser-generated fallback if a final render is not ready.

## Optional 3D files

Only export `.glb` if a specific part requires true 3D interaction. If used, keep meshes low-poly, materials simple, texture atlases compact, and file size small. Do not import an entire Blender scene into the Devvit app for ordinary play.

## Required handoff

- `.blend` source file per batch / asset set.
- Transparent PNG renders.
- Preview contact sheet.
- Export dimensions and origin / pivot notes.
- Asset manifest and credits.
- No fonts / logos from third parties unless explicitly licensed.
