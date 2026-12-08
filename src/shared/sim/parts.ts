/**
 * Part geometry and tuning shared by the engine and the Phaser board, so the
 * rendered zones (fan airflow, magnet field, basket capture) are exactly the
 * zones the engine uses.
 */
import { CATALOG, PHYSICS, type BlueprintComponent } from '../blueprint.ts';
import { footprintOf, type Footprint, type Vec } from '../geometry.ts';

export type Material = 'wood' | 'metal' | 'rubber';

/** Surface response against the (rubber) ball. */
export const MATERIALS: Record<Material, { restitution: number; friction: number }> = {
  wood: { restitution: 0.22, friction: 0.6 },
  metal: { restitution: 0.38, friction: 0.4 },
  rubber: { restitution: 0.58, friction: 0.9 },
};

/** Engine tuning. Changing any value changes outcomes (bump SIM_VERSION via lead). */
export const TUNING = {
  /** Internal sub-steps per SIM_DT step (anti-tunnelling: <= 3.2 units of travel per sub-step at max speed). */
  substeps: 4,
  solverIterations: 6,
  maxBallSpeed: 1500,
  /** Rolling resistance deceleration while touching a passive surface (units/s²). */
  rollingDecel: 30,
  /** Normal approach speed below which contacts do not bounce. */
  bounceThreshold: 50,
  /** Penetration allowed before positional correction. */
  slop: 0.3,
  correction: 0.85,
  ballMass: 1,
  leverMass: 1.5,
  leverThickness: 14,
  leverAngularDamping: 0.8,
  /** Restitution of the lever hitting its rotation stop (soft stop). */
  leverStopRestitution: 0.3,
  leverMaxAngularSpeed: 12,
  /** Friction coefficient of driven surfaces (conveyor belt, gear rim). */
  driveFriction: 1.1,
  impactMinSpeed: 45,
  impactThrottleSteps: 8,
  bumperCompressDecayPerStep: 1 / 24,
  fanSpinRate: 18,
  idleFanSpinRate: 4,
  magnetPulseRate: 6,
  floorThickness: 60,
  lostMinX: -60,
  lostMaxX: 1260,
  lostMaxY: 500,
} as const;

export const BASKET_WALL = 8;

/** Rotate a local vector into world space. */
export function rotate(lx: number, ly: number, cos: number, sin: number): Vec {
  return { x: lx * cos - ly * sin, y: lx * sin + ly * cos };
}

/** World point to a footprint's local frame. */
export function toLocal(f: Pick<Footprint, 'cx' | 'cy' | 'angle'>, x: number, y: number): Vec {
  const cos = Math.cos(f.angle);
  const sin = Math.sin(f.angle);
  const dx = x - f.cx;
  const dy = y - f.cy;
  return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
}

/** Basket U-shape as three oriented boxes (left wall, right wall, floor). */
export function basketBoxes(c: BlueprintComponent): Footprint[] {
  const f = footprintOf(c);
  const cos = Math.cos(f.angle);
  const sin = Math.sin(f.angle);
  const half = BASKET_WALL / 2;
  const local: { x: number; y: number; hw: number; hh: number }[] = [
    { x: -f.hw + half, y: 0, hw: half, hh: f.hh },
    { x: f.hw - half, y: 0, hw: half, hh: f.hh },
    { x: 0, y: f.hh - half, hw: f.hw - BASKET_WALL, hh: half },
  ];
  return local.map((l) => {
    const o = rotate(l.x, l.y, cos, sin);
    return { kind: 'box', cx: f.cx + o.x, cy: f.cy + o.y, hw: l.hw, hh: l.hh, angle: f.angle };
  });
}

/** Capture rectangle in basket-local coordinates (between the walls, below the rim). */
export function basketCaptureLocal(): { minX: number; maxX: number; minY: number; maxY: number } {
  const hw = CATALOG.basket.width / 2;
  const hh = CATALOG.basket.height / 2;
  return { minX: -hw + BASKET_WALL, maxX: hw - BASKET_WALL, minY: -hh + 12, maxY: hh - BASKET_WALL };
}

/** Fan influence zone in fan-local coordinates (in front of the housing along +x). */
export function fanZoneLocal(c: BlueprintComponent): { x0: number; x1: number; halfWidth: number } {
  const hw = CATALOG[c.type].width / 2;
  return { x0: hw, x1: hw + PHYSICS.fanZoneLength, halfWidth: PHYSICS.fanZoneWidth / 2 };
}

/** Fan acceleration magnitude at a fan-local point (0 outside the zone). */
export function fanAccelAt(c: BlueprintComponent, local: Vec): number {
  const z = fanZoneLocal(c);
  if (local.x < z.x0 || local.x > z.x1 || Math.abs(local.y) > z.halfWidth) return 0;
  return PHYSICS.fanAccel * (1 - (local.x - z.x0) / PHYSICS.fanZoneLength);
}

/** Magnet acceleration magnitude at distance d from the magnet centre (0 beyond radius). */
export function magnetAccelAt(d: number): number {
  if (d > PHYSICS.magnetRadius || d <= 1e-6) return 0;
  return Math.min(PHYSICS.magnetMaxAccel, PHYSICS.magnetStrength / (d * d));
}

export function materialOf(c: BlueprintComponent): Material {
  return CATALOG[c.type].material;
}
