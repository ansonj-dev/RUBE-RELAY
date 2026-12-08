/**
 * First-time coach-mark tour. A spotlight ring (rounded hole, dimmed
 * surroundings) plus a speech-bubble card. The layer never takes pointer
 * events except on the card itself, so the board, palette and controls stay
 * fully interactive while the player follows the steps.
 */
import { button, h, motionOk } from './dom.ts';

export type TourEvent =
  | { type: 'arm'; part: string | null }
  | { type: 'parts'; count: number }
  | { type: 'run'; state: 'editing' | 'running' | 'finished' };

export type TourTargets = {
  board: () => HTMLElement | null;
  /** The palette tile for the first usable part, plus its label. */
  firstTile: () => { el: HTMLElement; label: string } | null;
  selTools: () => HTMLElement | null;
  controls: () => HTMLElement | null;
  run: () => HTMLElement | null;
  reset: () => HTMLElement | null;
};

export type Tour = {
  start: () => void;
  stop: () => void;
  active: () => boolean;
  notify: (e: TourEvent) => void;
  /** Hide while another tab is showing; resume when back on Play. */
  setSuspended: (s: boolean) => void;
};

type Step = {
  title: string;
  text: () => string;
  target: () => HTMLElement | null;
  /** Primary button label; null hides it. */
  next: string | null;
  done?: boolean;
  soft?: boolean;
};

const PAD = 6;
const TOTAL = 5;

export function createTour(o: {
  host: HTMLElement;
  targets: TourTargets;
  touch: () => boolean;
  partsCount: () => number;
  onRun: () => void;
  onFinish: (completed: boolean) => void;
}): Tour {
  const t = o.targets;
  let index = -1;
  let running = false;
  let suspended = false;
  let partsAtStep = 0;
  let pickedLabel = 'part';
  let timer = 0;
  let current: HTMLElement | null = null;

  const tap = () => (o.touch() ? 'Tap' : 'Click');
  const steps: Step[] = [
    {
      title: 'Welcome to Rube Relay!',
      text: () => 'Get the red ball into the basket! The ball and the basket are already on the board. Add parts so the ball rolls, bounces or gets pulled into the basket.',
      target: t.board,
      next: 'Next',
    },
    {
      title: 'Pick a part',
      text: () => `${tap()} the ${pickedLabel} in the parts tray to pick it up. The number shows how many you can use.`,
      target: () => t.firstTile()?.el ?? null,
      next: 'Next',
    },
    {
      title: 'Place it on the grid',
      text: () => `${tap()} an empty spot on the grid to place your ${pickedLabel}. You can also drag parts straight from the tray.`,
      target: t.board,
      next: 'Next',
    },
    {
      title: 'Move and adjust',
      text: () =>
        t.selTools()
          ? 'Drag a part to move it. Use these tools to rotate, flip or delete the selected part.'
          : `Drag a part to move it. ${tap()} a part to select it and get tools to rotate, flip or delete it. Undo and Redo are here too.`,
      target: () => t.selTools() ?? t.controls(),
      next: 'Next',
    },
    {
      title: 'Press Run!',
      text: () => 'Press Run to start the machine and watch what happens.',
      target: t.run,
      next: 'Run it',
    },
    {
      title: 'Nice work!',
      text: () => 'Press Reset to tweak your parts and try again. Want to stump other players? Build your own machine in the Build tab.',
      target: t.reset,
      next: 'Done',
      done: true,
      soft: true,
    },
  ];

  // ------------------------------------------------------------------ DOM
  const ring = h('div', { cls: 'rr-tour-ring', attrs: { 'aria-hidden': 'true' } });
  const stepEl = h('p', { cls: 'rr-tour-step' });
  const titleEl = h('h2', { cls: 'rr-tour-title', attrs: { id: 'rr-tour-title' } });
  const textEl = h('p', { cls: 'rr-tour-text', attrs: { id: 'rr-tour-text', 'aria-live': 'polite' } });
  const arrow = h('span', { cls: 'rr-tour-arrow', attrs: { 'aria-hidden': 'true' } });
  const skipBtn = button('Skip tour', { cls: 'rr-btn--ghost rr-btn--sm rr-tour-skip' }, () => finish(false));
  const backBtn = button('Back', { cls: 'rr-btn--ghost rr-btn--sm rr-tour-back' }, () => go(index - 1));
  const nextBtn = button('Next', { cls: 'rr-btn--primary rr-btn--sm rr-tour-next' }, () => primary());
  const card = h('div', {
    cls: 'rr-tour-card',
    attrs: { role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'rr-tour-title', 'aria-describedby': 'rr-tour-text', tabindex: '-1' },
  }, [arrow, stepEl, titleEl, textEl, h('div', { cls: 'rr-tour-actions' }, [skipBtn, h('span', { cls: 'rr-tour-gap' }), backBtn, nextBtn])]);
  const layer = h('div', { cls: 'rr-tour' }, [ring, card]);

  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.target === card || !(e.target instanceof HTMLButtonElement))) {
      e.preventDefault();
      primary();
    }
  });
  const onDocKey = (e: KeyboardEvent) => {
    if (index < 0 || suspended) return;
    if (e.key === 'Escape') {
      if (document.querySelector('.rr-dialog')) return;
      e.preventDefault();
      finish(false);
    }
  };
  const onMove = () => position();

  function primary() {
    const s = steps[index];
    if (!s) return;
    if (s.done) finish(true);
    else if (index === 4) o.onRun();
    else go(index + 1);
  }

  function go(i: number) {
    if (i < 0 || i >= steps.length) return;
    index = i;
    running = false;
    if (i === 1) pickedLabel = t.firstTile()?.label ?? 'part';
    if (i === 2) partsAtStep = o.partsCount();
    render(true);
  }

  function render(focus: boolean) {
    const s = steps[index];
    if (!s) return;
    layer.hidden = suspended || running;
    stepEl.textContent = s.done ? 'Tour complete' : `${index + 1} / ${TOTAL}`;
    titleEl.textContent = s.title;
    textEl.textContent = s.text();
    backBtn.hidden = s.done === true || index === 0;
    skipBtn.hidden = s.done === true;
    nextBtn.hidden = s.next === null;
    const label = nextBtn.querySelector('.rr-btn-label');
    if (label) label.textContent = s.next ?? '';
    nextBtn.classList.toggle('rr-tour-done', s.done === true);
    layer.classList.toggle('is-soft', s.soft === true);
    current?.classList.remove('rr-tour-target');
    current = s.target();
    current?.classList.add('rr-tour-target');
    if (current && !layer.hidden) {
      const r = current.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight || r.left < 0 || r.right > window.innerWidth) {
        current.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: motionOk() ? 'smooth' : 'auto' });
      }
    }
    position();
    if (focus && !layer.hidden) nextBtn.focus({ preventScroll: true });
    if (motionOk() && !layer.hidden && focus) {
      card.animate([{ opacity: 0, transform: 'translateY(8px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,1.3,.4,1)' });
    }
  }

  function position() {
    if (index < 0 || layer.hidden) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const target = current && current.isConnected ? current.getBoundingClientRect() : null;
    const visible = target && target.width > 0 && target.height > 0;
    ring.hidden = !visible;
    const cw = Math.min(340, vw - 16);
    card.style.width = `${cw}px`;
    const ch = card.offsetHeight;
    let left = (vw - cw) / 2;
    let top = (vh - ch) / 2;
    let place: 'below' | 'above' | 'over' = 'over';
    if (target && visible) {
      const x = Math.max(4, target.left - PAD);
      const y = Math.max(4, target.top - PAD);
      const w = Math.min(vw - 4, target.right + PAD) - x;
      const hh = Math.min(vh - 4, target.bottom + PAD) - y;
      ring.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      ring.style.width = `${Math.round(w)}px`;
      ring.style.height = `${Math.round(hh)}px`;
      const below = vh - (y + hh) - 12;
      const above = y - 12;
      if (below >= ch + 8) {
        place = 'below';
        top = y + hh + 12;
      } else if (above >= ch + 8) {
        place = 'above';
        top = y - 12 - ch;
      } else {
        // Not enough room on either side: sit at the edge with more space.
        top = below >= above ? vh - ch - 8 : 8;
      }
      left = Math.max(8, Math.min(vw - cw - 8, x + w / 2 - cw / 2));
      const ax = Math.max(18, Math.min(cw - 18, x + w / 2 - left));
      arrow.style.left = `${Math.round(ax)}px`;
    }
    card.dataset.place = place;
    card.style.transform = `translate(${Math.round(left)}px, ${Math.round(Math.max(8, top))}px)`;
  }

  function finish(completed: boolean) {
    if (index < 0) return;
    index = -1;
    running = false;
    current?.classList.remove('rr-tour-target');
    current = null;
    layer.remove();
    document.removeEventListener('keydown', onDocKey, true);
    window.removeEventListener('resize', onMove);
    window.removeEventListener('scroll', onMove, true);
    window.clearInterval(timer);
    o.onFinish(completed);
  }

  return {
    start() {
      if (index >= 0) return;
      o.host.append(layer);
      layer.classList.toggle('is-static', !motionOk());
      document.addEventListener('keydown', onDocKey, true);
      window.addEventListener('resize', onMove);
      window.addEventListener('scroll', onMove, { capture: true, passive: true });
      // Targets move as the layout settles (selection toolbar, scrolling trays).
      timer = window.setInterval(() => {
        if (index < 0) return;
        if (index === 3) {
          const want = t.selTools() ?? t.controls();
          if (want !== current) {
            render(false);
            return;
          }
        }
        position();
      }, 250);
      go(0);
    },
    stop: () => finish(false),
    active: () => index >= 0,
    setSuspended(s) {
      if (suspended === s) return;
      suspended = s;
      if (index >= 0) render(false);
    },
    notify(e) {
      if (index < 0) return;
      if (e.type === 'arm' && index === 1 && e.part) go(2);
      else if (e.type === 'parts' && index === 2 && e.count > partsAtStep) {
        // Give the board a moment to select the new part before step 4 looks for its tools.
        window.setTimeout(() => {
          if (index === 2) go(3);
        }, 120);
      } else if (e.type === 'run') {
        if (e.state === 'running' && index <= 4) {
          index = 4;
          running = true;
          layer.hidden = true;
        } else if (running && (e.state === 'finished' || e.state === 'editing')) {
          window.setTimeout(() => {
            if (running) go(5);
          }, e.state === 'finished' ? 700 : 0);
        }
      }
    },
  };
}
