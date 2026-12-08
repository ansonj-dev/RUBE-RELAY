/**
 * Letterbox fill: everything the camera sees outside the 1200×450 world.
 *
 * The camera zooms so the world fits the canvas; any extra canvas area shows
 * a continuation of the blueprint (gradient, grid aligned with the world grid,
 * the wooden floor beam to both edges) under a slight dark tint and an edge
 * vignette, plus a faint dashed line on the world bounds. Purely decorative:
 * physics and placement rules still use the world rectangle.
 *
 * Everything is redrawn only on resize (no per-frame cost besides drawing a
 * few static objects).
 */
import * as Phaser from 'phaser';
import { FLOOR_Y, WORLD_HEIGHT, WORLD_WIDTH } from '../../shared/blueprint.ts';
import {
  BG_BOTTOM,
  BG_TOP,
  FLOOR_SHADOW,
  FLOOR_TILE,
  GRID_MAJOR,
  RES,
  floorTileTexture,
  gridTileTexture,
} from './textures.ts';

export const SURROUND_DEPTH = { fill: -10, grid: -9, floor: -8, shade: -7, edge: 1 } as const;

const SHADE = 0x04123a;
const DASH = 9;
const GAP = 7;

export type ViewRect = { x0: number; y0: number; x1: number; y1: number };

function mod(a: number, n: number): number {
  return ((a % n) + n) % n;
}

export class Surround {
  private readonly fill: Phaser.GameObjects.Graphics;
  private readonly grid: Phaser.GameObjects.TileSprite;
  private readonly floor: Phaser.GameObjects.TileSprite;
  private readonly shade: Phaser.GameObjects.Graphics;
  private readonly edge: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.fill = scene.add.graphics().setDepth(SURROUND_DEPTH.fill);
    this.grid = scene.add
      .tileSprite(0, 0, 4, 4, gridTileTexture(scene))
      .setOrigin(0, 0)
      .setScale(1 / RES)
      .setDepth(SURROUND_DEPTH.grid);
    this.floor = scene.add
      .tileSprite(0, FLOOR_Y - FLOOR_SHADOW, 4, (WORLD_HEIGHT - FLOOR_Y + FLOOR_SHADOW) * RES, floorTileTexture(scene))
      .setOrigin(0, 0)
      .setScale(1 / RES)
      .setDepth(SURROUND_DEPTH.floor);
    this.shade = scene.add.graphics().setDepth(SURROUND_DEPTH.shade);
    this.edge = scene.add.graphics().setDepth(SURROUND_DEPTH.edge);
  }

  /** Lay out for the visible world rectangle (world units, may extend past the world). */
  layout(v: ViewRect): void {
    const W = WORLD_WIDTH;
    const H = WORLD_HEIGHT;
    // Pad by a unit so sub-pixel rounding never shows the canvas clear colour.
    const x0 = Math.floor(v.x0) - 1;
    const y0 = Math.floor(v.y0) - 1;
    const x1 = Math.ceil(v.x1) + 1;
    const y1 = Math.ceil(v.y1) + 1;
    const w = x1 - x0;
    const left = Math.max(0, -v.x0);
    const right = Math.max(0, v.x1 - W);
    const top = Math.max(0, -v.y0);
    const bottom = Math.max(0, v.y1 - H);

    const f = this.fill.clear();
    if (y0 < 0) {
      f.fillStyle(BG_TOP, 1);
      f.fillRect(x0, y0, w, -y0);
    }
    f.fillGradientStyle(BG_TOP, BG_TOP, BG_BOTTOM, BG_BOTTOM, 1, 1, 1, 1);
    f.fillRect(x0, 0, w, H);
    if (y1 > H) {
      f.fillStyle(BG_BOTTOM, 1);
      f.fillRect(x0, H, w, y1 - H);
    }

    // Grid tile origin aligned with world (0, 0): tile coords = world coords mod GRID_MAJOR.
    this.grid
      .setPosition(x0, y0)
      .setSize(w * RES, (y1 - y0) * RES)
      .setTilePosition(mod(x0, GRID_MAJOR) * RES, mod(y0, GRID_MAJOR) * RES);
    this.floor
      .setPosition(x0, FLOOR_Y - FLOOR_SHADOW)
      .setSize(w * RES, (H - FLOOR_Y + FLOOR_SHADOW) * RES)
      .setTilePosition(mod(x0, FLOOR_TILE) * RES, 0)
      .setVisible(left > 0 || right > 0);

    // Tint + vignette outside the world. The world image covers the centre.
    const s = this.shade.clear();
    s.fillStyle(SHADE, 0.2);
    s.fillRect(x0, y0, w, y1 - y0);
    const edgeA = 0.32;
    if (left > 0) {
      s.fillGradientStyle(SHADE, SHADE, SHADE, SHADE, edgeA, 0, edgeA, 0);
      s.fillRect(x0, y0, -x0, y1 - y0);
    }
    if (right > 0) {
      s.fillGradientStyle(SHADE, SHADE, SHADE, SHADE, 0, edgeA, 0, edgeA);
      s.fillRect(W, y0, x1 - W, y1 - y0);
    }
    if (top > 0) {
      s.fillGradientStyle(SHADE, SHADE, SHADE, SHADE, edgeA, edgeA, 0, 0);
      s.fillRect(x0, y0, w, -y0);
    }
    if (bottom > 0) {
      s.fillGradientStyle(SHADE, SHADE, SHADE, SHADE, 0, 0, edgeA, edgeA);
      s.fillRect(x0, H, w, y1 - H);
    }

    // Dashed world bounds on the sides that have outside area.
    const e = this.edge.clear();
    if (left <= 0.5 && right <= 0.5 && top <= 0.5 && bottom <= 0.5) return;
    const inset = 1;
    e.lineStyle(1.6, 0xffffff, 0.38);
    const yTop = inset;
    const yFloor = FLOOR_Y;
    if (left > 0.5) dashed(e, inset, yTop, inset, yFloor);
    if (right > 0.5) dashed(e, W - inset, yTop, W - inset, yFloor);
    if (top > 0.5) dashed(e, inset, inset, W - inset, inset);
    if (bottom > 0.5) dashed(e, inset, H - inset, W - inset, H - inset);
    // Corner brackets make the bounds readable at a glance.
    e.lineStyle(2.4, 0xffffff, 0.6);
    const L = 18;
    const corners: [number, number, number, number][] = [];
    if (top > 0.5) {
      corners.push([inset, inset, 1, 1], [W - inset, inset, -1, 1]);
    }
    if (bottom > 0.5) {
      corners.push([inset, H - inset, 1, -1], [W - inset, H - inset, -1, -1]);
    }
    for (const [cx, cy, dx, dy] of corners) {
      e.beginPath();
      e.moveTo(cx + dx * L, cy);
      e.lineTo(cx, cy);
      e.lineTo(cx, cy + dy * L);
      e.strokePath();
    }
  }

  destroy(): void {
    this.fill.destroy();
    this.grid.destroy();
    this.floor.destroy();
    this.shade.destroy();
    this.edge.destroy();
  }
}

function dashed(g: Phaser.GameObjects.Graphics, x1: number, y1: number, x2: number, y2: number): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len <= 0) return;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  for (let d = 0; d < len; d += DASH + GAP) {
    const e = Math.min(len, d + DASH);
    g.lineBetween(x1 + ux * d, y1 + uy * d, x1 + ux * e, y1 + uy * e);
  }
}
