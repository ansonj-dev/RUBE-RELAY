# RUBE RELAY — Physics and Component Specification

## Simulation goals

The machine should feel physical, readable, and fun—not like a perfectly accurate engineering simulator. The player must see the chain reaction and understand why it worked or failed. The core objective is a ball reaching a basket / target zone.

## Coordinate system

- Use one fixed logical world size for saved blueprints (for example 1200 × 420 world units); choose the final values after testing on target viewport sizes.
- Store positions in normalized coordinates (`0..1`) and angles in radians or degrees consistently. Avoid storing raw CSS pixels.
- Canvas scaling must not distort object proportions.
- Keep the start point in the left zone and target in the right zone for the default challenge orientation.
- Use a fixed simulation timestep and cap catch-up steps to prevent a large frame spike after tab suspension.

## Physics engine

Preferred: Phaser 3 with Matter integration if supported by the installed Devvit Phaser starter and the target build. Verify the exact API against the installed Phaser version. If the installed template does not support the Matter plugin or the bundle becomes unstable, document the reason and use a small isolated physics layer rather than changing frameworks.

- Gravity points downward.
- Fixed / static parts must not drift.
- Dynamic objects collide with solid surfaces.
- Use restitution / friction values chosen for readable toy-like behaviour.
- Reset must rebuild the world from immutable blueprint data, not attempt to reverse a live physics simulation.
- A simulation must end on success, ball lost, or maximum run duration.
- Do not create an infinite loop if an object becomes trapped.

## MVP components

### 1. Ball

- Round red ball, clear highlight / outline.
- Dynamic body.
- Configurable radius within a safe range.
- Can be placed only at the start marker by the challenge designer; solver may not move the initial ball unless challenge rules permit.
- Collision and rolling animation must be visible.

### 2. Ramp

- Wooden plank / beam with a defined thickness and angle.
- Static body.
- User can move and rotate it.
- Collision uses a suitable rotated rectangle / polygon; visual and collider must match closely.
- The ball should roll / slide according to gravity and friction.

### 3. Lever

- Wooden bar around a metal pivot.
- Pivot is anchored; bar can rotate under impact.
- Use a Matter constraint or deterministic hinge-style implementation.
- Limit rotation and avoid unstable extreme forces.
- Lever must visibly move when struck.

### 4. Bumper

- Spring-loaded red button / pad.
- On collision, applies a brief impulse in its configured launch direction.
- Has cooldown / one-shot rules if needed to prevent runaway forces.
- Visual compress-and-rebound animation.

### 5. Fan

- Static frame with rotating blue blades.
- Applies a bounded directional force to the ball when it enters a defined range.
- Display a subtle airflow cone / particles in the range.
- Provide a power / direction setting only if it can be explained simply.

### 6. Gear

- Rotating orange gear / wheel.
- MVP behaviour can be a rotating paddle / contact surface or a controlled impulse actuator; choose one consistent behaviour and show it visually.
- Do not pretend that meshing gears are simulated if there is no actual gear constraint.

### 7. Conveyor

- Moving belt between supports.
- Applies horizontal surface velocity / force to contacting objects.
- Direction can be reversed if included in the editor.
- Belt animation should match direction and speed.

### 8. Magnet

- Attracts or repels the metal ball only if the game uses an explicit ball property / material rule; otherwise give the ball a universal magnet response and explain it.
- Force falls off with distance, has a maximum cap, and does not pull infinitely hard.
- Show a field shimmer / subtle particles so the player understands the effect.

### 9. Basket target

- Orange wire basket / target zone at the right side.
- Sensors detect successful ball entry; use a forgiving radius / capture zone.
- On success, stop the sim after a short, satisfying confirmation.
- Avoid a false success when the ball only briefly passes through a visual opening without entering the scoring area.

## Editor interactions

- Palette select → place.
- Selected item can move, rotate, duplicate if supported, delete.
- Provide grid snap toggle; default on with moderate snap size.
- Show placement preview / ghost.
- Reject impossible out-of-bounds locations with a clear cue.
- Keep a minimum gap where components must not overlap unless overlap is intended.
- The board should have a maximum placed-part count per challenge to keep physics performant.

## Data schema suggestion

Use a versioned, validated shape. Adjust names to code style, but retain these semantics:

```ts
type ComponentType =
  | 'ramp' | 'lever' | 'bumper' | 'fan'
  | 'gear' | 'conveyor' | 'magnet' | 'ball' | 'basket';

interface BlueprintComponent {
  id: string;
  type: ComponentType;
  x: number;       // normalized 0..1
  y: number;       // normalized 0..1
  rotation: number;
  config?: Record<string, number | string | boolean>;
}

interface MachineBlueprint {
  schemaVersion: 1;
  world: { width: number; height: number };
  title: string;
  description: string;
  components: BlueprintComponent[];
  inventory: Partial<Record<ComponentType, number>>;
  startComponentId: string;
  targetComponentId: string;
  createdAt?: number;
}
```

Validate all numeric values, known component IDs, array lengths, and config keys at the server boundary. Do not accept arbitrary functions or script strings.

## Run lifecycle

1. Validate blueprint client-side for quick feedback.
2. Construct the physics world from a deep copy of the saved blueprint.
3. Start fixed-step simulation.
4. Emit visual / audio feedback for collisions and component activation.
5. Detect target success / failure / timeout.
6. Freeze or dispose the simulation cleanly.
7. Record an attempt only after server validation.
8. Reset by disposing transient bodies / timers / listeners and rebuilding from the editable blueprint.

## Physics acceptance tests

- Ball rests on a horizontal ramp / surface.
- Ball rolls down a ramp in the expected direction.
- Static ramp does not move after collision.
- Lever pivots and transfers momentum.
- Bumper creates a bounded impulse.
- Fan pushes the ball only inside its influence zone.
- Gear actuator behaves consistently.
- Conveyor moves a contacting ball.
- Magnet force decreases with distance and is capped.
- Basket catches / detects ball correctly.
- Reset restores initial position, velocities, and component states.
- Resize does not alter blueprint geometry or cause collider mismatch.
- Tab inactive / browser slow frame does not create unbounded simulation catch-up.
