/**
 * Sizes the board frame so the 1200×450 board always keeps its aspect and the
 * stage hugs it.
 *
 * - "fit" layout (wide enough and tall enough): the app is locked to the
 *   viewport height. The board takes the height left after the app bar, tabs,
 *   stage header, controls and part dock; the stage column hugs the board and
 *   the community rail takes the rest (capped). The shell is centred.
 * - "flow" layout (narrow or very short): the page scrolls. The board is as
 *   wide as the stage, capped so the stage header + board + controls fit in
 *   the first viewport.
 */
export const FIT_QUERY = '(min-width: 900px) and (min-height: 480px)';
const ASPECT = 1200 / 450;
const RAIL_MAX = 430;

export type LayoutFitter = {
  refresh: () => void;
  isFit: () => boolean;
};

export function createLayoutFitter(o: {
  root: HTMLElement;
  workspace: HTMLElement;
  stage: HTMLElement;
  frame: HTMLElement;
  dock: HTMLElement;
  /** Stage rows that are not the board (header, verify bar, controls). */
  chrome: () => readonly HTMLElement[];
  onChange?: (fit: boolean) => void;
}): LayoutFitter {
  const mq = window.matchMedia(FIT_QUERY);
  let fit = mq.matches;
  let dockH = 0;
  let raf = 0;
  let last = '';

  const px = (v: string) => parseFloat(v) || 0;

  function setVar(name: string, value: string | null) {
    if (value === null) o.root.style.removeProperty(name);
    else o.root.style.setProperty(name, value);
  }

  function apply() {
    raf = 0;
    const nowFit = mq.matches;
    if (nowFit !== fit || !o.root.classList.contains(nowFit ? 'is-fit' : 'is-flow')) {
      fit = nowFit;
      o.root.classList.toggle('is-fit', fit);
      o.root.classList.toggle('is-flow', !fit);
      o.onChange?.(fit);
    }
    // The stage is hidden behind Daily / Leaderboard: keep the last size.
    if (o.stage.classList.contains('is-covered') && last) return;
    const chrome = o.chrome().reduce((n, el) => n + (el.hidden ? 0 : el.offsetHeight), 0);
    const borderX = o.stage.offsetWidth - o.stage.clientWidth;
    const borderY = o.stage.offsetHeight - o.stage.clientHeight;
    let bw: number;
    if (fit) {
      const ws = getComputedStyle(o.workspace);
      const W = o.workspace.clientWidth - px(ws.paddingLeft) - px(ws.paddingRight);
      const H = o.workspace.clientHeight - px(ws.paddingTop) - px(ws.paddingBottom);
      const gapX = px(ws.columnGap);
      const gapY = px(ws.rowGap);
      if (!o.dock.hidden && o.dock.offsetHeight > 0) dockH = o.dock.offsetHeight;
      const railMin = W >= 1400 ? 340 : W >= 1180 ? 310 : 270;
      const availH = H - dockH - gapY - chrome - borderY;
      const maxW = W - railMin - gapX - borderX;
      bw = Math.floor(Math.max(320, Math.min(maxW, availH * ASPECT)));
      const bh = Math.round(bw / ASPECT);
      const mainW = bw + borderX;
      const railW = Math.round(Math.max(railMin, Math.min(RAIL_MAX, W - mainW - gapX)));
      const key = `fit:${bw}:${railW}:${chrome}`;
      if (key === last) return;
      last = key;
      setVar('--rr-main-w', `${mainW}px`);
      setVar('--rr-rail-w', `${railW}px`);
      setVar('--rr-shell-w', `${mainW + gapX + railW}px`);
      setVar('--rr-main-h', `${chrome + bh + borderY}px`);
      setFrame(bw, bh);
    } else {
      const inner = o.stage.clientWidth;
      const top = o.stage.getBoundingClientRect().top + window.scrollY;
      // Keep header + board + controls inside the first screen.
      const availH = window.innerHeight - top - chrome - borderY - 8;
      bw = Math.floor(Math.min(inner, Math.max(150, availH) * ASPECT));
      const bh = Math.round(bw / ASPECT);
      const key = `flow:${bw}:${inner}`;
      if (key === last) return;
      last = key;
      for (const v of ['--rr-main-w', '--rr-rail-w', '--rr-shell-w', '--rr-main-h']) setVar(v, null);
      setFrame(bw, bh);
    }
  }

  function setFrame(w: number, h: number) {
    o.frame.style.width = `${w}px`;
    o.frame.style.height = `${h}px`;
  }

  function refresh() {
    if (!raf) raf = window.requestAnimationFrame(apply);
  }

  o.root.classList.toggle('is-fit', fit);
  o.root.classList.toggle('is-flow', !fit);
  mq.addEventListener('change', refresh);
  window.addEventListener('resize', refresh);
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(refresh);
    ro.observe(o.workspace);
    ro.observe(o.dock);
  }

  return {
    refresh: () => {
      last = '';
      refresh();
    },
    isFit: () => fit,
  };
}
