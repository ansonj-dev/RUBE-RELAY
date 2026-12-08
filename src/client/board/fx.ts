/**
 * Lightweight visual effects: a fixed-size pool of Images (all frames of the
 * shared atlas, so they batch) reused for dust puffs, stars and confetti.
 * Visual only: nothing here reads or writes simulation state. Randomness uses
 * Math.random on purpose (the deterministic engine is untouched).
 */
import * as Phaser from 'phaser';
import { RES, confettiTexture, dotTexture, sparkleTexture, type TexRef } from './textures.ts';

export const FX_CAP = 140;

type Particle = {
  img: Phaser.GameObjects.Image;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  gravity: number;
  drag: number;
  spin: number;
  s0: number;
  s1: number;
  a0: number;
  /** Confetti flutter: scaleY oscillates. */
  flutter: number;
};

export type SpawnOptions = {
  tex: 'dot' | 'star' | 'confetti';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: number;
  /** Start / end scale (relative to the texture size in world units). */
  s0: number;
  s1: number;
  alpha?: number;
  gravity?: number;
  drag?: number;
  spin?: number;
  add?: boolean;
  depth: number;
};

const rand = (a: number, b: number): number => a + Math.random() * (b - a);

export class FxPool {
  private readonly scene: Phaser.Scene;
  private readonly tex: Record<SpawnOptions['tex'], TexRef>;
  private readonly pool: Particle[] = [];
  private next = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.tex = { dot: dotTexture(scene), star: sparkleTexture(scene), confetti: confettiTexture(scene) };
  }

  get activeCount(): number {
    let n = 0;
    for (const p of this.pool) if (p.active) n++;
    return n;
  }

  spawn(o: SpawnOptions): void {
    const p = this.acquire();
    const t = this.tex[o.tex];
    p.img
      .setTexture(t.key, t.frame)
      .setVisible(true)
      .setDepth(o.depth)
      .setTint(o.color)
      .setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL)
      .setRotation(rand(0, Math.PI * 2));
    p.active = true;
    p.x = o.x;
    p.y = o.y;
    p.vx = o.vx;
    p.vy = o.vy;
    p.life = 0;
    p.max = Math.max(0.05, o.life);
    p.gravity = o.gravity ?? 0;
    p.drag = o.drag ?? 0;
    p.spin = o.spin ?? 0;
    p.s0 = o.s0;
    p.s1 = o.s1;
    p.a0 = o.alpha ?? 1;
    p.flutter = o.tex === 'confetti' ? rand(8, 16) : 0;
    this.apply(p, 0);
  }

  /** Small grey-white dust puff (placement, failure). */
  dust(x: number, y: number, count: number, color = 0xe8f0ff, spread = 1): void {
    for (let i = 0; i < count; i++) {
      // Mostly sideways, slightly upward: puffs roll out from under the part.
      const side = i % 2 === 0 ? -1 : 1;
      const a = side === 1 ? -rand(0.05, 0.7) : Math.PI + rand(0.05, 0.7);
      const sp = rand(70, 140) * spread;
      this.spawn({
        tex: 'dot',
        x: x + side * rand(4, 16) * spread,
        y: y + rand(-3, 2),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.5,
        life: rand(0.4, 0.6),
        color,
        s0: rand(0.4, 0.6) * spread,
        s1: rand(0.9, 1.25) * spread,
        alpha: 0.7,
        drag: 5,
        depth: 55,
      });
    }
  }

  /** Star burst (bumper launch, success). */
  stars(x: number, y: number, count: number, colors: readonly number[], speed = 120, arc = Math.PI * 2, dir = -Math.PI / 2): void {
    for (let i = 0; i < count; i++) {
      const a = dir + (count === 1 ? 0 : (i / (count - 1) - 0.5) * arc) + rand(-0.15, 0.15);
      const sp = speed * rand(0.7, 1.2);
      this.spawn({
        tex: 'star',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.35, 0.6),
        color: colors[i % colors.length] ?? 0xffffff,
        s0: rand(0.7, 1.0),
        s1: 0.2,
        gravity: 160,
        drag: 1.5,
        spin: rand(-8, 8),
        add: true,
        depth: 70,
      });
    }
  }

  /** Confetti fountain (success). */
  confetti(x: number, y: number, count: number, colors: readonly number[]): void {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + rand(-1.05, 1.05);
      const sp = rand(170, 330);
      this.spawn({
        tex: 'confetti',
        x: x + rand(-14, 14),
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(1.0, 1.6),
        color: colors[i % colors.length] ?? 0xffffff,
        s0: rand(1.3, 1.8),
        s1: rand(1.1, 1.5),
        gravity: 380,
        drag: 1.8,
        spin: rand(-10, 10),
        depth: 70,
      });
    }
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.max) {
        this.release(p);
        continue;
      }
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      this.apply(p, dt);
    }
  }

  clear(): void {
    for (const p of this.pool) if (p.active) this.release(p);
  }

  destroy(): void {
    for (const p of this.pool) p.img.destroy();
    this.pool.length = 0;
  }

  private apply(p: Particle, dt: number): void {
    const k = p.life / p.max;
    const s = (p.s0 + (p.s1 - p.s0) * k) / RES;
    const fade = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    p.img.setPosition(p.x, p.y).setAlpha(p.a0 * fade);
    if (p.flutter > 0) p.img.setScale(s, s * Math.abs(Math.cos(p.life * p.flutter)));
    else p.img.setScale(s);
    if (p.spin !== 0) p.img.setRotation(p.img.rotation + p.spin * dt);
  }

  private acquire(): Particle {
    for (const p of this.pool) if (!p.active) return p;
    if (this.pool.length < FX_CAP) {
      const t = this.tex.dot;
      const img = this.scene.add.image(0, 0, t.key, t.frame).setVisible(false);
      const p: Particle = {
        img,
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        max: 1,
        gravity: 0,
        drag: 0,
        spin: 0,
        s0: 1,
        s1: 1,
        a0: 1,
        flutter: 0,
      };
      this.pool.push(p);
      return p;
    }
    // Pool full: recycle round-robin (oldest-ish) instead of allocating.
    const p = this.pool[this.next % this.pool.length];
    this.next++;
    if (!p) throw new Error('fx pool empty');
    return p;
  }

  private release(p: Particle): void {
    p.active = false;
    p.img.setVisible(false);
  }
}
