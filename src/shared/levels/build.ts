/**
 * Authoring helpers for built-in levels. Levels are written in world units
 * (1200 × 450, y down) for readability and converted to the normalized
 * blueprint format here.
 */
import {
  CATALOG,
  FLOOR_Y,
  SCHEMA_VERSION,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type BlueprintComponent,
  type ComponentConfig,
  type ComponentType,
  type Inventory,
  type MachineBlueprint,
  type Solution,
} from '../blueprint.ts';

/** Normalize and round to 5 decimals, the same precision the board editor stores. */
function norm(v: number, size: number): number {
  return Math.round((v / size) * 100_000) / 100_000;
}

/** A component at world position (wx, wy), rotation in degrees clockwise. */
export function part(
  id: string,
  type: ComponentType,
  wx: number,
  wy: number,
  rotation = 0,
  config?: ComponentConfig
): BlueprintComponent {
  const c: BlueprintComponent = { id, type, x: norm(wx, WORLD_WIDTH), y: norm(wy, WORLD_HEIGHT), rotation };
  if (config) c.config = config;
  return c;
}

/** World y of the centre of a part of the given height resting on the floor. */
export function onFloor(type: ComponentType): number {
  return FLOOR_Y - CATALOG[type].height / 2;
}

/** The basket resting on the floor at world x. */
export function basketAt(wx: number, id = 'basket'): BlueprintComponent {
  return part(id, 'basket', wx, onFloor('basket'));
}

/** A crate resting on the floor at world x. */
export function floorCrate(id: string, wx: number): BlueprintComponent {
  return part(id, 'crate', wx, onFloor('crate'));
}

/**
 * A crate with a tall plank standing on it, flush against the basket's right
 * wall, so an overshooting ball drops into the basket. Needs basketX <= 1075.
 */
export function backstop(basketX: number): BlueprintComponent[] {
  const crateTop = FLOOR_Y - CATALOG.crate.height;
  const plank = 216;
  return [
    part('backstop-crate', 'crate', basketX + 90, onFloor('crate')),
    part('backstop', 'ramp', basketX + 63, crateTop - plank / 2, 90, { length: plank }),
  ];
}

export function machine(components: BlueprintComponent[], inventory: Inventory): MachineBlueprint {
  return {
    schemaVersion: SCHEMA_VERSION,
    world: { width: WORLD_WIDTH, height: WORLD_HEIGHT },
    components,
    inventory,
    startComponentId: 'ball',
    targetComponentId: 'basket',
  };
}

export function solution(parts: BlueprintComponent[]): Solution {
  return { parts };
}
