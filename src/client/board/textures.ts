/**
 * Procedural part art. Every texture is drawn once with the Canvas 2D API
 * at RES× world scale and registered with Phaser's texture manager; parts are
 * then plain rotated Images. Dimensions come from CATALOG so the art matches
 * the colliders. No external images.
 */
import type * as Phaser from 'phaser';
import { BALL_RADIUS, CATALOG, FLOOR_Y, GEAR_RADIUS, WORLD_HEIGHT, WORLD_WIDTH } from '../../shared/blueprint.ts';
import { BASKET_WALL } from '../../shared/sim/parts.ts';

/** Texture pixels per world unit (the game canvas is rendered at the same density). */
export const RES = 2;
/** Transparent padding (world units) around part textures for outlines / glow. */
export const PAD = 6;

export const COLORS = {
  board: '#1675C5',
  wood: '#C98232',
  woodLight: '#F0B65E',
  woodDark: '#7A4317',
  red: '#F0444D',
  redDark: '#7d1218',
  cyan: 0x48e4d2,
  orange: '#FFA928',
  steel: '#C9D3DE',
  steelDark: '#3B4656',
  rubber: '#2A2F3A',
  rubberDark: '#0F131A',
  outline: '#1B2233',
} as const;

type Draw = (ctx: CanvasRenderingContext2D) => void;

/** A frame inside one of the shared atlas textures. */
export type TexRef = { key: string; frame: string };

/*
 * All part art lives in a few shared atlas canvases. Using one texture per
 * part exceeded the GPU's texture units (16 on many devices) and Phaser
 * 4.2.1's multi-texture batching then drew some rotated images clipped.
 */
const ATLAS_PX = 2048;
const GAP_PX = 2;
type AtlasPage = { key: string; tex: Phaser.Textures.CanvasTexture; x: number; y: number; rowH: number; dirty: boolean };
const pages = new WeakMap<Phaser.Textures.TextureManager, AtlasPage[]>();

function pageFor(scene: Phaser.Scene, wPx: number, hPx: number): { page: AtlasPage; x: number; y: number } {
  let list = pages.get(scene.textures);
  if (!list) {
    list = [];
    pages.set(scene.textures, list);
  }
  for (const page of list) {
    let { x, y } = page;
    let rowH = page.rowH;
    if (x + wPx > ATLAS_PX) {
      x = 0;
      y += rowH + GAP_PX;
      rowH = 0;
    }
    if (y + hPx <= ATLAS_PX && wPx <= ATLAS_PX) {
      page.x = x + wPx + GAP_PX;
      page.y = y;
      page.rowH = Math.max(rowH, hPx);
      return { page, x, y };
    }
  }
  const key = `rr-atlas-${list.length}`;
  const tex = scene.textures.createCanvas(key, ATLAS_PX, ATLAS_PX);
  if (!tex) throw new Error('could not create atlas texture');
  const page: AtlasPage = { key, tex, x: wPx + GAP_PX, y: 0, rowH: hPx, dirty: true };
  list.push(page);
  return { page, x: 0, y: 0 };
}

function findFrame(scene: Phaser.Scene, name: string): TexRef | null {
  for (const page of pages.get(scene.textures) ?? []) if (page.tex.has(name)) return { key: page.key, frame: name };
  return null;
}

function makeTexture(scene: Phaser.Scene, name: string, w: number, h: number, draw: Draw): TexRef {
  const found = findFrame(scene, name);
  if (found) return found;
  const wPx = Math.ceil(w * RES);
  const hPx = Math.ceil(h * RES);
  const { page, x, y } = pageFor(scene, wPx, hPx);
  const ctx = page.tex.context;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, wPx, hPx);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(RES, RES);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  draw(ctx);
  ctx.restore();
  page.tex.add(name, 0, x, y, wPx, hPx);
  page.dirty = true;
  return { key: page.key, frame: name };
}

/** Upload atlas pages that received new frames. Call before rendering new images. */
export function flushTextures(scene: Phaser.Scene): void {
  for (const page of pages.get(scene.textures) ?? []) {
    if (page.dirty) {
      page.tex.refresh();
      page.dirty = false;
    }
  }
}

/** Standalone texture (used for the large board background). */
function makeStandalone(scene: Phaser.Scene, key: string, w: number, h: number, draw: Draw): string {
  if (scene.textures.exists(key)) return key;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * RES);
  cv.height = Math.ceil(h * RES);
  const ctx = cv.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.scale(RES, RES);
  draw(ctx);
  scene.textures.addCanvas(key, cv);
  return key;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

/** Small deterministic hash-based pseudo-random for grain placement. */
function grainRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function woodFill(ctx: CanvasRenderingContext2D, y: number, h: number): CanvasGradient {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, COLORS.woodLight);
  g.addColorStop(0.3, '#DC9A45');
  g.addColorStop(0.75, COLORS.wood);
  g.addColorStop(1, '#A4601F');
  return g;
}

function drawPlank(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number): void {
  const r = Math.min(h * 0.45, 7);
  // Soft drop shadow.
  roundRect(ctx, x + 1.5, y + 2.5, w, h, r);
  ctx.fillStyle = 'rgba(8, 24, 60, 0.28)';
  ctx.fill();
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = woodFill(ctx, y, h);
  ctx.fill();
  // Grain.
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.clip();
  const rnd = grainRng(seed);
  ctx.strokeStyle = 'rgba(122, 67, 23, 0.32)';
  ctx.lineWidth = 0.8;
  const lines = Math.max(2, Math.round(h / 5));
  for (let i = 0; i < lines; i++) {
    const gy = y + h * (0.28 + (0.55 * i) / Math.max(1, lines - 1)) + (rnd() - 0.5) * 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 4, gy);
    const segs = Math.max(2, Math.round(w / 40));
    for (let s = 1; s <= segs; s++) {
      ctx.quadraticCurveTo(
        x + (w * (s - 0.5)) / segs,
        gy + (rnd() - 0.5) * 2.4,
        x + (w * s) / segs - (s === segs ? 4 : 0),
        gy + (rnd() - 0.5) * 1.2
      );
    }
    ctx.stroke();
  }
  // Knots.
  const knots = Math.floor(w / 120);
  ctx.fillStyle = 'rgba(122, 67, 23, 0.35)';
  for (let k = 0; k < knots; k++) {
    ctx.beginPath();
    ctx.ellipse(x + w * (0.25 + 0.5 * rnd()), y + h * (0.45 + 0.2 * rnd()), 3.2, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Top varnish highlight.
  ctx.strokeStyle = 'rgba(255, 236, 180, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + r, y + 1.6);
  ctx.lineTo(x + w - r, y + 1.6);
  ctx.stroke();
  // Bottom shade.
  ctx.strokeStyle = 'rgba(90, 45, 10, 0.35)';
  ctx.beginPath();
  ctx.moveTo(x + r, y + h - 1.5);
  ctx.lineTo(x + w - r, y + h - 1.5);
  ctx.stroke();
  ctx.restore();
  // Outline.
  roundRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = COLORS.woodDark;
  ctx.lineWidth = 1.8;
  ctx.stroke();
}

function nail(ctx: CanvasRenderingContext2D, x: number, y: number, r = 1.5): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#5b3312';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 230, 190, 0.7)';
  ctx.fill();
}

function bolt(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.45, COLORS.steel);
  g.addColorStop(1, '#6E7C8E');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = COLORS.steelDark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// Board background
// ---------------------------------------------------------------------------
export function backgroundTexture(scene: Phaser.Scene): string {
  return makeStandalone(scene, 'rr-bg', WORLD_WIDTH, WORLD_HEIGHT, (ctx) => {
    const W = WORLD_WIDTH;
    const H = WORLD_HEIGHT;
    const base = ctx.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, '#1A80D2');
    base.addColorStop(1, '#1369B6');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);
    // Fine grid.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.075)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 20) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    for (let y = 0; y <= H; y += 20) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();
    // Major grid.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.17)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 100) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    for (let y = FLOOR_Y % 100; y <= H; y += 100) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();
    // Blueprint sheen + vignette.
    const sheen = ctx.createRadialGradient(W * 0.45, H * 0.3, 40, W * 0.5, H * 0.5, W * 0.62);
    sheen.addColorStop(0, 'rgba(120, 200, 255, 0.10)');
    sheen.addColorStop(0.6, 'rgba(0, 0, 0, 0)');
    sheen.addColorStop(1, 'rgba(4, 18, 58, 0.42)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, H);
    drawFloor(ctx, 0, W, 0);
  });
}

/** Board background colours (top / bottom of the world gradient). */
export const BG_TOP = 0x1a80d2;
export const BG_BOTTOM = 0x1369b6;
/** Grid spacing in world units. Major horizontal lines sit on FLOOR_Y. */
export const GRID_MINOR = 20;
export const GRID_MAJOR = 100;
/** Floor beam tiles repeat every FLOOR_TILE world units (one plank seam each). */
export const FLOOR_TILE = 150;
/** The floor tile starts this far above FLOOR_Y (it includes the contact shadow). */
export const FLOOR_SHADOW = 14;

/**
 * Floor shadow + wooden beam from x0 to x1. `oy` shifts the drawing up so a
 * tile texture can start at FLOOR_Y - FLOOR_SHADOW.
 */
function drawFloor(ctx: CanvasRenderingContext2D, x0: number, x1: number, oy: number): void {
  const H = WORLD_HEIGHT;
  const top = FLOOR_Y - oy;
  const bottom = H - oy;
  const W = x1 - x0;
  const sh = ctx.createLinearGradient(0, top - FLOOR_SHADOW, 0, top);
  sh.addColorStop(0, 'rgba(6, 22, 60, 0)');
  sh.addColorStop(1, 'rgba(6, 22, 60, 0.35)');
  ctx.fillStyle = sh;
  ctx.fillRect(x0, top - FLOOR_SHADOW, W, FLOOR_SHADOW);
  const fh = bottom - top;
  ctx.fillStyle = woodFill(ctx, top, fh);
  ctx.fillRect(x0, top, W, fh);
  ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
  ctx.fillRect(x0, top, W, 1.6);
  ctx.strokeStyle = 'rgba(122, 67, 23, 0.45)';
  ctx.lineWidth = 0.8;
  for (let x = x0; x < x1; x += FLOOR_TILE) {
    ctx.beginPath();
    ctx.moveTo(x, top + 2);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    nail(ctx, x + 8, top + fh / 2 + 1, 1.3);
  }
  ctx.strokeStyle = COLORS.woodDark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x0, top);
  ctx.lineTo(x1, top);
  ctx.stroke();
}

/** One repeat of the blueprint grid (GRID_MAJOR square), aligned with the world grid. */
export function gridTileTexture(scene: Phaser.Scene): string {
  const S = GRID_MAJOR;
  return makeStandalone(scene, 'rr-grid-tile', S, S, (ctx) => {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.075)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let v = 0; v <= S; v += GRID_MINOR) {
      ctx.moveTo(v, 0);
      ctx.lineTo(v, S);
      ctx.moveTo(0, v);
      ctx.lineTo(S, v);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.17)';
    ctx.lineWidth = 1;
    const my = FLOOR_Y % S;
    ctx.beginPath();
    for (const x of [0, S]) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, S);
    }
    ctx.moveTo(0, my);
    ctx.lineTo(S, my);
    ctx.stroke();
  });
}

/** One floor plank repeat, FLOOR_TILE wide, from FLOOR_Y - FLOOR_SHADOW to WORLD_HEIGHT. */
export function floorTileTexture(scene: Phaser.Scene): string {
  const h = WORLD_HEIGHT - FLOOR_Y + FLOOR_SHADOW;
  return makeStandalone(scene, 'rr-floor-tile', FLOOR_TILE, h, (ctx) => {
    drawFloor(ctx, 0, FLOOR_TILE, FLOOR_Y - FLOOR_SHADOW);
  });
}

/** Soft round puff (dust, trail). */
export function dotTexture(scene: Phaser.Scene): TexRef {
  const s = 32;
  return makeTexture(scene, 'rr-dot', s, s, (ctx) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.5, 'rgba(255, 255, 255, 0.6)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

/** Small confetti strip (tinted per particle). */
export function confettiTexture(scene: Phaser.Scene): TexRef {
  return makeTexture(scene, 'rr-confetti', 10, 5, (ctx) => {
    roundRect(ctx, 0.5, 0.5, 9, 4, 1.2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  });
}

// ---------------------------------------------------------------------------
// Parts. Texture size = footprint + 2*PAD; the part centre is the texture centre.
// ---------------------------------------------------------------------------
export function rampTexture(scene: Phaser.Scene, length: number): TexRef {
  const h = CATALOG.ramp.height;
  return makeTexture(scene, `rr-ramp-${length}`, length + PAD * 2, h + PAD * 2, (ctx) => {
    drawPlank(ctx, PAD, PAD, length, h, length * 7 + 3);
    nail(ctx, PAD + 7, PAD + h / 2);
    nail(ctx, PAD + length - 7, PAD + h / 2);
  });
}

export function leverTexture(scene: Phaser.Scene, length: number): TexRef {
  const h = CATALOG.lever.height;
  return makeTexture(scene, `rr-lever-${length}`, length + PAD * 2, h + PAD * 2 + 8, (ctx) => {
    const y = PAD + 4;
    drawPlank(ctx, PAD, y, length, h, length * 13 + 5);
    const cx = PAD + length / 2;
    const cy = y + h / 2;
    // Steel pivot plate + bolt.
    roundRect(ctx, cx - 12, cy - 9, 24, 18, 5);
    const pg = ctx.createLinearGradient(0, cy - 9, 0, cy + 9);
    pg.addColorStop(0, '#E3EAF2');
    pg.addColorStop(1, '#8796A8');
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = COLORS.steelDark;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    bolt(ctx, cx, cy, 6.5);
    ctx.beginPath();
    ctx.arc(cx, cy, 2, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.steelDark;
    ctx.fill();
  });
}

/** Non-rotating lever stand drawn below the pivot. */
export const LEVER_STAND_HEIGHT = 30;
export function leverStandTexture(scene: Phaser.Scene): TexRef {
  const w = 34;
  const h = LEVER_STAND_HEIGHT;
  return makeTexture(scene, 'rr-lever-stand', w + PAD * 2, h + PAD * 2, (ctx) => {
    const x = PAD;
    const y = PAD;
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - 6, y);
    ctx.lineTo(x + w / 2 + 6, y);
    ctx.lineTo(x + w - 4, y + h - 6);
    ctx.lineTo(x + 4, y + h - 6);
    ctx.closePath();
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#9AA8BA');
    g.addColorStop(0.45, '#E3EAF2');
    g.addColorStop(1, '#7D8B9E');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = COLORS.steelDark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawPlank(ctx, x, y + h - 8, w, 8, 99);
  });
}

export function crateTexture(scene: Phaser.Scene): TexRef {
  const s = CATALOG.crate.width;
  return makeTexture(scene, 'rr-crate', s + PAD * 2, s + PAD * 2, (ctx) => {
    const x = PAD;
    const y = PAD;
    const b = 10;
    // Shadow + back panel.
    roundRect(ctx, x + 2, y + 3, s, s, 4);
    ctx.fillStyle = 'rgba(8, 24, 60, 0.3)';
    ctx.fill();
    roundRect(ctx, x, y, s, s, 4);
    const inner = ctx.createLinearGradient(0, y, 0, y + s);
    inner.addColorStop(0, '#C88334');
    inner.addColorStop(1, '#9A5A1D');
    ctx.fillStyle = inner;
    ctx.fill();
    // Inner slats.
    ctx.strokeStyle = 'rgba(110, 58, 18, 0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const sy = y + b + ((s - 2 * b) * i) / 4;
      ctx.beginPath();
      ctx.moveTo(x + b, sy);
      ctx.lineTo(x + s - b, sy);
      ctx.stroke();
    }
    // X bracing.
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + b - 1, y + b - 1, s - 2 * b + 2, s - 2 * b + 2);
    ctx.clip();
    for (const dir of [1, -1]) {
      ctx.save();
      ctx.translate(x + s / 2, y + s / 2);
      ctx.rotate((dir * Math.PI) / 4);
      drawPlank(ctx, -s * 0.72, -4.5, s * 1.44, 9, dir === 1 ? 17 : 23);
      ctx.restore();
    }
    ctx.restore();
    // Frame.
    drawPlank(ctx, x, y, s, b, 31);
    drawPlank(ctx, x, y + s - b, s, b, 37);
    drawPlank(ctx, x, y + b - 1, b, s - 2 * b + 2, 41);
    drawPlank(ctx, x + s - b, y + b - 1, b, s - 2 * b + 2, 43);
    for (const [nx, ny] of [
      [x + 5, y + 5],
      [x + s - 5, y + 5],
      [x + 5, y + s - 5],
      [x + s - 5, y + s - 5],
    ] as const) {
      nail(ctx, nx, ny);
    }
    roundRect(ctx, x, y, s, s, 4);
    ctx.strokeStyle = COLORS.woodDark;
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}

export function bumperTexture(scene: Phaser.Scene): TexRef {
  const w = CATALOG.bumper.width;
  const h = CATALOG.bumper.height;
  return makeTexture(scene, 'rr-bumper', w + PAD * 2, h + PAD * 2, (ctx) => {
    const x = PAD;
    const y = PAD;
    // Base plate.
    roundRect(ctx, x + 2, y + h - 7, w - 4, 7, 2.5);
    const bg = ctx.createLinearGradient(0, y + h - 7, 0, y + h);
    bg.addColorStop(0, '#4A5466');
    bg.addColorStop(1, '#232A36');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = COLORS.rubberDark;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Coil spring.
    ctx.strokeStyle = '#E5EBF2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const sy0 = y + h - 7;
    const sy1 = y + 10;
    const coils = 4;
    for (let i = 0; i <= coils * 2; i++) {
      const t = i / (coils * 2);
      const sx = i % 2 === 0 ? x + w * 0.3 : x + w * 0.7;
      const sy = sy0 + (sy1 - sy0) * t;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(40, 48, 60, 0.8)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    // Red cap.
    ctx.beginPath();
    ctx.moveTo(x + 3, y + 11);
    ctx.quadraticCurveTo(x + 3, y, x + w / 2, y);
    ctx.quadraticCurveTo(x + w - 3, y, x + w - 3, y + 11);
    ctx.closePath();
    const cg = ctx.createLinearGradient(0, y, 0, y + 11);
    cg.addColorStop(0, '#FF8A8A');
    cg.addColorStop(0.45, COLORS.red);
    cg.addColorStop(1, '#B51F2A');
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.strokeStyle = COLORS.redDark;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x + w * 0.38, y + 3.6, w * 0.16, 1.6, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fill();
  });
}

export function fanHousingTexture(scene: Phaser.Scene): TexRef {
  const s = CATALOG.fan.width;
  return makeTexture(scene, 'rr-fan', s + PAD * 2, s + PAD * 2, (ctx) => {
    const x = PAD;
    const y = PAD;
    roundRect(ctx, x + 2, y + 3, s, s, 9);
    ctx.fillStyle = 'rgba(8, 24, 60, 0.3)';
    ctx.fill();
    roundRect(ctx, x, y, s, s, 9);
    const g = ctx.createLinearGradient(0, y, 0, y + s);
    g.addColorStop(0, '#FF6B70');
    g.addColorStop(0.5, '#E3333D');
    g.addColorStop(1, '#AF1D27');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = COLORS.redDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Outlet lip on the blowing side (+x).
    roundRect(ctx, x + s - 5, y + 10, 6, s - 20, 2);
    ctx.fillStyle = '#8E1820';
    ctx.fill();
    // Inner well.
    const cx = x + s / 2;
    const cy = y + s / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    const wg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 22);
    wg.addColorStop(0, '#1F3E6A');
    wg.addColorStop(1, '#0C1B33');
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#D9E2EC';
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = COLORS.steelDark;
    ctx.stroke();
    for (const [bx, by] of [
      [x + 6, y + 6],
      [x + s - 6, y + 6],
      [x + 6, y + s - 6],
      [x + s - 6, y + s - 6],
    ] as const) {
      bolt(ctx, bx, by, 2.4);
    }
  });
}

export function fanBladesTexture(scene: Phaser.Scene): TexRef {
  const s = 44;
  return makeTexture(scene, 'rr-fan-blades', s, s, (ctx) => {
    const c = s / 2;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(2, -3);
      ctx.bezierCurveTo(8, -12, 18, -10, 19, -2);
      ctx.bezierCurveTo(16, 4, 8, 4, 2, 3);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, -10, 0, 4);
      g.addColorStop(0, '#9FE0FF');
      g.addColorStop(1, '#2C86CF');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#0E3B66';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }
    bolt(ctx, c, c, 5);
  });
}

export function gearTexture(scene: Phaser.Scene): TexRef {
  const R = GEAR_RADIUS;
  const size = R * 2 + PAD * 2;
  return makeTexture(scene, 'rr-gear', size, size, (ctx) => {
    const c = size / 2;
    const teeth = 12;
    const inner = R - 7;
    const drawGearPath = (dx: number, dy: number) => {
      ctx.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a0 = (i / teeth) * Math.PI * 2;
        const step = (Math.PI * 2) / teeth;
        const pts: [number, number][] = [
          [inner, a0],
          [R, a0 + step * 0.16],
          [R, a0 + step * 0.5],
          [inner, a0 + step * 0.66],
        ];
        pts.forEach(([r, a], k) => {
          const px = c + dx + Math.cos(a) * r;
          const py = c + dy + Math.sin(a) * r;
          if (i === 0 && k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.arc(c + dx, c + dy, inner, a0 + step * 0.66, a0 + step, false);
      }
      ctx.closePath();
    };
    drawGearPath(1.5, 2.5);
    ctx.fillStyle = 'rgba(8, 24, 60, 0.3)';
    ctx.fill();
    drawGearPath(0, 0);
    const g = ctx.createRadialGradient(c - 10, c - 12, 4, c, c, R);
    g.addColorStop(0, '#FFD27A');
    g.addColorStop(0.55, '#FFA21F');
    g.addColorStop(1, '#DB6E0A');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#6E3205';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Inner ring.
    ctx.beginPath();
    ctx.arc(c, c, inner - 7, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(150, 70, 5, 0.65)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Spoke holes.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(c + Math.cos(a) * 17, c + Math.sin(a) * 17, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(120, 52, 4, 0.75)';
      ctx.fill();
    }
    // Hub.
    ctx.beginPath();
    ctx.arc(c, c, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#3A2A1E';
    ctx.fill();
    ctx.strokeStyle = '#1C120A';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    bolt(ctx, c, c, 4.5);
    // Rim highlight.
    ctx.beginPath();
    ctx.arc(c, c, inner - 2, Math.PI * 1.05, Math.PI * 1.55);
    ctx.strokeStyle = 'rgba(255, 245, 210, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  });
}

export function conveyorTexture(scene: Phaser.Scene, length: number): TexRef {
  const h = CATALOG.conveyor.height;
  return makeTexture(scene, `rr-conveyor-${length}`, length + PAD * 2, h + PAD * 2, (ctx) => {
    const x = PAD;
    const y = PAD;
    roundRect(ctx, x + 1.5, y + 2.5, length, h, h / 2);
    ctx.fillStyle = 'rgba(8, 24, 60, 0.3)';
    ctx.fill();
    roundRect(ctx, x, y, length, h, h / 2);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#4B5363');
    g.addColorStop(0.2, COLORS.rubber);
    g.addColorStop(0.8, '#1F232C');
    g.addColorStop(1, '#3A4150');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = COLORS.rubberDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Inner frame.
    roundRect(ctx, x + h / 2, y + 5, length - h, h - 10, 3);
    ctx.fillStyle = '#56607280';
    ctx.fill();
    ctx.strokeStyle = 'rgba(10, 12, 18, 0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Rollers.
    const rollers = Math.max(2, Math.round(length / 55));
    for (let i = 0; i <= rollers; i++) {
      const rx = x + h / 2 + ((length - h) * i) / rollers;
      bolt(ctx, rx, y + h / 2, i === 0 || i === rollers ? 6.5 : 4);
      ctx.beginPath();
      ctx.arc(rx, y + h / 2, 1.6, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.steelDark;
      ctx.fill();
    }
  });
}

export function magnetTexture(scene: Phaser.Scene): TexRef {
  const w = CATALOG.magnet.width;
  const h = CATALOG.magnet.height;
  return makeTexture(scene, 'rr-magnet', w + PAD * 2, h + PAD * 2, (ctx) => {
    const x = PAD;
    const y = PAD;
    const leg = 15;
    const tip = 9;
    const cx = x + w / 2;
    const outerR = w / 2;
    const innerR = outerR - leg;
    const arcY = y + outerR;
    const shape = (dx: number, dy: number) => {
      ctx.beginPath();
      ctx.moveTo(x + dx, y + h + dy);
      ctx.lineTo(x + dx, arcY + dy);
      ctx.arc(cx + dx, arcY + dy, outerR, Math.PI, 0, false);
      ctx.lineTo(x + w + dx, y + h + dy);
      ctx.lineTo(x + w - leg + dx, y + h + dy);
      ctx.lineTo(x + w - leg + dx, arcY + dy);
      ctx.arc(cx + dx, arcY + dy, innerR, 0, Math.PI, true);
      ctx.lineTo(x + leg + dx, y + h + dy);
      ctx.closePath();
    };
    shape(1.5, 2.5);
    ctx.fillStyle = 'rgba(8, 24, 60, 0.3)';
    ctx.fill();
    shape(0, 0);
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#B81C27');
    g.addColorStop(0.3, '#FF5A60');
    g.addColorStop(0.7, '#E3333D');
    g.addColorStop(1, '#A3151F');
    ctx.fillStyle = g;
    ctx.fill();
    // Silver tips.
    ctx.save();
    shape(0, 0);
    ctx.clip();
    const tg = ctx.createLinearGradient(x, 0, x + w, 0);
    tg.addColorStop(0, '#9AA8BA');
    tg.addColorStop(0.2, '#FFFFFF');
    tg.addColorStop(0.35, '#B9C5D3');
    tg.addColorStop(0.65, '#B9C5D3');
    tg.addColorStop(0.8, '#FFFFFF');
    tg.addColorStop(1, '#9AA8BA');
    ctx.fillStyle = tg;
    ctx.fillRect(x, y + h - tip, w, tip);
    ctx.strokeStyle = 'rgba(40, 48, 60, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y + h - tip);
    ctx.lineTo(x + w, y + h - tip);
    ctx.stroke();
    // Highlight along the arc.
    ctx.beginPath();
    ctx.arc(cx, arcY, outerR - 4, Math.PI * 1.1, Math.PI * 1.45);
    ctx.strokeStyle = 'rgba(255, 220, 220, 0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    shape(0, 0);
    ctx.strokeStyle = '#5A0F14';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}

function basketGeometry(): { w: number; h: number; taper: number } {
  return { w: CATALOG.basket.width, h: CATALOG.basket.height, taper: 3 };
}

/** Interior shading drawn behind the ball. */
export function basketBackTexture(scene: Phaser.Scene): TexRef {
  const { w, h, taper } = basketGeometry();
  return makeTexture(scene, 'rr-basket-back', w + PAD * 2, h + PAD * 2, (ctx) => {
    const x = PAD;
    const y = PAD;
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 6);
    ctx.lineTo(x + w - 2, y + 6);
    ctx.lineTo(x + w - taper - 2, y + h);
    ctx.lineTo(x + taper + 2, y + h);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(90, 40, 0, 0.35)');
    g.addColorStop(1, 'rgba(60, 25, 0, 0.55)');
    ctx.fillStyle = g;
    ctx.fill();
    // Back mesh.
    ctx.strokeStyle = 'rgba(200, 110, 20, 0.55)';
    ctx.lineWidth = 1.5;
    for (let i = 1; i < 8; i++) {
      const bx = x + (w * i) / 8;
      ctx.beginPath();
      ctx.moveTo(bx, y + 8);
      ctx.lineTo(bx, y + h - 2);
      ctx.stroke();
    }
  });
}

/** Wire basket front (rim, wires) drawn in front of the ball. */
export function basketFrontTexture(scene: Phaser.Scene): TexRef {
  const { w, h, taper } = basketGeometry();
  return makeTexture(scene, 'rr-basket-front', w + PAD * 2, h + PAD * 2, (ctx) => {
    const x = PAD;
    const y = PAD;
    const wire = (x1: number, y1: number, x2: number, y2: number, width: number) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = '#6E3205';
      ctx.lineWidth = width + 2;
      ctx.stroke();
      ctx.strokeStyle = COLORS.orange;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    const leftAt = (t: number) => x + BASKET_WALL / 2 + taper * t;
    const rightAt = (t: number) => x + w - BASKET_WALL / 2 - taper * t;
    // Horizontal wires.
    for (const t of [0.4, 0.7]) {
      const yy = y + 8 + (h - 12) * t;
      wire(leftAt(t), yy, rightAt(t), yy, 2.6);
    }
    // Vertical wires.
    const n = 6;
    for (let i = 1; i < n; i++) {
      const fx = i / n;
      const topX = leftAt(0) + (rightAt(0) - leftAt(0)) * fx;
      const botX = leftAt(1) + (rightAt(1) - leftAt(1)) * fx;
      wire(topX, y + 8, botX, y + h - 4, 2.6);
    }
    // Side walls.
    wire(leftAt(0), y + 4, leftAt(1), y + h - 3, 5);
    wire(rightAt(0), y + 4, rightAt(1), y + h - 3, 5);
    // Bottom bar.
    wire(leftAt(1), y + h - 3.5, rightAt(1), y + h - 3.5, 5);
    // Rim.
    roundRect(ctx, x, y, w, 9, 4.5);
    const rg = ctx.createLinearGradient(0, y, 0, y + 9);
    rg.addColorStop(0, '#FFD27A');
    rg.addColorStop(0.5, COLORS.orange);
    rg.addColorStop(1, '#D97A0A');
    ctx.fillStyle = rg;
    ctx.fill();
    ctx.strokeStyle = '#6E3205';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 250, 220, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 5, y + 2.2);
    ctx.lineTo(x + w - 5, y + 2.2);
    ctx.stroke();
  });
}

/**
 * Ball body: radially symmetric (no seam) so it can be rotated freely to
 * squash along an impact normal without the spin showing a jump.
 */
export function ballTexture(scene: Phaser.Scene): TexRef {
  const r = BALL_RADIUS;
  const size = r * 2 + PAD * 2;
  return makeTexture(scene, 'rr-ball-body', size, size, (ctx) => {
    const c = size / 2;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(c - 5, c - 6, 2, c, c, r);
    g.addColorStop(0, '#FF8C8C');
    g.addColorStop(0.5, '#E8222E');
    g.addColorStop(1, '#8F0D16');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#4A060C';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}

/** Spinning seam drawn over the ball body so rotation is visible. */
export function ballSeamTexture(scene: Phaser.Scene): TexRef {
  const r = BALL_RADIUS;
  const size = r * 2 + PAD * 2;
  return makeTexture(scene, 'rr-ball-seam', size, size, (ctx) => {
    const c = size / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, r - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(c, c, r * 0.42, r * 1.05, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(120, 8, 16, 0.3)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  });
}

/** Non-rotating gloss on top of the ball. */
export function ballGlossTexture(scene: Phaser.Scene): TexRef {
  const r = BALL_RADIUS;
  const size = r * 2 + PAD * 2;
  return makeTexture(scene, 'rr-ball-gloss', size, size, (ctx) => {
    const c = size / 2;
    ctx.beginPath();
    ctx.ellipse(c - 5, c - 7, 6.5, 4, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(c + 6, c + 7, 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fill();
  });
}

export function glowTexture(scene: Phaser.Scene): TexRef {
  const s = 128;
  return makeTexture(scene, 'rr-glow', s, s, (ctx) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.35, 'rgba(255, 255, 255, 0.45)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

export function sparkleTexture(scene: Phaser.Scene): TexRef {
  const s = 24;
  return makeTexture(scene, 'rr-sparkle', s, s, (ctx) => {
    const c = s / 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? c - 1 : 3;
      const px = c + Math.cos(a) * r;
      const py = c + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  });
}

export function startMarkerTexture(scene: Phaser.Scene): TexRef {
  const s = 64;
  return makeTexture(scene, 'rr-start', s, s, (ctx) => {
    const c = s / 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(c, c, BALL_RADIUS + 7, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}
