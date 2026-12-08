/** Demo machine with every part type (dev harness only). */
import {
  FLOOR_Y,
  SCHEMA_VERSION,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type BlueprintComponent,
  type ComponentConfig,
  type ComponentType,
  type MachineBlueprint,
  type Solution,
} from '../../../src/shared/blueprint.ts';

function part(id: string, type: ComponentType, wx: number, wy: number, rotation = 0, config?: ComponentConfig) {
  const c: BlueprintComponent = { id, type, x: wx / WORLD_WIDTH, y: wy / WORLD_HEIGHT, rotation };
  if (config) c.config = config;
  return c;
}

export function demoBlueprint(): MachineBlueprint {
  return {
    schemaVersion: SCHEMA_VERSION,
    world: { width: WORLD_WIDTH, height: WORLD_HEIGHT },
    components: [
      part('ball', 'ball', 70, 70),
      part('start', 'ramp', 130, 120, 15, { length: 200 }),
      part('crate1', 'crate', 60, FLOOR_Y - 35),
      part('lever1', 'lever', 320, 235, 10, { length: 220 }),
      part('gear1', 'gear', 470, 320),
      part('fan1', 'fan', 520, 160, 0),
      part('magnet1', 'magnet', 1000, 120, 0),
      part('crate2', 'crate', 300, FLOOR_Y - 35),
      part('basket', 'basket', 1060, FLOOR_Y - 40),
    ],
    inventory: { ramp: 2, conveyor: 1, bumper: 1, crate: 1 },
    startComponentId: 'ball',
    targetComponentId: 'basket',
  };
}

export function demoSolution(): Solution {
  return {
    parts: [
      part('p1', 'conveyor', 640, 300, 0, { length: 220, direction: 1 }),
      part('p2', 'ramp', 890, 330, 12, { length: 200 }),
      part('p3', 'bumper', 560, FLOOR_Y - 13),
    ],
  };
}
