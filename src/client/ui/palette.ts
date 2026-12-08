/** Bottom "Build Your Machine" dock with toy part tiles. */
import { CATALOG, type Inventory, type PlaceableType } from '../../shared/blueprint.ts';
import { animateOnce, h, svgIcon } from './dom.ts';
import { ICONS } from './icons.ts';
import { PART_ART } from './parts-art.ts';

export type PaletteMode = 'play' | 'build';

export type PaletteState = {
  mode: PaletteMode;
  inventory: Inventory;
  /** Solver parts placed so far, by type (play mode). */
  placed: Partial<Record<PlaceableType, number>>;
  armed: PlaceableType | null;
  /** True while a run is in progress (editing locked). */
  locked: boolean;
};

export type PaletteCallbacks = {
  onArm: (type: PlaceableType | null) => void;
  onDrag: (type: PlaceableType, event: PointerEvent) => void;
  onBall: () => void;
};

const MAIN: readonly PlaceableType[] = ['ramp', 'lever', 'bumper', 'fan', 'gear', 'conveyor', 'magnet'];
const MORE: readonly PlaceableType[] = ['crate'];
const DRAG_THRESHOLD = 6;

type Tile = { type: PlaceableType; el: HTMLButtonElement; badge: HTMLElement };

export type Palette = {
  el: HTMLElement;
  update: (s: PaletteState) => void;
  closeMore: () => void;
  /** Shake a tile (placement rejected). */
  shake: (type: PlaceableType | null) => void;
  /** First part type the player can use right now (tray order). */
  firstAvailable: () => PlaceableType | null;
  tileFor: (type: PlaceableType) => HTMLElement | null;
};

export function createPalette(cb: PaletteCallbacks): Palette {
  let state: PaletteState = { mode: 'play', inventory: {}, placed: {}, armed: null, locked: false };
  const tiles: Tile[] = [];
  let suppressClick = false;

  const remaining = (t: PlaceableType) => (state.inventory[t] ?? 0) - (state.placed[t] ?? 0);
  const usable = (t: PlaceableType) => !state.locked && (state.mode === 'build' || remaining(t) > 0);

  function makeTile(type: PlaceableType, cls = 'rr-tile'): Tile {
    const label = CATALOG[type].label;
    const badge = h('span', { cls: 'rr-tile-badge' });
    const el = h('button', { cls, attrs: { type: 'button', 'data-part': type } }, [
      svgIcon(PART_ART[type], 'rr-tile-art'),
      h('span', { cls: 'rr-tile-name', text: label }),
      badge,
    ]);
    el.title = CATALOG[type].description;
    let start: { x: number; y: number; id: number; type: string } | null = null;
    el.addEventListener('pointerdown', (e) => {
      if (!usable(type) || e.button > 0) return;
      start = { x: e.clientX, y: e.clientY, id: e.pointerId, type: e.pointerType };
    });
    el.addEventListener('pointermove', (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      const dist = Math.hypot(dx, dy);
      if (dist < DRAG_THRESHOLD) return;
      // Touch: horizontal swipes scroll the tray; mostly-vertical drags pick up the part.
      if (start.type !== 'mouse' && Math.abs(dx) > Math.abs(dy)) {
        start = null;
        return;
      }
      start = null;
      suppressClick = true;
      window.setTimeout(() => (suppressClick = false), 400);
      cb.onDrag(type, e);
    });
    const endPointer = () => {
      start = null;
    };
    el.addEventListener('pointerup', endPointer);
    el.addEventListener('pointercancel', endPointer);
    el.addEventListener('click', () => {
      if (suppressClick) return;
      if (!usable(type)) return;
      cb.onArm(state.armed === type ? null : type);
      closeMore();
    });
    const tile = { type, el, badge };
    tiles.push(tile);
    return tile;
  }

  const head = h('div', { cls: 'rr-dock-head' }, [
    svgIcon(ICONS.wrench, 'rr-icon rr-dock-icon'),
    h('div', {}, [
      h('h2', { cls: 'rr-dock-title', text: 'Build Your Machine' }),
      h('p', { cls: 'rr-dock-help', text: 'Drag parts onto the grid to create your contraption!' }),
    ]),
  ]);
  const armedLabel = h('p', { cls: 'rr-dock-armed', attrs: { 'aria-live': 'polite' } });
  head.append(armedLabel);

  const tray = h('div', { cls: 'rr-tray', attrs: { role: 'toolbar', 'aria-label': 'Machine parts' } });
  for (const t of MAIN) tray.append(makeTile(t).el);
  // Edge fade masks only where the tray actually has more tiles to scroll to.
  const syncEdges = () => {
    const max = tray.scrollWidth - tray.clientWidth;
    tray.classList.toggle('has-left', tray.scrollLeft > 2);
    tray.classList.toggle('has-right', max - tray.scrollLeft > 2);
  };
  tray.addEventListener('scroll', syncEdges, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(syncEdges).observe(tray);

  const ballBadge = h('span', { cls: 'rr-tile-badge' });
  const ballTile = h('button', { cls: 'rr-tile', attrs: { type: 'button', 'data-part': 'ball' } }, [
    svgIcon(PART_ART.ball, 'rr-tile-art'),
    h('span', { cls: 'rr-tile-name', text: 'Ball' }),
    ballBadge,
  ]);
  ballTile.addEventListener('click', () => {
    if (state.mode === 'build' && !state.locked) cb.onBall();
  });
  tray.append(ballTile);

  const moreBadge = h('span', { cls: 'rr-tile-badge' });
  const moreTile = h('button', {
    cls: 'rr-tile rr-tile--more',
    attrs: { type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-label': 'More parts' },
  }, [svgIcon(PART_ART.more, 'rr-tile-art'), h('span', { cls: 'rr-tile-name', text: 'More' }), moreBadge]);
  const morePop = h('div', { cls: 'rr-popover rr-more-pop', attrs: { role: 'group', 'aria-label': 'More parts' } });
  morePop.hidden = true;
  for (const t of MORE) morePop.append(makeTile(t, 'rr-tile rr-tile--small').el);
  const moreWrap = h('div', { cls: 'rr-more-wrap' }, [moreTile]);
  tray.append(moreWrap);

  function closeMore() {
    morePop.hidden = true;
    moreTile.setAttribute('aria-expanded', 'false');
  }
  moreTile.addEventListener('click', () => {
    const open = morePop.hidden;
    morePop.hidden = !open;
    moreTile.setAttribute('aria-expanded', String(open));
    if (open) {
      const r = moreTile.getBoundingClientRect();
      morePop.style.left = `${Math.max(8, Math.min(window.innerWidth - 180, r.left + r.width / 2 - 80))}px`;
      morePop.style.top = `${r.top - 8}px`;
      morePop.querySelector<HTMLElement>('button:not([disabled])')?.focus();
    }
  });
  document.addEventListener('pointerdown', (e) => {
    if (morePop.hidden) return;
    const t = e.target;
    if (t instanceof Node && (morePop.contains(t) || moreTile.contains(t))) return;
    closeMore();
  });
  morePop.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      closeMore();
      moreTile.focus();
    }
  });

  const el = h('section', { cls: 'rr-dock rr-panel', attrs: { 'aria-label': 'Build your machine' } }, [head, tray, morePop]);

  let rendered = false;
  function update(s: PaletteState) {
    state = s;
    for (const t of tiles) {
      const prevBadge = t.badge.textContent;
      const inv = s.inventory[t.type] ?? 0;
      const left = remaining(t.type);
      const enabled = usable(t.type);
      t.el.disabled = !enabled;
      t.el.classList.toggle('is-armed', s.armed === t.type);
      t.el.setAttribute('aria-pressed', String(s.armed === t.type));
      const name = CATALOG[t.type].label;
      if (s.mode === 'play') {
        t.badge.hidden = false;
        t.badge.textContent = inv > 0 ? `${Math.max(0, left)}` : '0';
        t.badge.classList.toggle('is-empty', left <= 0);
        if (rendered && prevBadge !== t.badge.textContent) {
          animateOnce(t.badge, [{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 340, easing: 'cubic-bezier(.3,1.6,.5,1)' });
        }
        t.el.setAttribute(
          'aria-label',
          inv > 0 ? `${name}, ${Math.max(0, left)} of ${inv} left` : `${name}, not available in this challenge`
        );
      } else {
        t.badge.hidden = true;
        t.el.setAttribute('aria-label', `${name}, add to machine`);
      }
    }
    // Ball: fixed in play mode; selects the ball in build mode.
    ballTile.disabled = s.mode === 'play' || s.locked;
    ballBadge.hidden = s.mode !== 'play';
    ballBadge.textContent = 'Fixed';
    ballBadge.classList.add('is-fixed');
    ballTile.title = s.mode === 'play' ? 'Fixed start — the ball is part of the challenge' : 'Select the ball to move it';
    ballTile.setAttribute(
      'aria-label',
      s.mode === 'play' ? 'Ball, fixed start' : 'Ball, select the start ball'
    );
    const moreLeft = MORE.reduce((n, t) => n + Math.max(0, remaining(t)), 0);
    moreBadge.hidden = s.mode !== 'play' || moreLeft === 0;
    moreBadge.textContent = String(moreLeft);
    moreTile.disabled = s.locked;
    moreTile.classList.toggle('is-armed', s.armed !== null && MORE.includes(s.armed));
    armedLabel.textContent = s.armed
      ? `Selected: ${CATALOG[s.armed].label} — tap the grid to place it`
      : s.locked
        ? 'Parts are locked during a run. Press Reset to edit.'
        : '';
    rendered = true;
  }

  function tileFor(type: PlaceableType): HTMLElement | null {
    if (MORE.includes(type)) return moreTile;
    return tiles.find((t) => t.type === type)?.el ?? null;
  }

  function shake(type: PlaceableType | null) {
    const el = type ? tileFor(type) : null;
    if (!el) return;
    animateOnce(el, [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px) rotate(-2deg)' }, { transform: 'translateX(5px) rotate(2deg)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 360, easing: 'ease-out' });
  }

  function firstAvailable(): PlaceableType | null {
    for (const t of [...MAIN, ...MORE]) if (usable(t)) return t;
    return null;
  }

  return { el, update, closeMore, shake, firstAvailable, tileFor };
}
