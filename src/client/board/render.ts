/**
 * Part views (Phaser Images built from procedural textures) and per-frame
 * overlay drawing (fan airflow, conveyor treads, magnet field, outlines).
 */
import type * as Phaser from 'phaser';
import {
  CATALOG,
  GEAR_RADIUS,
  PHYSICS,
  componentLength,
  type BlueprintComponent,
  type ComponentType,
} from '../../shared/blueprint.ts';
import { DEG, footprintOf, toWorld } from '../../shared/geometry.ts';
import { fanZoneLocal } from '../../shared/sim/parts.ts';
import type { BallState, PartRuntimeState } from '../../shared/sim/types.ts';
import {
  LEVER_STAND_HEIGHT,
  PAD,
  RES,
  ballGlossTexture,
  ballSeamTexture,
  ballTexture,
  basketBackTexture,
  basketFrontTexture,
  bumperTexture,
  conveyorTexture,
  crateTexture,
  fanBladesTexture,
  fanHousingTexture,
  gearTexture,
  leverStandTexture,
  leverTexture,
  magnetTexture,
  rampTexture,
  type TexRef,
} from './textures.ts';

type Image = Phaser.GameObjects.Image;
type Graphics = Phaser.GameObjects.Graphics;

export const DEPTH = {
  glow: 8,
  basketBack: 10,
  /** Ghost path of previous runs: above the grid, below every part. */
  ghostPath: 12,
  under: 15,
  stand: 18,
  part: 20,
  trail: 38,
  ball: 40,
  basketFront: 45,
  over: 50,
  ghost: 60,
  sparkle: 70,
} as const;

export type PartView = {
  id: string;
  type: ComponentType;
  objects: Image[];
  main: Image;
  blades: Image | null;
  gloss: Image | null;
  seam: Image | null;
  stand: Image | null;
  front: Image | null;
};

function img(scene: Phaser.Scene, tex: TexRef, depth: number): Image {
  return scene.add.image(0, 0, tex.key, tex.frame).setScale(1 / RES).setDepth(depth);
}

export function createPartView(scene: Phaser.Scene, comp: BlueprintComponent, order: number, depthOffset = 0): PartView {
  const d = DEPTH.part + order * 0.01 + depthOffset;
  const len = Math.round(componentLength(comp));
  let blades: Image | null = null;
  let gloss: Image | null = null;
  let seam: Image | null = null;
  let stand: Image | null = null;
  let front: Image | null = null;
  let main: Image;
  switch (comp.type) {
    case 'ramp':
      main = img(scene, rampTexture(scene, len), d);
      break;
    case 'lever': {
      stand = img(scene, leverStandTexture(scene), DEPTH.stand + depthOffset);
      stand.setOrigin(0.5, PAD / (LEVER_STAND_HEIGHT + PAD * 2));
      main = img(scene, leverTexture(scene, len), d + 0.005);
      break;
    }
    case 'crate':
      main = img(scene, crateTexture(scene), d);
      break;
    case 'bumper': {
      main = img(scene, bumperTexture(scene), d);
      const h = CATALOG.bumper.height;
      main.setOrigin(0.5, (PAD + h) / (h + PAD * 2));
      break;
    }
    case 'fan':
      main = img(scene, fanHousingTexture(scene), d);
      blades = img(scene, fanBladesTexture(scene), d + 0.005);
      break;
    case 'gear':
      main = img(scene, gearTexture(scene), d);
      break;
    case 'conveyor':
      main = img(scene, conveyorTexture(scene, len), d);
      break;
    case 'magnet':
      main = img(scene, magnetTexture(scene), d);
      break;
    case 'basket':
      main = img(scene, basketBackTexture(scene), DEPTH.basketBack + depthOffset);
      front = img(scene, basketFrontTexture(scene), DEPTH.basketFront + depthOffset);
      break;
    case 'ball':
      main = img(scene, ballTexture(scene), DEPTH.ball + depthOffset);
      seam = img(scene, ballSeamTexture(scene), DEPTH.ball + 0.25 + depthOffset);
      gloss = img(scene, ballGlossTexture(scene), DEPTH.ball + 0.5 + depthOffset);
      break;
  }
  const objects: Image[] = [];
  for (const o of [stand, main, seam, blades, front, gloss]) if (o) objects.push(o);
  return { id: comp.id, type: comp.type, objects, main, blades, gloss, seam, stand, front };
}

export function destroyPartView(view: PartView): void {
  for (const o of view.objects) o.destroy();
  view.objects.length = 0;
}

export function setViewTint(view: PartView, tint: number | null): void {
  for (const o of view.objects) {
    if (tint === null) o.clearTint();
    else o.setTint(tint);
  }
}

export function setViewAlpha(view: PartView, alpha: number): void {
  for (const o of view.objects) o.setAlpha(alpha);
}

export type LayoutOptions = {
  /** Simulation snapshot state (absent in edit mode). */
  state?: PartRuntimeState | null;
  /** Ball position while running. */
  ball?: BallState | null;
  /** Uniform visual scale (placement pop, removal shrink). */
  scale?: number;
  /** Visual offset in world units (shake, bob). */
  offsetX?: number;
  offsetY?: number;
  /** Visual phase offset added to the sim phase (idle spin of fans / gears). */
  phase?: number;
};

/**
 * Position a view. Everything in `opts` is visual only; the component's
 * editable position is never changed here.
 */
export function layoutPartView(view: PartView, comp: BlueprintComponent, opts: LayoutOptions = {}): void {
  const state = opts.state ?? null;
  const ball = opts.ball ?? null;
  const p = toWorld(comp);
  p.x += opts.offsetX ?? 0;
  p.y += opts.offsetY ?? 0;
  const base = comp.rotation * DEG;
  const s = (opts.scale ?? 1) / RES;
  const phase = (state ? state.phase : 0) + (opts.phase ?? 0);
  const main = view.main;
  switch (comp.type) {
    case 'ball': {
      const x = ball ? ball.x + (opts.offsetX ?? 0) : p.x;
      const y = ball ? ball.y + (opts.offsetY ?? 0) : p.y;
      main.setPosition(x, y).setRotation(0).setScale(s);
      view.seam?.setPosition(x, y).setRotation(ball ? ball.angle : 0).setScale(s);
      view.gloss?.setPosition(x, y).setScale(s);
      return;
    }
    case 'gear':
      main.setPosition(p.x, p.y).setRotation(phase).setScale(s);
      return;
    case 'lever': {
      const a = state ? state.angle : base;
      main.setPosition(p.x, p.y).setRotation(a).setScale(s);
      view.stand?.setPosition(p.x, p.y + 2).setScale(s);
      return;
    }
    case 'bumper': {
      const hh = CATALOG.bumper.height / 2;
      const cos = Math.cos(base);
      const sin = Math.sin(base);
      // Anchor at the base plate centre (local +y face).
      main
        .setPosition(p.x - hh * sin, p.y + hh * cos)
        .setRotation(base)
        .setScale(s, s * (1 - 0.38 * (state ? state.compress : 0)));
      return;
    }
    case 'fan':
      main.setPosition(p.x, p.y).setRotation(base).setScale(s);
      view.blades?.setPosition(p.x, p.y).setRotation(base + phase).setScale(s);
      return;
    case 'basket':
      main.setPosition(p.x, p.y).setRotation(base).setScale(s);
      view.front?.setPosition(p.x, p.y).setRotation(base).setScale(s);
      return;
    default:
      main.setPosition(p.x, p.y).setRotation(base).setScale(s);
  }
}

// ---------------------------------------------------------------------------
// Overlay drawing helpers
// ---------------------------------------------------------------------------
type Frame = { cx: number; cy: number; cos: number; sin: number };

function frameOf(comp: BlueprintComponent, angle?: number): Frame {
  const p = toWorld(comp);
  const a = angle ?? comp.rotation * DEG;
  return { cx: p.x, cy: p.y, cos: Math.cos(a), sin: Math.sin(a) };
}

function tx(f: Frame, lx: number, ly: number): { x: number; y: number } {
  return { x: f.cx + lx * f.cos - ly * f.sin, y: f.cy + lx * f.sin + ly * f.cos };
}

function polyline(g: Graphics, f: Frame, pts: readonly (readonly [number, number])[], close: boolean): void {
  g.beginPath();
  pts.forEach(([lx, ly], i) => {
    const p = tx(f, lx, ly);
    if (i === 0) g.moveTo(p.x, p.y);
    else g.lineTo(p.x, p.y);
  });
  if (close) g.closePath();
  g.strokePath();
}

function dashedLocal(g: Graphics, f: Frame, x1: number, y1: number, x2: number, y2: number, dash = 8, gap = 6): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len <= 0) return;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  for (let d = 0; d < len; d += dash + gap) {
    const e = Math.min(len, d + dash);
    const a = tx(f, x1 + ux * d, y1 + uy * d);
    const b = tx(f, x1 + ux * e, y1 + uy * e);
    g.lineBetween(a.x, a.y, b.x, b.y);
  }
}

export function dashedCircle(g: Graphics, x: number, y: number, r: number, segments = 40): void {
  for (let i = 0; i < segments; i += 2) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    g.beginPath();
    g.arc(x, y, r, a0, a1);
    g.strokePath();
  }
}

export type FanMode = 'edit' | 'idle' | 'active';

export function drawFanZone(g: Graphics, comp: BlueprintComponent, mode: FanMode, timeS: number, reduced: boolean): void {
  const f = frameOf(comp);
  const z = fanZoneLocal(comp);
  const len = z.x1 - z.x0;
  if (mode === 'edit') {
    g.fillStyle(0xffffff, 0.045);
    const c = [tx(f, z.x0, -z.halfWidth), tx(f, z.x1, -z.halfWidth), tx(f, z.x1, z.halfWidth), tx(f, z.x0, z.halfWidth)];
    g.beginPath();
    c.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
    g.closePath();
    g.fillPath();
    g.lineStyle(1.5, 0xffffff, 0.2);
    dashedLocal(g, f, z.x0, -z.halfWidth, z.x1, -z.halfWidth);
    dashedLocal(g, f, z.x0, z.halfWidth, z.x1, z.halfWidth);
    g.lineStyle(3, 0xffffff, 0.32);
    for (const at of [0.18, 0.5, 0.82]) {
      const x = z.x0 + len * at;
      polyline(
        g,
        f,
        [
          [x - 8, -12],
          [x + 4, 0],
          [x - 8, 12],
        ],
        false
      );
    }
    return;
  }
  const strength = mode === 'active' ? 1 : 0.3;
  const streaks = 6;
  for (let i = 0; i < streaks; i++) {
    const ly = (-0.75 + (1.5 * i) / (streaks - 1)) * z.halfWidth * 0.9;
    const travel = reduced ? len * ((i * 0.37) % 1) : (timeS * 320 + i * 67) % len;
    const k = 1 - travel / len;
    const sl = 14 + 26 * k;
    g.lineStyle(2.2, 0xe8f6ff, 0.55 * k * strength);
    const curve = Math.sin(timeS * 6 + i) * 2;
    polyline(
      g,
      f,
      [
        [z.x0 + travel, ly],
        [z.x0 + travel + sl * 0.5, ly + curve],
        [z.x0 + travel + sl, ly],
      ],
      false
    );
  }
}

export function drawConveyorTreads(g: Graphics, comp: BlueprintComponent, phase: number): void {
  const f = frameOf(comp);
  const L = componentLength(comp);
  const hh = CATALOG.conveyor.height / 2;
  const spacing = 14;
  const off = ((phase % spacing) + spacing) % spacing;
  const x0 = -L / 2 + hh;
  const x1 = L / 2 - hh;
  g.lineStyle(1.6, 0xb7c0cf, 0.9);
  for (let x = x0 + off; x <= x1; x += spacing) {
    const a = tx(f, x, -hh + 0.8);
    const b = tx(f, x - 3, -hh + 4);
    g.lineBetween(a.x, a.y, b.x, b.y);
  }
  for (let x = x1 - off; x >= x0; x -= spacing) {
    const a = tx(f, x, hh - 0.8);
    const b = tx(f, x + 3, hh - 4);
    g.lineBetween(a.x, a.y, b.x, b.y);
  }
  // Direction arrow on the belt.
  const dir = comp.config?.direction === -1 ? -1 : 1;
  g.lineStyle(2.4, 0x48e4d2, 0.9);
  polyline(
    g,
    f,
    [
      [-dir * 5, -5],
      [dir * 4, 0],
      [-dir * 5, 5],
    ],
    false
  );
}

export function drawMagnetField(g: Graphics, comp: BlueprintComponent, timeS: number, reduced: boolean): void {
  const p = toWorld(comp);
  const repel = comp.config?.mode === 'repel';
  const color = repel ? 0xffb36b : 0x9fe8ff;
  const span = PHYSICS.magnetRadius - 30;
  for (let k = 0; k < 3; k++) {
    const t = reduced ? (k + 0.5) / 3 : ((timeS * 0.9 + k / 3) % 1 + 1) % 1;
    const r = repel ? 30 + span * t : PHYSICS.magnetRadius - span * t;
    g.lineStyle(2, color, 0.45 * (1 - (r - 30) / span) + 0.05);
    g.strokeCircle(p.x, p.y, r);
  }
}

/** Faint idle shimmer around a magnet in edit mode (one slow ring + tip glints). */
export function drawMagnetShimmer(g: Graphics, comp: BlueprintComponent, timeS: number): void {
  const p = toWorld(comp);
  const repel = comp.config?.mode === 'repel';
  const color = repel ? 0xffb36b : 0x9fe8ff;
  const k = (timeS * 0.35) % 1;
  const r = repel ? 34 + 46 * k : 80 - 46 * k;
  g.lineStyle(1.5, color, 0.22 * Math.sin(Math.PI * k));
  g.strokeCircle(p.x, p.y, r);
  const f = frameOf(comp);
  const hh = CATALOG.magnet.height / 2;
  const hw = CATALOG.magnet.width / 2 - 7;
  const tw = 0.5 + 0.5 * Math.sin(timeS * 2.2);
  g.fillStyle(0xffffff, 0.35 * tw);
  for (const side of [-1, 1]) {
    const q = tx(f, side * hw, hh - 3);
    g.fillCircle(q.x, q.y, 1.6 + tw);
  }
}

export function drawMagnetRadius(g: Graphics, comp: BlueprintComponent): void {
  const p = toWorld(comp);
  g.lineStyle(1.5, comp.config?.mode === 'repel' ? 0xffb36b : 0x9fe8ff, 0.5);
  dashedCircle(g, p.x, p.y, PHYSICS.magnetRadius, 56);
}

export function drawGearDirection(g: Graphics, comp: BlueprintComponent): void {
  const p = toWorld(comp);
  const dir = comp.config?.direction === -1 ? -1 : 1;
  const r = GEAR_RADIUS + 10;
  const a0 = -Math.PI * 0.8;
  const a1 = -Math.PI * 0.2;
  g.lineStyle(2.5, 0x48e4d2, 0.9);
  g.beginPath();
  g.arc(p.x, p.y, r, a0, a1);
  g.strokePath();
  const end = dir === 1 ? a1 : a0;
  const ex = p.x + Math.cos(end) * r;
  const ey = p.y + Math.sin(end) * r;
  const tang = end + (dir === 1 ? Math.PI / 2 : -Math.PI / 2);
  for (const side of [-0.6, 0.6]) {
    const a = tang + Math.PI + side;
    g.lineBetween(ex, ey, ex + Math.cos(a) * 8, ey + Math.sin(a) * 8);
  }
}

/** Footprint outline (selection / ghost). `angle` overrides rotation (levers mid-run). */
export function drawOutline(
  g: Graphics,
  comp: BlueprintComponent,
  color: number,
  alpha: number,
  width: number,
  grow = 3,
  angle?: number
): void {
  const fp = footprintOf(comp);
  g.lineStyle(width, color, alpha);
  if (fp.kind === 'circle') {
    g.strokeCircle(fp.cx, fp.cy, fp.hw + grow);
    return;
  }
  const f = frameOf(comp, angle);
  const hw = fp.hw + grow;
  const hh = fp.hh + grow;
  polyline(
    g,
    f,
    [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ],
    true
  );
}

/** Point-in-part test with a small touch tolerance. */
export function hitsPart(comp: BlueprintComponent, wx: number, wy: number, tolerance: number): boolean {
  const fp = footprintOf(comp);
  if (fp.kind === 'circle') return Math.hypot(wx - fp.cx, wy - fp.cy) <= fp.hw + tolerance;
  const f = frameOf(comp);
  const dx = wx - f.cx;
  const dy = wy - f.cy;
  const lx = dx * f.cos + dy * f.sin;
  const ly = -dx * f.sin + dy * f.cos;
  return Math.abs(lx) <= fp.hw + tolerance && Math.abs(ly) <= Math.max(fp.hh, 12) + tolerance;
}
