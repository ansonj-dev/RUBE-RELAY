/**
 * Deterministic Canvas2D preview of a blueprint (cards, drafts, fake boards).
 * Geometry comes from CATALOG so previews match the real board footprint.
 */
import {
  CATALOG,
  FLOOR_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  componentLength,
  type BlueprintComponent,
  type MachineBlueprint,
} from '../../shared/blueprint.ts';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawPart(ctx: CanvasRenderingContext2D, c: BlueprintComponent, highlight: boolean): void {
  const entry = CATALOG[c.type];
  const len = componentLength(c);
  const w = entry.length ? len : entry.width;
  const hh = entry.height;
  ctx.save();
  ctx.translate(c.x * WORLD_WIDTH, c.y * WORLD_HEIGHT);
  ctx.rotate((c.rotation * Math.PI) / 180);
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  if (highlight) {
    ctx.shadowColor = 'rgba(72,228,210,0.9)';
    ctx.shadowBlur = 18;
  }
  switch (c.type) {
    case 'ramp':
    case 'lever': {
      roundRect(ctx, -w / 2, -hh / 2, w, hh, hh / 2);
      ctx.fillStyle = '#d98b38';
      ctx.fill();
      ctx.strokeStyle = '#7a4317';
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#f3bd6a';
      ctx.fillRect(-w / 2 + 6, -hh / 2 + 3, w - 12, 3);
      if (c.type === 'lever') {
        ctx.fillStyle = '#c8d3e3';
        ctx.strokeStyle = '#3b4a63';
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'bumper': {
      ctx.fillStyle = '#6f7f99';
      ctx.fillRect(-w / 2, 2, w, hh / 2 - 2);
      roundRect(ctx, -w / 2, -hh / 2, w, hh / 2 + 4, 8);
      ctx.fillStyle = '#f0444d';
      ctx.fill();
      ctx.strokeStyle = '#7d1018';
      ctx.stroke();
      break;
    }
    case 'fan': {
      roundRect(ctx, -w / 2, -hh / 2, w, hh, 10);
      ctx.fillStyle = '#e33f48';
      ctx.fill();
      ctx.strokeStyle = '#7d1018';
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = '#bfe4ff';
      ctx.fill();
      ctx.fillStyle = '#3f8fd6';
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.ellipse(w * 0.15, 0, w * 0.15, w * 0.07, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'gear': {
      const r = w / 2;
      ctx.fillStyle = '#ffa21f';
      ctx.strokeStyle = '#9a4d00';
      ctx.beginPath();
      const teeth = 10;
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i / (teeth * 2)) * Math.PI * 2;
        const rad = i % 2 === 0 ? r : r * 0.8;
        ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = '#5b3a12';
      ctx.fill();
      break;
    }
    case 'conveyor': {
      roundRect(ctx, -w / 2, -hh / 2, w, hh, hh / 2);
      ctx.fillStyle = '#3a4660';
      ctx.fill();
      ctx.strokeStyle = '#1a2234';
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#c8d3e3';
      const n = Math.max(2, Math.round(w / 40));
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + hh / 2 + (i * (w - hh)) / (n - 1);
        ctx.beginPath();
        ctx.arc(x, 0, hh * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'magnet': {
      ctx.strokeStyle = '#e8363f';
      ctx.lineWidth = w * 0.3;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.32, Math.PI, 0);
      ctx.lineTo(w * 0.32, hh / 2);
      ctx.moveTo(-w * 0.32, 0);
      ctx.lineTo(-w * 0.32, hh / 2);
      ctx.stroke();
      ctx.fillStyle = '#d9e2ee';
      ctx.fillRect(-w * 0.47, hh / 2 - 10, w * 0.3, 10);
      ctx.fillRect(w * 0.17, hh / 2 - 10, w * 0.3, 10);
      break;
    }
    case 'basket': {
      ctx.beginPath();
      ctx.moveTo(-w / 2, -hh / 2);
      ctx.lineTo(w / 2, -hh / 2);
      ctx.lineTo(w * 0.38, hh / 2);
      ctx.lineTo(-w * 0.38, hh / 2);
      ctx.closePath();
      ctx.fillStyle = '#ff9d1f';
      ctx.fill();
      ctx.strokeStyle = '#9a4d00';
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2;
      for (let i = 1; i < 5; i++) {
        const t = i / 5;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + w * t, -hh / 2);
        ctx.lineTo(-w * 0.38 + w * 0.76 * t, hh / 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-w * 0.45, 0);
      ctx.lineTo(w * 0.45, 0);
      ctx.stroke();
      break;
    }
    case 'crate': {
      roundRect(ctx, -w / 2, -hh / 2, w, hh, 5);
      ctx.fillStyle = '#d98b38';
      ctx.fill();
      ctx.strokeStyle = '#7a4317';
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#a9611f';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 8, -hh / 2 + 8);
      ctx.lineTo(w / 2 - 8, hh / 2 - 8);
      ctx.moveTo(w / 2 - 8, -hh / 2 + 8);
      ctx.lineTo(-w / 2 + 8, hh / 2 - 8);
      ctx.stroke();
      break;
    }
    case 'ball': {
      const r = w / 2;
      const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
      g.addColorStop(0, '#ff9aa0');
      g.addColorStop(0.4, '#f0444d');
      g.addColorStop(1, '#9c0f1a');
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#5a0008';
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

export type DrawOptions = {
  /** Extra solver parts to draw on top. */
  extra?: readonly BlueprintComponent[];
  /** Component id to glow. */
  highlightId?: string | null;
  /** Draw grid lines (default true). */
  grid?: boolean;
};

/** Draws the blueprint letterboxed into the canvas' current pixel size. */
export function drawBlueprint(canvas: HTMLCanvasElement, bp: MachineBlueprint, opts: DrawOptions = {}): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1a7ccc');
  bg.addColorStop(1, '#105da8');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const scale = Math.min(W / WORLD_WIDTH, H / WORLD_HEIGHT);
  const ox = (W - WORLD_WIDTH * scale) / 2;
  const oy = (H - WORLD_HEIGHT * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  if (opts.grid !== false) {
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1 / scale;
    ctx.beginPath();
    for (let x = 0; x <= WORLD_WIDTH; x += 50) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_HEIGHT);
    }
    for (let y = 0; y <= WORLD_HEIGHT; y += 50) {
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#3c5578';
  ctx.fillRect(0, FLOOR_Y, WORLD_WIDTH, WORLD_HEIGHT - FLOOR_Y);
  ctx.fillStyle = '#8fb0d8';
  ctx.fillRect(0, FLOOR_Y, WORLD_WIDTH, 2);
  const all = [...bp.components, ...(opts.extra ?? [])];
  // Ball last so it is never hidden.
  const ordered = [...all.filter((c) => c.type !== 'ball'), ...all.filter((c) => c.type === 'ball')];
  for (const c of ordered) drawPart(ctx, c, c.id === opts.highlightId);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** Creates a HiDPI canvas of the given CSS size with the blueprint drawn. */
export function createThumbnail(bp: MachineBlueprint, cssW: number, cssH: number, label: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.className = 'rr-thumb';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  drawBlueprint(canvas, bp, { grid: true });
  return canvas;
}
