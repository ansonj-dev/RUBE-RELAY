/**
 * Ghost path layer (visual only): the ball route of the last finished run and
 * the best successful run of this board load, drawn as faint dashed trails in
 * world coordinates (the zoomed main camera maps them like everything else).
 *
 * Two Graphics objects sit at DEPTH.ghostPath, above the background grid and
 * below every part. They are never interactive, so pointer hit-testing is
 * unaffected. Geometry is redrawn only when a path changes; fades are done
 * with the object alpha.
 */
import type * as Phaser from 'phaser';
import { BALL_RADIUS, WORLD_HEIGHT, WORLD_WIDTH } from '../../shared/blueprint.ts';
import type { SimResult } from '../../shared/sim/types.ts';
import type { PathPoint } from './pathrec.ts';
import { DEPTH } from './render.ts';

/** mark: where to draw the end marker (defaults to the last point; success uses the basket rim). */
export type RunPath = { points: PathPoint[]; result: SimResult; elapsedMs: number; mark?: PathPoint };

/** Layer alpha after a run / while editing, and while a new run plays. */
const LAST_ALPHA = 0.45;
const LAST_ALPHA_RUNNING = 0.18;
/** Higher than the ~0.35 brief: gold over the blueprint blue turns olive below ~0.5. */
const BEST_ALPHA = 0.55;
/** End markers read at a glance: brighter than their trail (multiplier on the last-run alpha). */
const MARK_BOOST = 1.6;
const FADE_MS = 250;

const LAST_COLOR = 0xdcfbff;
const SHADOW_COLOR = 0x06305a;
const FAIL_COLOR = 0xff6a3d;
const OK_COLOR = 0x5cf08c;
const BEST_COLOR = 0xffd23f;
const DOT_EVERY = 6;

export type GhostFrame = { on: boolean; running: boolean; reduced: boolean };

export class GhostPathLayer {
  private readonly bestG: Phaser.GameObjects.Graphics;
  private readonly lastG: Phaser.GameObjects.Graphics;
  private readonly markG: Phaser.GameObjects.Graphics;
  private last: RunPath | null = null;
  private best: RunPath | null = null;
  private lastA = 0;
  private bestA = 0;
  private dirty = true;

  constructor(scene: Phaser.Scene) {
    this.bestG = scene.add.graphics().setDepth(DEPTH.ghostPath).setAlpha(0).setVisible(false);
    this.lastG = scene.add.graphics().setDepth(DEPTH.ghostPath + 0.5).setAlpha(0).setVisible(false);
    this.markG = scene.add.graphics().setDepth(DEPTH.ghostPath + 0.6).setAlpha(0).setVisible(false);
  }

  /** Replace both paths. `fadeIn` restarts the last-run fade from 0. */
  setPaths(last: RunPath | null, best: RunPath | null, fadeIn: boolean): void {
    if (last !== this.last && fadeIn) this.lastA = 0;
    if (best !== this.best && fadeIn) this.bestA = 0;
    this.last = last;
    this.best = best;
    this.dirty = true;
  }

  /** Hide immediately (used by setGhostPath(false) and load()). */
  hideNow(): void {
    this.lastA = 0;
    this.bestA = 0;
    this.apply();
  }

  update(dtMs: number, f: GhostFrame): void {
    if (this.dirty) {
      this.dirty = false;
      this.redraw();
    }
    const showBest = f.on && this.best !== null && this.best !== this.last;
    const lastTarget = f.on && this.last ? (f.running ? LAST_ALPHA_RUNNING : LAST_ALPHA) : 0;
    const bestTarget = showBest ? BEST_ALPHA : 0;
    if (!f.on) {
      this.lastA = 0;
      this.bestA = 0;
    } else if (f.reduced) {
      this.lastA = lastTarget;
      this.bestA = bestTarget;
    } else {
      this.lastA = approach(this.lastA, lastTarget, (LAST_ALPHA * dtMs) / FADE_MS);
      this.bestA = approach(this.bestA, bestTarget, (BEST_ALPHA * dtMs) / FADE_MS);
    }
    this.apply();
  }

  destroy(): void {
    this.bestG.destroy();
    this.lastG.destroy();
    this.markG.destroy();
    this.last = null;
    this.best = null;
  }

  private apply(): void {
    this.lastG.setAlpha(this.lastA).setVisible(this.lastA > 0.001);
    this.markG.setAlpha(Math.min(1, this.lastA * MARK_BOOST)).setVisible(this.lastA > 0.001);
    this.bestG.setAlpha(this.bestA).setVisible(this.bestA > 0.001);
  }

  private redraw(): void {
    const lg = this.lastG;
    const bg = this.bestG;
    const mg = this.markG;
    lg.clear();
    bg.clear();
    mg.clear();
    const best = this.best;
    if (best && best.points.length > 1) {
      dashed(bg, best.points, 2.5, BEST_COLOR, 1, 7, 6);
      const end = best.points[best.points.length - 1];
      if (end) {
        bg.fillStyle(BEST_COLOR, 1);
        bg.fillCircle(end.x, end.y, 4.5);
      }
    }
    const last = this.last;
    if (!last || last.points.length === 0) return;
    const pts = last.points;
    if (pts.length > 1) {
      dashed(lg, pts, 5.5, SHADOW_COLOR, 0.35, 11, 7);
      dashed(lg, pts, 2.5, LAST_COLOR, 1, 11, 7);
      for (let i = DOT_EVERY; i < pts.length - 2; i += DOT_EVERY) {
        const p = pts[i];
        if (!p) continue;
        lg.fillStyle(SHADOW_COLOR, 0.35);
        lg.fillCircle(p.x, p.y, 4.2);
        lg.fillStyle(0xffffff, 1);
        lg.fillCircle(p.x, p.y, 2.6);
      }
    }
    const end = last.mark ?? pts[pts.length - 1];
    if (!end) return;
    const r = BALL_RADIUS;
    const x = Math.max(r + 2, Math.min(WORLD_WIDTH - r - 2, end.x));
    const y = Math.max(r + 2, Math.min(WORLD_HEIGHT - r - 2, end.y));
    const ok = last.result === 'success';
    const color = ok ? OK_COLOR : FAIL_COLOR;
    mg.lineStyle(6, SHADOW_COLOR, 0.35);
    mg.strokeCircle(x, y, r);
    mg.fillStyle(color, ok ? 0.18 : 0.22);
    mg.fillCircle(x, y, r);
    mg.lineStyle(2.5, color, 1);
    mg.strokeCircle(x, y, r);
    if (ok) {
      // Check mark inside a green ring.
      mg.lineStyle(3, OK_COLOR, 1);
      mg.lineBetween(x - 6.5, y + 0.5, x - 2, y + 5.5);
      mg.lineBetween(x - 2, y + 5.5, x + 7, y - 5);
    } else {
      // Small ✕.
      mg.lineStyle(3, color, 1);
      const s = 5;
      mg.lineBetween(x - s, y - s, x + s, y + s);
      mg.lineBetween(x - s, y + s, x + s, y - s);
    }
  }
}

function approach(v: number, target: number, step: number): number {
  if (v < target) return Math.min(target, v + step);
  if (v > target) return Math.max(target, v - step);
  return v;
}

/** Dashed polyline; the dash pattern continues across vertices. */
function dashed(
  g: Phaser.GameObjects.Graphics,
  pts: PathPoint[],
  width: number,
  color: number,
  alpha: number,
  dash: number,
  gap: number
): void {
  g.lineStyle(width, color, alpha);
  let on = true;
  let left = dash;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (!a || !b) continue;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len <= 0) continue;
    const ux = (b.x - a.x) / len;
    const uy = (b.y - a.y) / len;
    let pos = 0;
    while (pos < len) {
      const step = Math.min(left, len - pos);
      if (on) g.lineBetween(a.x + ux * pos, a.y + uy * pos, a.x + ux * (pos + step), a.y + uy * (pos + step));
      pos += step;
      left -= step;
      if (left <= 1e-6) {
        on = !on;
        left = on ? dash : gap;
      }
    }
  }
}
