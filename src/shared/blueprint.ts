/**
 * RUBE RELAY — blueprint schema (FROZEN CONTRACT, owned by lead).
 *
 * World units: the logical board is WORLD_WIDTH × WORLD_HEIGHT. Blueprints
 * store positions normalized to 0..1 (x / WORLD_WIDTH, y / WORLD_HEIGHT) with
 * y pointing DOWN (screen convention). Rotation is stored in degrees,
 * clockwise-positive (screen convention), and editors use ROTATION_STEP_DEG.
 */

export const SCHEMA_VERSION = 1 as const;

export const WORLD_WIDTH = 1200;
export const WORLD_HEIGHT = 450;
/** Top surface of the static floor beam, in world units. */
export const FLOOR_Y = 436;

export const ROTATION_STEP_DEG = 15;
export const GRID_SNAP = 10;

export const COMPONENT_TYPES = [
  'ball',
  'ramp',
  'lever',
  'bumper',
  'fan',
  'gear',
  'conveyor',
  'magnet',
  'basket',
  'crate',
] as const;
export type ComponentType = (typeof COMPONENT_TYPES)[number];

/** Types that a player may place from an inventory (excludes ball / basket). */
export const PLACEABLE_TYPES = [
  'ramp',
  'lever',
  'bumper',
  'fan',
  'gear',
  'conveyor',
  'magnet',
  'crate',
] as const;
export type PlaceableType = (typeof PLACEABLE_TYPES)[number];

export type ComponentConfig = {
  /** Ramp / conveyor / lever length in world units. */
  length?: number;
  /** Conveyor belt or gear spin direction: 1 = clockwise / rightward along local +x, -1 reversed. */
  direction?: 1 | -1;
  /** Magnet behaviour. */
  mode?: 'attract' | 'repel';
};

export type BlueprintComponent = {
  id: string;
  type: ComponentType;
  /** Normalized centre x (0..1). */
  x: number;
  /** Normalized centre y (0..1), y down. */
  y: number;
  /** Degrees, clockwise-positive. */
  rotation: number;
  config?: ComponentConfig;
};

export type Inventory = Partial<Record<PlaceableType, number>>;

export type MachineBlueprint = {
  schemaVersion: typeof SCHEMA_VERSION;
  world: { width: number; height: number };
  /** Fixed machine parts, including exactly one ball and one basket. */
  components: BlueprintComponent[];
  /** Parts a solver may add. */
  inventory: Inventory;
  startComponentId: string;
  targetComponentId: string;
};

/** Parts added by a solver on top of a blueprint. */
export type Solution = {
  parts: BlueprintComponent[];
};

export type Difficulty = 'easy' | 'medium' | 'hard';
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

// ---------------------------------------------------------------------------
// Limits
// ---------------------------------------------------------------------------
export const LIMITS = {
  /** Fixed components in a blueprint, including ball and basket. */
  maxComponents: 40,
  /** Total solver parts across all inventory types. */
  maxSolutionParts: 12,
  maxInventoryPerType: 6,
  maxBlueprintBytes: 16_000,
  titleMin: 3,
  titleMax: 48,
  descriptionMax: 160,
  maxDrafts: 10,
} as const;

// ---------------------------------------------------------------------------
// Component catalogue (world-unit dimensions). Renderer and collider must
// both derive geometry from these numbers.
// ---------------------------------------------------------------------------
export type ShapeKind = 'circle' | 'box';

export type CatalogEntry = {
  type: ComponentType;
  label: string;
  shape: ShapeKind;
  /** Box width (along local x) or circle diameter. */
  width: number;
  /** Box height (along local y) or circle diameter. */
  height: number;
  /** Optional configurable length range (replaces width). */
  length?: { min: number; max: number; default: number };
  material: 'wood' | 'metal' | 'rubber';
  description: string;
};

export const BALL_RADIUS = 16;
export const GEAR_RADIUS = 40;

export const CATALOG: Record<ComponentType, CatalogEntry> = {
  ball: {
    type: 'ball',
    label: 'Ball',
    shape: 'circle',
    width: BALL_RADIUS * 2,
    height: BALL_RADIUS * 2,
    material: 'rubber',
    description: 'The red ball. Get it into the basket.',
  },
  ramp: {
    type: 'ramp',
    label: 'Ramp',
    shape: 'box',
    width: 200,
    height: 16,
    length: { min: 80, max: 360, default: 200 },
    material: 'wood',
    description: 'A fixed wooden plank. Rotate it to make slopes.',
  },
  lever: {
    type: 'lever',
    label: 'Lever',
    shape: 'box',
    width: 220,
    height: 14,
    length: { min: 140, max: 300, default: 220 },
    material: 'wood',
    description: 'A plank on a pivot. Tips when the ball lands on it.',
  },
  bumper: {
    type: 'bumper',
    label: 'Bumper',
    shape: 'box',
    width: 64,
    height: 26,
    material: 'rubber',
    description: 'Springs the ball away from its pad.',
  },
  fan: {
    type: 'fan',
    label: 'Fan',
    shape: 'box',
    width: 56,
    height: 56,
    material: 'metal',
    description: 'Blows the ball along its facing direction.',
  },
  gear: {
    type: 'gear',
    label: 'Gear',
    shape: 'circle',
    width: GEAR_RADIUS * 2,
    height: GEAR_RADIUS * 2,
    material: 'metal',
    description: 'A spinning wheel that flings the ball along its rim.',
  },
  conveyor: {
    type: 'conveyor',
    label: 'Conveyor',
    shape: 'box',
    width: 220,
    height: 20,
    length: { min: 120, max: 320, default: 220 },
    material: 'rubber',
    description: 'A moving belt that carries the ball.',
  },
  magnet: {
    type: 'magnet',
    label: 'Magnet',
    shape: 'box',
    width: 52,
    height: 44,
    material: 'metal',
    description: 'Pulls (or pushes) the steel-core ball. Weaker with distance.',
  },
  basket: {
    type: 'basket',
    label: 'Basket',
    shape: 'box',
    width: 110,
    height: 80,
    material: 'metal',
    description: 'The target. The ball must settle inside.',
  },
  crate: {
    type: 'crate',
    label: 'Crate',
    shape: 'box',
    width: 70,
    height: 70,
    material: 'wood',
    description: 'A solid wooden block.',
  },
};

/** Physics tuning shared by engine, renderer and docs. */
export const PHYSICS = {
  gravity: 980,
  fanZoneLength: 300,
  fanZoneWidth: 100,
  fanAccel: 1500,
  magnetRadius: 240,
  magnetStrength: 9_000_000,
  magnetMaxAccel: 1600,
  conveyorSpeed: 260,
  gearSurfaceSpeed: 320,
  bumperLaunchSpeed: 760,
  bumperCooldownMs: 250,
  leverMaxAngleDeg: 40,
} as const;

export function isPlaceableType(t: string): t is PlaceableType {
  return (PLACEABLE_TYPES as readonly string[]).includes(t);
}

export function isComponentType(t: string): t is ComponentType {
  return (COMPONENT_TYPES as readonly string[]).includes(t);
}

/** Effective along-axis length of a component (width for boxes). */
export function componentLength(c: BlueprintComponent): number {
  const entry = CATALOG[c.type];
  if (entry.length && typeof c.config?.length === 'number') return c.config.length;
  return entry.length ? entry.length.default : entry.width;
}

/** Merge fixed blueprint parts and solver parts into one simulation list. */
export function combineComponents(
  blueprint: MachineBlueprint,
  solution?: Solution | null
): BlueprintComponent[] {
  return [...blueprint.components, ...(solution?.parts ?? [])];
}

export function inventoryTotal(inv: Inventory): number {
  let total = 0;
  for (const t of PLACEABLE_TYPES) total += inv[t] ?? 0;
  return total;
}

export function countByType(parts: readonly BlueprintComponent[]): Partial<Record<ComponentType, number>> {
  const out: Partial<Record<ComponentType, number>> = {};
  for (const p of parts) out[p.type] = (out[p.type] ?? 0) + 1;
  return out;
}

export function deepCloneBlueprint(b: MachineBlueprint): MachineBlueprint {
  return {
    schemaVersion: b.schemaVersion,
    world: { width: b.world.width, height: b.world.height },
    components: b.components.map(cloneComponent),
    inventory: { ...b.inventory },
    startComponentId: b.startComponentId,
    targetComponentId: b.targetComponentId,
  };
}

export function cloneComponent(c: BlueprintComponent): BlueprintComponent {
  const out: BlueprintComponent = { id: c.id, type: c.type, x: c.x, y: c.y, rotation: c.rotation };
  if (c.config) out.config = { ...c.config };
  return out;
}

/** Blank builder board: ball top-left, basket bottom-right. */
export function blankBlueprint(): MachineBlueprint {
  return {
    schemaVersion: SCHEMA_VERSION,
    world: { width: WORLD_WIDTH, height: WORLD_HEIGHT },
    components: [
      { id: 'ball', type: 'ball', x: 0.08, y: 0.15, rotation: 0 },
      { id: 'start-ramp', type: 'ramp', x: 0.1, y: 0.24, rotation: 0, config: { length: 160 } },
      { id: 'basket', type: 'basket', x: 0.9, y: (FLOOR_Y - 40) / WORLD_HEIGHT, rotation: 0 },
    ],
    inventory: { ramp: 3, bumper: 1, fan: 1 },
    startComponentId: 'ball',
    targetComponentId: 'basket',
  };
}
