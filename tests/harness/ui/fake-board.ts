/**
 * HARNESS ONLY: minimal BoardController that draws the blueprint with the UI
 * thumbnail renderer so layout can be verified before the Phaser board lands.
 * No physics: run() finishes after a short delay with a scripted outcome.
 */
import {
  CATALOG,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  deepCloneBlueprint,
  type BlueprintComponent,
  type MachineBlueprint,
  type PlaceableType,
  type Solution,
} from '../../../src/shared/blueprint.ts';
import type {
  BoardController,
  BoardEventMap,
  BoardEventName,
  BoardListener,
  BoardLoadOptions,
  BoardMode,
  BoardSelection,
  RunState,
} from '../../../src/client/board/contract.ts';
import type { SimResult } from '../../../src/shared/sim/types.ts';
import { drawBlueprint } from '../../../src/client/ui/thumbnail.ts';

type Listeners = { [K in BoardEventName]: Set<BoardListener<K>> };

export function createFakeBoard(host: HTMLElement, outcome: SimResult): BoardController {
  const canvas = document.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  host.append(canvas);
  const listeners: Listeners = {
    ready: new Set(),
    selectionChanged: new Set(),
    partsChanged: new Set(),
    runStateChanged: new Set(),
    runFinished: new Set(),
    simEvent: new Set(),
    placementRejected: new Set(),
    historyChanged: new Set(),
    status: new Set(),
    armedChanged: new Set(),
  };
  function emit<K extends BoardEventName>(k: K, payload: BoardEventMap[K]) {
    for (const l of listeners[k]) l(payload);
  }
  let bp: MachineBlueprint | null = null;
  let mode: BoardMode = 'play';
  let solverParts: BlueprintComponent[] = [];
  let armed: PlaceableType | null = null;
  let selectedId: string | null = null;
  let runState: RunState = 'editing';
  let seq = 0;
  let timer: number | null = null;

  const editable = (): BlueprintComponent[] => (mode === 'build' ? (bp?.components ?? []) : solverParts);
  const all = (): BlueprintComponent[] => [...(bp?.components ?? []), ...(mode === 'play' ? solverParts : [])];

  function redraw() {
    const r = host.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    if (bp) drawBlueprint(canvas, bp, { extra: mode === 'play' ? solverParts : [], highlightId: selectedId });
  }
  const ro = new ResizeObserver(redraw);
  ro.observe(host);

  function toWorld(clientX: number, clientY: number): { x: number; y: number } | null {
    const r = canvas.getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null;
    const scale = Math.min(r.width / WORLD_WIDTH, r.height / WORLD_HEIGHT);
    const ox = (r.width - WORLD_WIDTH * scale) / 2;
    const oy = (r.height - WORLD_HEIGHT * scale) / 2;
    const x = (clientX - r.left - ox) / scale;
    const y = (clientY - r.top - oy) / scale;
    if (x < 0 || x > WORLD_WIDTH || y < 0 || y > WORLD_HEIGHT) return null;
    return { x, y };
  }

  function selection(): BoardSelection {
    const c = all().find((p) => p.id === selectedId);
    if (!c) return null;
    const locked = mode === 'play' && !solverParts.includes(c);
    return { id: c.id, type: c.type, locked };
  }
  function select(id: string | null) {
    selectedId = id;
    emit('selectionChanged', selection());
    redraw();
  }
  function changed() {
    emit('partsChanged', { parts: editable().map((p) => ({ ...p })) });
    emit('historyChanged', { canUndo: editable().length > 0, canRedo: false });
    redraw();
  }

  function place(type: PlaceableType, x: number, y: number) {
    if (mode === 'play') {
      const inv = bp?.inventory[type] ?? 0;
      const used = solverParts.filter((p) => p.type === type).length;
      if (used >= inv) {
        emit('placementRejected', { reason: `No ${CATALOG[type].label.toLowerCase()} parts left.` });
        return;
      }
    }
    const part: BlueprintComponent = { id: `p${++seq}`, type, x: x / WORLD_WIDTH, y: y / WORLD_HEIGHT, rotation: 0 };
    if (mode === 'build' && bp) bp = { ...bp, components: [...bp.components, part] };
    else solverParts = [...solverParts, part];
    changed();
    select(part.id);
    emit('status', { message: `${CATALOG[type].label} placed.` });
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (runState !== 'editing') return;
    const w = toWorld(e.clientX, e.clientY);
    if (!w) return;
    if (armed) {
      const t = armed;
      armed = null;
      emit('armedChanged', { type: null });
      place(t, w.x, w.y);
      return;
    }
    let best: BlueprintComponent | null = null;
    let bestD = 60;
    for (const p of all()) {
      const d = Math.hypot(p.x * WORLD_WIDTH - w.x, p.y * WORLD_HEIGHT - w.y);
      if (d < bestD) {
        best = p;
        bestD = d;
      }
    }
    select(best ? best.id : null);
  });

  function mutateSelected(fn: (c: BlueprintComponent) => BlueprintComponent) {
    const sel = selection();
    if (!sel || sel.locked || runState !== 'editing') return;
    if (mode === 'build' && bp) bp = { ...bp, components: bp.components.map((c) => (c.id === sel.id ? fn(c) : c)) };
    else solverParts = solverParts.map((c) => (c.id === sel.id ? fn(c) : c));
    changed();
  }

  function setRun(s: RunState) {
    runState = s;
    emit('runStateChanged', { state: s });
  }

  const ctrl: BoardController = {
    load(o: BoardLoadOptions) {
      bp = deepCloneBlueprint(o.blueprint);
      mode = o.mode;
      solverParts = o.solution?.parts.map((p) => ({ ...p })) ?? [];
      selectedId = null;
      if (timer !== null) window.clearTimeout(timer);
      setRun('editing');
      emit('selectionChanged', null);
      changed();
      emit('historyChanged', { canUndo: false, canRedo: false });
    },
    setArmedPart(t) {
      armed = t;
      emit('armedChanged', { type: t });
    },
    beginPaletteDrag(type) {
      const up = (e: PointerEvent) => {
        window.removeEventListener('pointerup', up);
        const w = toWorld(e.clientX, e.clientY);
        if (w) place(type, w.x, w.y);
      };
      window.addEventListener('pointerup', up);
    },
    rotateSelected: (d) => mutateSelected((c) => ({ ...c, rotation: ((c.rotation + d * 15 + 540) % 360) - 180 })),
    flipSelected: () =>
      mutateSelected((c) => ({ ...c, config: { ...c.config, direction: c.config?.direction === -1 ? 1 : -1 } })),
    resizeSelected: (delta) =>
      mutateSelected((c) => {
        const range = CATALOG[c.type].length;
        if (!range) return c;
        const len = Math.max(range.min, Math.min(range.max, (c.config?.length ?? range.default) + delta));
        return { ...c, config: { ...c.config, length: len } };
      }),
    nudgeSelected: (dx, dy) =>
      mutateSelected((c) => ({
        ...c,
        x: Math.max(0, Math.min(1, c.x + dx / WORLD_WIDTH)),
        y: Math.max(0, Math.min(1, c.y + dy / WORLD_HEIGHT)),
      })),
    deleteSelected() {
      const sel = selection();
      if (!sel || sel.locked || sel.type === 'ball' || sel.type === 'basket') return;
      if (mode === 'build' && bp) bp = { ...bp, components: bp.components.filter((c) => c.id !== sel.id) };
      else solverParts = solverParts.filter((c) => c.id !== sel.id);
      select(null);
      changed();
    },
    selectNext(d) {
      const list = mode === 'build' ? editable() : all();
      if (!list.length) return;
      const i = list.findIndex((p) => p.id === selectedId);
      const next = list[(i + d + list.length) % list.length];
      select(next ? next.id : null);
    },
    select: (id) => select(id),
    clearSelection: () => select(null),
    undo() {
      if (mode === 'play' && solverParts.length) {
        solverParts = solverParts.slice(0, -1);
        changed();
      }
    },
    redo() {},
    run() {
      if (runState !== 'editing') return;
      select(null);
      setRun('running');
      emit('simEvent', { type: 'impact', step: 10, material: 'wood', strength: 400 });
      timer = window.setTimeout(() => {
        setRun('finished');
        const sol: Solution = { parts: solverParts.map((p) => ({ ...p })) };
        emit('runFinished', { outcome: { result: outcome, elapsedMs: 3270, steps: 392 }, solution: sol });
      }, 900);
    },
    reset() {
      if (timer !== null) window.clearTimeout(timer);
      setRun('editing');
      redraw();
    },
    setFast() {},
    setSnap() {},
    setReducedMotion() {},
    setGhostPath() {},
    getRunState: () => runState,
    getBlueprint: () => (bp ? deepCloneBlueprint(bp) : deepCloneBlueprint({ schemaVersion: 1, world: { width: 1200, height: 450 }, components: [], inventory: {}, startComponentId: 'ball', targetComponentId: 'basket' })),
    getSolution: () => ({ parts: solverParts.map((p) => ({ ...p })) }),
    on(event, listener) {
      listeners[event].add(listener);
      return () => listeners[event].delete(listener);
    },
    destroy() {
      ro.disconnect();
      canvas.remove();
    },
  };
  window.setTimeout(() => emit('ready', undefined), 30);
  return ctrl;
}
