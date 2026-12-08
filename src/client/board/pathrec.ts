/**
 * Ball path recorder for the "ghost path" (visual only, no Phaser import so it
 * can be unit tested under node).
 *
 * Points are added once per rendered frame from sim snapshots. A point is kept
 * only when it is at least `spacing` world units from the last kept point.
 * When the cap is reached, every other interior point is dropped and the
 * spacing doubles, so long runs keep their whole route at a coarser
 * resolution instead of losing the start or the end.
 */
export type PathPoint = { x: number; y: number };

export const PATH_MIN_SPACING = 6;
export const PATH_MAX_POINTS = 600;

export class PathRecorder {
  private pts: PathPoint[] = [];
  private spacing: number;
  private readonly baseSpacing: number;
  private readonly cap: number;

  constructor(spacing = PATH_MIN_SPACING, cap = PATH_MAX_POINTS) {
    this.baseSpacing = Math.max(0.001, spacing);
    this.spacing = this.baseSpacing;
    this.cap = Math.max(4, Math.floor(cap));
  }

  reset(): void {
    this.pts = [];
    this.spacing = this.baseSpacing;
  }

  get length(): number {
    return this.pts.length;
  }

  /** Record a position; returns true if it was kept. Non-finite input is ignored. */
  add(x: number, y: number): boolean {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const last = this.pts[this.pts.length - 1];
    if (last && Math.hypot(x - last.x, y - last.y) < this.spacing) return false;
    this.pts.push({ x, y });
    if (this.pts.length >= this.cap) this.thin();
    return true;
  }

  /**
   * Final position: always kept (replaces the last point if it is closer than
   * the spacing) so the end marker sits exactly where the ball stopped.
   */
  finish(x: number, y: number): PathPoint[] {
    if (Number.isFinite(x) && Number.isFinite(y)) {
      const last = this.pts[this.pts.length - 1];
      if (last && this.pts.length > 1 && Math.hypot(x - last.x, y - last.y) < this.spacing) this.pts.pop();
      if (!last || last.x !== x || last.y !== y) this.pts.push({ x, y });
    }
    return this.points();
  }

  points(): PathPoint[] {
    return this.pts.map((p) => ({ x: p.x, y: p.y }));
  }

  private thin(): void {
    const n = this.pts.length;
    const out: PathPoint[] = [];
    for (let i = 0; i < n; i++) {
      const p = this.pts[i];
      if (p && (i % 2 === 0 || i === n - 1)) out.push(p);
    }
    this.pts = out;
    this.spacing *= 2;
  }
}
