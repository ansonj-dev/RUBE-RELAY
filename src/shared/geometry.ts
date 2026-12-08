/**
 * Footprints and overlap tests shared by editor, validator and engine.
 * All values are world units; angles in radians, clockwise-positive (y down).
 */
import {
  CATALOG,
  FLOOR_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  componentLength,
  type BlueprintComponent,
} from './blueprint.ts';

export type Vec = { x: number; y: number };

/** Oriented box. Circles are represented with kind 'circle' and r = hw = hh. */
export type Footprint = {
  kind: 'box' | 'circle';
  cx: number;
  cy: number;
  hw: number;
  hh: number;
  angle: number;
};

export const DEG = Math.PI / 180;

export function toWorld(c: Pick<BlueprintComponent, 'x' | 'y'>): Vec {
  return { x: c.x * WORLD_WIDTH, y: c.y * WORLD_HEIGHT };
}

export function toNormalized(p: Vec): { x: number; y: number } {
  return { x: p.x / WORLD_WIDTH, y: p.y / WORLD_HEIGHT };
}

export function footprintOf(c: BlueprintComponent): Footprint {
  const entry = CATALOG[c.type];
  const { x, y } = toWorld(c);
  if (entry.shape === 'circle') {
    const r = entry.width / 2;
    return { kind: 'circle', cx: x, cy: y, hw: r, hh: r, angle: 0 };
  }
  return {
    kind: 'box',
    cx: x,
    cy: y,
    hw: componentLength(c) / 2,
    hh: entry.height / 2,
    angle: c.rotation * DEG,
  };
}

/** The four corners of a box footprint (or the bounding square of a circle). */
export function corners(f: Footprint): Vec[] {
  const cos = Math.cos(f.angle);
  const sin = Math.sin(f.angle);
  const pts: Vec[] = [];
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    const lx = sx * f.hw;
    const ly = sy * f.hh;
    pts.push({ x: f.cx + lx * cos - ly * sin, y: f.cy + lx * sin + ly * cos });
  }
  return pts;
}

export function aabb(f: Footprint): { minX: number; minY: number; maxX: number; maxY: number } {
  if (f.kind === 'circle') {
    return { minX: f.cx - f.hw, minY: f.cy - f.hw, maxX: f.cx + f.hw, maxY: f.cy + f.hw };
  }
  const pts = corners(f);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
}

/** True if the footprint lies within the board above the floor (with tolerance). */
export function insideBoard(f: Footprint, tolerance = 1): boolean {
  const b = aabb(f);
  return (
    b.minX >= -tolerance &&
    b.minY >= -tolerance &&
    b.maxX <= WORLD_WIDTH + tolerance &&
    b.maxY <= FLOOR_Y + tolerance
  );
}

function closestPointOnBox(f: Footprint, p: Vec): Vec {
  const cos = Math.cos(f.angle);
  const sin = Math.sin(f.angle);
  const dx = p.x - f.cx;
  const dy = p.y - f.cy;
  const lx = Math.max(-f.hw, Math.min(f.hw, dx * cos + dy * sin));
  const ly = Math.max(-f.hh, Math.min(f.hh, -dx * sin + dy * cos));
  return { x: f.cx + lx * cos - ly * sin, y: f.cy + lx * sin + ly * cos };
}

function projectBox(f: Footprint, ax: Vec): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners(f)) {
    const d = p.x * ax.x + p.y * ax.y;
    min = Math.min(min, d);
    max = Math.max(max, d);
  }
  return [min, max];
}

/**
 * Overlap test. `shrink` reduces both shapes so touching / resting contact
 * (e.g. a ramp laid on a crate) is allowed.
 */
export function overlaps(a: Footprint, b: Footprint, shrink = 3): boolean {
  const A = shrinkFootprint(a, shrink);
  const B = shrinkFootprint(b, shrink);
  if (A.kind === 'circle' && B.kind === 'circle') {
    const r = A.hw + B.hw;
    return (A.cx - B.cx) ** 2 + (A.cy - B.cy) ** 2 < r * r;
  }
  if (A.kind === 'circle' || B.kind === 'circle') {
    const circle = A.kind === 'circle' ? A : B;
    const box = A.kind === 'circle' ? B : A;
    const p = closestPointOnBox(box, { x: circle.cx, y: circle.cy });
    return (p.x - circle.cx) ** 2 + (p.y - circle.cy) ** 2 < circle.hw * circle.hw;
  }
  const axes: Vec[] = [];
  for (const f of [A, B]) {
    axes.push({ x: Math.cos(f.angle), y: Math.sin(f.angle) });
    axes.push({ x: -Math.sin(f.angle), y: Math.cos(f.angle) });
  }
  for (const ax of axes) {
    const [aMin, aMax] = projectBox(A, ax);
    const [bMin, bMax] = projectBox(B, ax);
    if (aMax <= bMin || bMax <= aMin) return false;
  }
  return true;
}

function shrinkFootprint(f: Footprint, s: number): Footprint {
  return { ...f, hw: Math.max(1, f.hw - s), hh: Math.max(1, f.hh - s) };
}

/** Returns ids of components that `candidate` overlaps. */
export function findOverlaps(
  candidate: BlueprintComponent,
  others: readonly BlueprintComponent[]
): string[] {
  const fc = footprintOf(candidate);
  const hits: string[] = [];
  for (const o of others) {
    if (o.id === candidate.id) continue;
    if (overlaps(fc, footprintOf(o))) hits.push(o.id);
  }
  return hits;
}

export function snap(value: number, step: number): number {
  return Math.round(value / step) * step;
}

export function normalizeDegrees(deg: number): number {
  let d = deg % 360;
  if (d >= 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}
