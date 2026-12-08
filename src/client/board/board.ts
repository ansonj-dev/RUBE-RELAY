/**
 * Phaser board: BoardController implementation (see contract.ts).
 *
 * - The editable state lives in EditorModel (plain TS). Controller methods
 *   work before the Phaser scene is ready; the scene renders whatever state
 *   exists when it is created, so nothing is lost.
 * - Sizing: the board host fills its parent (falling back to the world aspect
 *   ratio when the parent has no definite height). A ResizeObserver sets the
 *   game size to the host size × RES (FIT mode then maps it 1:1 onto the
 *   host), and the main camera zooms / centres so the 1200×450 world fits,
 *   undistorted. The extra canvas area outside the world is filled by
 *   Surround (blueprint continuation). Pointer → world goes through the
 *   camera, so mapping stays exact at any host size.
 * - Runs use the deterministic engine with a fixed-step accumulator; fast mode
 *   only runs more steps per frame (same SIM_DT, identical outcome).
 * - All animations (pops, shakes, idle spin, trail, squash, confetti, reset
 *   tween) are visual only, live in this file / fx.ts, and are suppressed by
 *   setReducedMotion(true). They never touch the editable state or the sim.
 * - Ghost path: each run records the ball route from snapshots (PathRecorder);
 *   finished runs are kept as "last" / "best success" and drawn by
 *   GhostPathLayer under the parts until load(). Edits, undo and redo keep them.
 * - Editing while a run is 'finished' auto-resets to 'editing' first. Editing
 *   while 'running' is refused with a status message.
 */
import * as Phaser from 'phaser';
import {
  BALL_RADIUS,
  CATALOG,
  PHYSICS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  cloneComponent,
  type BlueprintComponent,
  type MachineBlueprint,
  type PlaceableType,
  type Solution,
} from '../../shared/blueprint.ts';
import { DEG, footprintOf, toWorld } from '../../shared/geometry.ts';
import { createSimulation } from '../../shared/sim/engine.ts';
import {
  SIM_DT,
  SIM_HZ,
  type SimEvent,
  type SimOutcome,
  type SimSnapshot,
  type Simulation,
} from '../../shared/sim/types.ts';
import { validateBlueprint, validateSolution } from '../../shared/validation.ts';
import type {
  BoardController,
  BoardEventName,
  BoardListener,
  BoardLoadOptions,
  RunState,
} from './contract.ts';
import { EditorModel, labelOf, type EditResult } from './editor.ts';
import { BoardEmitter } from './emitter.ts';
import { FxPool } from './fx.ts';
import { GhostPathLayer, type RunPath } from './ghostpath.ts';
import { PathRecorder } from './pathrec.ts';
import {
  DEPTH,
  createPartView,
  destroyPartView,
  drawConveyorTreads,
  drawFanZone,
  drawGearDirection,
  drawMagnetField,
  drawMagnetRadius,
  drawMagnetShimmer,
  drawOutline,
  hitsPart,
  layoutPartView,
  setViewAlpha,
  setViewTint,
  type LayoutOptions,
  type PartView,
} from './render.ts';
import { Surround } from './surround.ts';
import { RES, backgroundTexture, flushTextures, glowTexture, startMarkerTexture } from './textures.ts';

const CYAN = 0x48e4d2;
const RED = 0xff4d5a;
const MAX_STEPS_PER_FRAME = 8;
const FAST_FACTOR = 3;
const DRAG_THRESHOLD = 4;
/** Largest canvas side in device pixels (keeps huge desktop hosts cheap). */
const MAX_CANVAS_PX = 4096;

// Animation timings (ms).
const POP_MS = 280;
const REMOVE_MS = 200;
const SHAKE_MS = 380;
const GO_MS = 420;
const SQUASH_MS = 150;
const WOBBLE_MS = 700;
const FAIL_FLASH_MS = 700;
const RESET_TWEEN_MS = 230;
const TRAIL_LEN = 12;

const CONFETTI = [0xffffff, 0xffe27a, 0x48e4d2, 0x44d878, 0xffa928, 0xff6b9a] as const;
const STAR_COLORS = [0xffffff, 0xffe27a, 0x9ff7ea] as const;

type Drag = {
  id: string;
  offsetX: number;
  offsetY: number;
  startX: number;
  startY: number;
  moved: boolean;
  candidate: BlueprintComponent | null;
  reason: string | null;
};

type Ghost = { view: PartView; comp: BlueprintComponent; reason: string | null };

type PaletteDrag = { type: PlaceableType; pointerId: number; cleanup: () => void };

type ObjPose = { x: number; y: number; rotation: number; sx: number; sy: number; alpha: number };
type Dying = { objects: Phaser.GameObjects.Image[]; poses: ObjPose[]; start: number };
type RejectFx = { view: PartView; comp: BlueprintComponent; start: number };
type Squash = { start: number; amount: number; angle: number };

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (k: number): number => 1 - (1 - k) ** 3;
const easeInOut = (k: number): number => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

/** Placement pop: 0.6 → 1.08 → 1. */
function popScale(k: number): number {
  if (k < 0.55) return 0.6 + 0.48 * easeOut(k / 0.55);
  return 1.08 - 0.08 * easeInOut((k - 0.55) / 0.45);
}

function lerpAngle(a: number, b: number, k: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
}

/** Idle spin rate (per second) of the visual phase in edit mode. */
function idleRate(c: BlueprintComponent): number {
  const dir = c.config?.direction === -1 ? -1 : 1;
  switch (c.type) {
    case 'fan':
      return 1.6;
    case 'gear':
      return dir * 0.45;
    case 'conveyor':
      return dir * 14;
    default:
      return 0;
  }
}

class BoardScene extends Phaser.Scene {
  private readonly board: Board;

  constructor(board: Board) {
    super({ key: 'rr-board' });
    this.board = board;
  }

  create(): void {
    this.board.onSceneCreate(this);
  }

  override update(_time: number, delta: number): void {
    this.board.onSceneUpdate(delta);
  }
}

export class Board implements BoardController {
  private readonly emitter = new BoardEmitter();
  private readonly model = new EditorModel();
  private readonly host: HTMLElement;
  private readonly game: Phaser.Game;
  private readonly resizeObserver: ResizeObserver | null;
  private readonly onWindowResize: (() => void) | null;
  private scene: BoardScene | null = null;
  private destroyed = false;

  private runState: RunState = 'editing';
  private sim: Simulation | null = null;
  private snap: SimSnapshot | null = null;
  private acc = 0;
  private fast = false;
  /** Last ballMotion emitted (audio); throttles to ~20 Hz and avoids repeats. */
  private motionAt = -Infinity;
  private motionRolling = false;
  private reducedMotion = false;
  private armed: PlaceableType | null = null;

  private views = new Map<string, PartView>();
  private comps = new Map<string, BlueprintComponent>();
  private under: Phaser.GameObjects.Graphics | null = null;
  private over: Phaser.GameObjects.Graphics | null = null;
  private trailG: Phaser.GameObjects.Graphics | null = null;
  private startMarker: Phaser.GameObjects.Image | null = null;
  private basketGlow: Phaser.GameObjects.Image | null = null;
  private surround: Surround | null = null;
  private fx: FxPool | null = null;
  private ghost: Ghost | null = null;
  private drag: Drag | null = null;
  private paletteDrag: PaletteDrag | null = null;
  private clockMs = 0;
  private lastFrameAt = -1;
  private successAt = -1;
  private failAt = -1;

  // Visual-only animation state.
  private pops = new Map<string, number>();
  private shakes = new Map<string, number>();
  private phaseBase = new Map<string, number>();
  private dying: Dying[] = [];
  private rejectFx: RejectFx | null = null;
  private squash: Squash | null = null;
  private runStartAt = -1;
  private basketAt = -1;
  private trail: { x: number; y: number }[] = [];
  private resetTween: { start: number; from: Map<string, ObjPose[]> } | null = null;

  // Ghost path (visual only): recorded ball route of runs in this load.
  private ghostPathOn = true;
  private readonly pathRec = new PathRecorder();
  private lastPath: RunPath | null = null;
  private bestPath: RunPath | null = null;
  private ghostPaths: GhostPathLayer | null = null;

  constructor(parent: HTMLElement) {
    this.host = document.createElement('div');
    this.host.className = 'rr-board-host';
    const st = this.host.style;
    st.position = 'relative';
    st.width = '100%';
    // Fill the parent when it has a definite height; otherwise height
    // resolves to auto and the world aspect ratio applies.
    st.height = '100%';
    st.aspectRatio = `${WORLD_WIDTH} / ${WORLD_HEIGHT}`;
    st.maxHeight = '100%';
    st.margin = '0 auto';
    st.overflow = 'hidden';
    st.touchAction = 'none';
    st.userSelect = 'none';
    parent.appendChild(this.host);

    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: this.host,
      width: WORLD_WIDTH * RES,
      height: WORLD_HEIGHT * RES,
      backgroundColor: '#1675C5',
      banner: false,
      disableContextMenu: true,
      audio: { noAudio: true },
      input: { keyboard: false, mouse: true, touch: true },
      render: { antialias: true, roundPixels: false },
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        expandParent: false,
      },
      scene: [new BoardScene(this)],
    });

    if (typeof ResizeObserver === 'undefined') {
      this.resizeObserver = null;
      this.onWindowResize = () => this.applySize();
      window.addEventListener('resize', this.onWindowResize);
    } else {
      this.onWindowResize = null;
      this.resizeObserver = new ResizeObserver(() => this.applySize());
      this.resizeObserver.observe(this.host);
    }
  }

  // ===========================================================================
  // Scene lifecycle
  // ===========================================================================
  onSceneCreate(scene: BoardScene): void {
    if (this.destroyed) return;
    this.scene = scene;
    const canvas = this.game.canvas;
    canvas.style.touchAction = 'none';
    canvas.style.display = 'block';
    canvas.setAttribute('aria-hidden', 'true');

    this.surround = new Surround(scene);
    scene.add.image(0, 0, backgroundTexture(scene)).setOrigin(0, 0).setScale(1 / RES).setDepth(0);
    const glow = glowTexture(scene);
    this.fx = new FxPool(scene);
    this.ghostPaths = new GhostPathLayer(scene);
    this.ghostPaths.setPaths(this.lastPath, this.bestPath, false);
    this.under = scene.add.graphics().setDepth(DEPTH.under);
    this.trailG = scene.add.graphics().setDepth(DEPTH.trail);
    this.over = scene.add.graphics().setDepth(DEPTH.over);
    const marker = startMarkerTexture(scene);
    this.startMarker = scene.add.image(0, 0, marker.key, marker.frame).setScale(1 / RES).setDepth(DEPTH.under + 1);
    this.basketGlow = scene.add
      .image(0, 0, glow.key, glow.frame)
      .setDepth(DEPTH.glow)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);

    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onPointerDown(p));
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onPointerMove(p));
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onPointerUp(p, false));
    scene.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => this.onPointerUp(p, true));
    scene.input.on('gameout', () => {
      if (!this.paletteDrag) this.clearGhost();
    });

    this.applySize();
    this.rebuildViews();
    flushTextures(scene);
    this.emitter.emit('ready', undefined);
  }

  onSceneUpdate(deltaMs: number): void {
    if (this.destroyed || !this.scene) return;
    // Real frame time from the performance clock: Phaser's delta is smoothed,
    // which would slow the simulation on low frame rates.
    const now = performance.now();
    const raw = this.lastFrameAt < 0 ? deltaMs : now - this.lastFrameAt;
    this.lastFrameAt = now;
    const delta = Math.max(0, Math.min(raw, 100));
    this.clockMs += delta;
    if (this.runState === 'running') this.advance(delta);
    this.renderFrame(delta);
    flushTextures(this.scene);
  }

  /** Match the canvas to the host and fit the world in the camera. */
  private applySize(): void {
    const scene = this.scene;
    if (!scene || this.destroyed) return;
    const rect = this.host.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const res = Math.min(RES, MAX_CANVAS_PX / rect.width, MAX_CANVAS_PX / rect.height);
    const pw = Math.max(2, Math.round(rect.width * res));
    const ph = Math.max(2, Math.round(rect.height * res));
    const scale = this.game.scale;
    if (scale.width !== pw || scale.height !== ph) scale.setGameSize(pw, ph);
    else scale.refresh();
    const cam = scene.cameras.main;
    cam.setSize(pw, ph);
    const zoom = Math.min(pw / WORLD_WIDTH, ph / WORLD_HEIGHT);
    cam.setZoom(zoom);
    cam.centerOn(WORLD_WIDTH / 2, WORLD_HEIGHT / 2);
    const hw = pw / zoom / 2;
    const hh = ph / zoom / 2;
    this.surround?.layout({
      x0: WORLD_WIDTH / 2 - hw,
      x1: WORLD_WIDTH / 2 + hw,
      y0: WORLD_HEIGHT / 2 - hh,
      y1: WORLD_HEIGHT / 2 + hh,
    });
  }

  // ===========================================================================
  // BoardController
  // ===========================================================================
  load(options: BoardLoadOptions): void {
    if (this.destroyed) return;
    this.cancelInteractions();
    this.stopRun();
    this.model.load(options.blueprint, options.mode, options.solution);
    this.armed = null;
    this.phaseBase.clear();
    this.resetTween = null;
    this.lastPath = null;
    this.bestPath = null;
    this.ghostPaths?.setPaths(null, null, false);
    this.ghostPaths?.hideNow();
    this.setRunState('editing');
    this.rebuildViews();
    this.emitParts();
    this.emitHistory();
    this.emitter.emit('selectionChanged', null);
  }

  setArmedPart(type: PlaceableType | null): void {
    if (this.destroyed) return;
    if (type === null) {
      this.armed = null;
      this.clearGhost();
      return;
    }
    if (!this.prepareEdit()) {
      this.emitter.emit('armedChanged', { type: null });
      return;
    }
    const blocked = this.model.canAdd(type);
    if (blocked) {
      this.armed = null;
      this.reject(blocked);
      this.emitter.emit('armedChanged', { type: null });
      return;
    }
    this.armed = type;
    this.status(`${labelOf(type)} ready: tap the board to place it`);
  }

  beginPaletteDrag(type: PlaceableType, event: PointerEvent): void {
    if (this.destroyed) return;
    this.endPaletteDrag();
    if (!this.prepareEdit()) return;
    const blocked = this.model.canAdd(type);
    if (blocked) {
      this.reject(blocked);
      return;
    }
    const pointerId = event.pointerId;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const w = this.clientToWorld(e.clientX, e.clientY);
      if (w.overCanvas) this.showGhost(type, w.x, w.y);
      else this.clearGhost();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const w = this.clientToWorld(e.clientX, e.clientY);
      this.endPaletteDrag();
      // Released over the letterbox area: placeAt rejects it as outside the board.
      if (w.overCanvas) this.placeAt(type, w.x, w.y);
      else this.status('Placement cancelled');
    };
    const cancel = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      this.endPaletteDrag();
      this.status('Placement cancelled');
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    this.paletteDrag = {
      type,
      pointerId,
      cleanup: () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', cancel);
      },
    };
    move(event);
  }

  rotateSelected(direction: 1 | -1): void {
    if (this.prepareEdit()) this.applyEdit(this.model.rotate(direction));
  }

  flipSelected(): void {
    if (this.prepareEdit()) this.applyEdit(this.model.flip());
  }

  resizeSelected(delta: number): void {
    if (!Number.isFinite(delta)) return;
    if (this.prepareEdit()) this.applyEdit(this.model.resize(delta));
  }

  nudgeSelected(dx: number, dy: number): void {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    if (this.prepareEdit()) this.applyEdit(this.model.nudge(dx, dy));
  }

  deleteSelected(): void {
    if (this.prepareEdit()) this.applyEdit(this.model.remove());
  }

  selectNext(direction: 1 | -1): void {
    if (this.destroyed) return;
    const c = this.model.cycle(direction);
    this.emitter.emit('selectionChanged', this.model.selection());
    if (c) this.status(`${labelOf(c.type)} selected`);
    else this.status('No movable parts yet');
  }

  select(id: string | null): void {
    if (this.destroyed) return;
    this.model.selectedId = id;
    const sel = this.model.selection();
    if (!sel) this.model.selectedId = null;
    this.emitter.emit('selectionChanged', sel);
    if (sel) this.status(`${labelOf(sel.type)} selected`);
  }

  clearSelection(): void {
    if (this.destroyed || this.model.selectedId === null) return;
    this.model.selectedId = null;
    this.emitter.emit('selectionChanged', null);
  }

  undo(): void {
    if (!this.prepareEdit()) return;
    if (this.model.undo()) this.afterChange('Undone');
  }

  redo(): void {
    if (!this.prepareEdit()) return;
    if (this.model.redo()) this.afterChange('Redone');
  }

  run(): void {
    if (this.destroyed || this.runState === 'running') return;
    if (this.runState === 'finished') this.reset();
    this.cancelInteractions();
    const bp = this.model.blueprint();
    let sim: Simulation;
    if (this.model.mode === 'play') {
      const sol = this.model.solution();
      const r = validateSolution(sol, this.model.base);
      if (!r.ok) {
        this.reject(r.errors[0] ?? 'Invalid machine');
        return;
      }
      sim = createSimulation(bp, r.value);
    } else {
      const r = validateBlueprint(bp);
      if (!r.ok) {
        this.reject(r.errors[0] ?? 'Invalid machine');
        return;
      }
      sim = createSimulation(r.value, null);
    }
    this.sim = sim;
    this.snap = sim.snapshot();
    this.pathRec.reset();
    this.pathRec.add(this.snap.ball.x, this.snap.ball.y);
    this.acc = 0;
    this.successAt = -1;
    this.failAt = -1;
    this.resetTween = null;
    this.runStartAt = this.reducedMotion ? -1 : this.clockMs;
    this.setRunState('running');
    this.status('Running');
  }

  reset(): void {
    if (this.destroyed) return;
    const from = this.runState !== 'editing' && !this.reducedMotion && this.scene ? this.captureViews() : null;
    // Fold the run's visual phase into the idle phase so spinning parts don't jump.
    if (this.snap) {
      for (const [id, st] of Object.entries(this.snap.parts)) {
        this.phaseBase.set(id, (this.phaseBase.get(id) ?? 0) + st.phase);
      }
    }
    this.stopRun();
    this.setRunState('editing');
    this.rebuildViews();
    this.resetTween = from ? { start: this.clockMs, from } : null;
  }

  setFast(on: boolean): void {
    this.fast = on;
  }

  setSnap(on: boolean): void {
    this.model.snapOn = on;
  }

  setReducedMotion(on: boolean): void {
    this.reducedMotion = on;
    if (on) this.clearEffects();
  }

  setGhostPath(on: boolean): void {
    if (this.destroyed || on === this.ghostPathOn) return;
    this.ghostPathOn = on;
    // Off hides at once; on fades in from the next frame (instant with reduced motion).
    if (!on) this.ghostPaths?.hideNow();
  }

  getRunState(): RunState {
    return this.runState;
  }

  getBlueprint(): MachineBlueprint {
    return this.model.blueprint();
  }

  getSolution(): Solution {
    return this.model.solution();
  }

  on<K extends BoardEventName>(event: K, listener: BoardListener<K>): () => void {
    return this.emitter.on(event, listener);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.endPaletteDrag();
    this.resizeObserver?.disconnect();
    if (this.onWindowResize) window.removeEventListener('resize', this.onWindowResize);
    this.emitter.clear();
    this.sim = null;
    this.clearEffects();
    this.fx?.destroy();
    this.fx = null;
    this.ghostPaths?.destroy();
    this.ghostPaths = null;
    this.lastPath = null;
    this.bestPath = null;
    this.pathRec.reset();
    this.surround?.destroy();
    this.surround = null;
    this.scene = null;
    this.views.clear();
    this.comps.clear();
    this.phaseBase.clear();
    this.game.destroy(true);
    this.host.remove();
  }

  // ===========================================================================
  // Edit plumbing
  // ===========================================================================
  /** Returns false while running. A finished run is reset so the edit can proceed. */
  private prepareEdit(): boolean {
    if (this.destroyed) return false;
    if (this.runState === 'running') {
      this.status('Reset the run to edit the machine');
      return false;
    }
    if (this.runState === 'finished') this.reset();
    return true;
  }

  private applyEdit(r: EditResult): void {
    if (r.ok) this.afterChange(r.status);
    else this.reject(r.reason);
  }

  private afterChange(statusMsg: string): void {
    this.rebuildViews(true);
    this.emitParts();
    this.emitHistory();
    this.emitter.emit('selectionChanged', this.model.selection());
    this.status(statusMsg);
  }

  private emitParts(): void {
    this.emitter.emit('partsChanged', { parts: this.model.editableParts() });
  }

  private emitHistory(): void {
    this.emitter.emit('historyChanged', { canUndo: this.model.canUndo(), canRedo: this.model.canRedo() });
  }

  private status(message: string): void {
    this.emitter.emit('status', { message });
  }

  private reject(reason: string): void {
    this.emitter.emit('placementRejected', { reason });
    this.status(reason);
  }

  private setRunState(state: RunState): void {
    if (this.runState === state) return;
    this.runState = state;
    this.emitter.emit('runStateChanged', { state });
  }

  private placeAt(type: PlaceableType, wx: number, wy: number): boolean {
    const r = this.model.place(type, wx, wy);
    this.clearGhost();
    if (!r.ok) {
      // Position problems (overlap / outside) get a red shaking ghost; budget ones don't.
      if (this.model.canAdd(type) === null) this.showRejectFx(this.model.newPart(type, wx, wy, '__reject'));
      this.reject(r.reason);
      return false;
    }
    this.afterChange(r.status);
    return true;
  }

  private cancelInteractions(): void {
    this.endPaletteDrag();
    this.drag = null;
    this.clearGhost();
  }

  private endPaletteDrag(): void {
    if (!this.paletteDrag) return;
    this.paletteDrag.cleanup();
    this.paletteDrag = null;
    this.clearGhost();
  }

  // ===========================================================================
  // Pointer input (Phaser pointer → world units via the zoomed camera)
  // ===========================================================================
  private clientToWorld(clientX: number, clientY: number): { x: number; y: number; overCanvas: boolean } {
    const canvas = this.game.canvas;
    const scene = this.scene;
    if (!canvas || !scene) return { x: 0, y: 0, overCanvas: false };
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0, overCanvas: false };
    const overCanvas =
      clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
    const px = ((clientX - rect.left) / rect.width) * canvas.width;
    const py = ((clientY - rect.top) / rect.height) * canvas.height;
    const p = scene.cameras.main.getWorldPoint(px, py);
    return { x: p.x, y: p.y, overCanvas };
  }

  private hitTest(wx: number, wy: number, tolerance: number): { comp: BlueprintComponent; locked: boolean } | null {
    const parts = this.model.parts;
    for (let i = parts.length - 1; i >= 0; i--) {
      const c = parts[i];
      if (c && hitsPart(c, wx, wy, tolerance)) return { comp: c, locked: false };
    }
    const fixed = this.model.fixed();
    for (let i = fixed.length - 1; i >= 0; i--) {
      const c = fixed[i];
      if (c && hitsPart(c, wx, wy, tolerance)) return { comp: c, locked: true };
    }
    return null;
  }

  private onPointerDown(p: Phaser.Input.Pointer): void {
    if (this.destroyed || this.paletteDrag) return;
    if (this.runState === 'running') return;
    if (this.runState === 'finished') this.reset();
    const wx = p.worldX;
    const wy = p.worldY;
    if (this.armed) {
      const type = this.armed;
      if (this.placeAt(type, wx, wy)) {
        this.armed = null;
        this.emitter.emit('armedChanged', { type: null });
      }
      return;
    }
    const hit = this.hitTest(wx, wy, p.wasTouch ? 10 : 4);
    if (!hit) {
      this.clearSelection();
      return;
    }
    this.model.selectedId = hit.comp.id;
    this.emitter.emit('selectionChanged', this.model.selection());
    if (hit.locked) {
      this.status('Fixed challenge part');
      return;
    }
    this.status(`${labelOf(hit.comp.type)} selected`);
    const pos = toWorld(hit.comp);
    this.drag = {
      id: hit.comp.id,
      offsetX: wx - pos.x,
      offsetY: wy - pos.y,
      startX: wx,
      startY: wy,
      moved: false,
      candidate: null,
      reason: null,
    };
  }

  private onPointerMove(p: Phaser.Input.Pointer): void {
    if (this.destroyed || this.paletteDrag || this.runState === 'running') return;
    const wx = p.worldX;
    const wy = p.worldY;
    const d = this.drag;
    if (d && p.isDown) {
      if (!d.moved && Math.hypot(wx - d.startX, wy - d.startY) < DRAG_THRESHOLD) return;
      d.moved = true;
      const hit = this.model.find(d.id);
      if (!hit) return;
      const cand = this.model.movedTo(hit.comp, wx - d.offsetX, wy - d.offsetY);
      d.candidate = cand;
      d.reason = this.model.check(cand);
      return;
    }
    if (this.armed && !p.wasTouch) this.showGhost(this.armed, wx, wy);
  }

  private onPointerUp(_p: Phaser.Input.Pointer, outside: boolean): void {
    const d = this.drag;
    this.drag = null;
    if (!d || !d.moved || !d.candidate) return;
    if (outside || d.reason) {
      this.reject(outside ? 'Outside the board' : (d.reason ?? 'Outside the board'));
      if (!this.reducedMotion) this.shakes.set(d.id, this.clockMs);
      return;
    }
    const hit = this.model.find(d.id);
    this.applyEdit(this.model.commit(d.candidate, `${hit ? labelOf(hit.comp.type) : 'Part'} moved`));
  }

  // ===========================================================================
  // Ghost preview
  // ===========================================================================
  private showGhost(type: PlaceableType, wx: number, wy: number): void {
    const scene = this.scene;
    if (!scene) return;
    const comp = this.model.newPart(type, wx, wy, '__ghost');
    const reason = this.model.canAdd(type) ?? this.model.check(comp);
    if (!this.ghost || this.ghost.comp.type !== type) {
      this.clearGhost();
      const view = createPartView(scene, comp, 0, DEPTH.ghost - DEPTH.part);
      setViewAlpha(view, 0.65);
      this.ghost = { view, comp, reason };
    }
    this.ghost.comp = comp;
    this.ghost.reason = reason;
    setViewTint(this.ghost.view, reason ? RED : null);
    layoutPartView(this.ghost.view, comp);
  }

  private clearGhost(): void {
    if (!this.ghost) return;
    destroyPartView(this.ghost.view);
    this.ghost = null;
  }

  private showRejectFx(comp: BlueprintComponent): void {
    const scene = this.scene;
    if (!scene || this.reducedMotion) return;
    this.clearRejectFx();
    const view = createPartView(scene, comp, 0, DEPTH.ghost - DEPTH.part);
    setViewAlpha(view, 0.7);
    setViewTint(view, RED);
    this.rejectFx = { view, comp, start: this.clockMs };
  }

  private clearRejectFx(): void {
    if (!this.rejectFx) return;
    destroyPartView(this.rejectFx.view);
    this.rejectFx = null;
  }

  // ===========================================================================
  // Views
  // ===========================================================================
  /**
   * Recreate part views from the model. With `animate`, parts that disappeared
   * shrink + fade out and new parts pop in with a dust puff.
   */
  private rebuildViews(animate = false): void {
    const scene = this.scene;
    if (!scene) return;
    const fx = animate && !this.reducedMotion;
    const all = this.model.all();
    const nextIds = new Set(all.map((c) => c.id));
    const prevIds = new Set(this.comps.keys());
    for (const [id, v] of this.views) {
      if (fx && !nextIds.has(id)) this.kill(v);
      else destroyPartView(v);
    }
    this.views.clear();
    this.comps.clear();
    all.forEach((c, i) => {
      this.comps.set(c.id, cloneComponent(c));
      this.views.set(c.id, createPartView(scene, c, i));
      if (fx && prevIds.size > 0 && !prevIds.has(c.id)) {
        this.pops.set(c.id, this.clockMs);
        const fp = footprintOf(c);
        const p = toWorld(c);
        const spread = Math.min(1.6, Math.max(0.7, fp.hw / 40));
        this.fx?.dust(p.x, p.y + Math.min(fp.hh, 30), 9, 0xeaf3ff, spread);
      }
    });
    this.relayout();
  }

  /** Detach a view and let it shrink + fade before it is destroyed. */
  private kill(view: PartView): void {
    const objects = [...view.objects];
    const poses = objects.map((o) => ({
      x: o.x,
      y: o.y,
      rotation: o.rotation,
      sx: o.scaleX,
      sy: o.scaleY,
      alpha: o.alpha,
    }));
    view.objects.length = 0;
    this.dying.push({ objects, poses, start: this.clockMs });
  }

  private captureViews(): Map<string, ObjPose[]> {
    const out = new Map<string, ObjPose[]>();
    for (const [id, v] of this.views) {
      out.set(
        id,
        v.objects.map((o) => ({ x: o.x, y: o.y, rotation: o.rotation, sx: o.scaleX, sy: o.scaleY, alpha: o.alpha }))
      );
    }
    return out;
  }

  private relayout(): void {
    for (const [id, view] of this.views) {
      const c = this.comps.get(id);
      if (c) layoutPartView(view, c, { phase: this.phaseBase.get(id) ?? 0 });
      setViewTint(view, null);
    }
  }

  private stopRun(): void {
    this.endBallMotion();
    this.sim = null;
    this.snap = null;
    this.acc = 0;
    this.successAt = -1;
    this.failAt = -1;
    this.runStartAt = -1;
    this.basketAt = -1;
    this.squash = null;
    this.trail = [];
    // An unfinished run (reset mid-run) never replaces the ghost path.
    this.pathRec.reset();
    this.fx?.clear();
    this.basketGlow?.setVisible(false);
  }

  /** Drop every in-flight animation (reduced motion, destroy). Exact state remains. */
  private clearEffects(): void {
    this.fx?.clear();
    this.pops.clear();
    this.shakes.clear();
    for (const d of this.dying) for (const o of d.objects) o.destroy();
    this.dying = [];
    this.clearRejectFx();
    this.squash = null;
    this.runStartAt = -1;
    this.basketAt = -1;
    this.trail = [];
    this.resetTween = null;
  }

  // ===========================================================================
  // Simulation loop
  // ===========================================================================
  private advance(deltaMs: number): void {
    const sim = this.sim;
    if (!sim) return;
    const factor = this.fast ? FAST_FACTOR : 1;
    this.acc += (deltaMs / 1000) * factor;
    let n = Math.floor(this.acc / SIM_DT);
    const cap = MAX_STEPS_PER_FRAME * factor;
    if (n > cap) {
      n = cap;
      this.acc = 0;
    } else {
      this.acc -= n * SIM_DT;
    }
    const prevSnap = this.snap;
    const prev = prevSnap ? prevSnap.ball : null;
    for (let i = 0; i < n; i++) {
      sim.step();
      for (const ev of sim.drainEvents()) {
        this.onSimEventFx(ev, sim, prev);
        this.emitter.emit('simEvent', ev);
      }
      if (sim.outcome) break;
    }
    this.snap = sim.snapshot();
    this.pathRec.add(this.snap.ball.x, this.snap.ball.y);
    if (prevSnap) this.emitBallMotion(prevSnap, this.snap);
    if (sim.outcome) {
      this.endBallMotion();
      this.finishRun(sim.outcome);
    }
  }

  /**
   * Rolling contact, estimated between two snapshots (visual / audio only):
   * the ball is rolling when its vertical acceleration is clearly below free
   * fall (something supports it) and its spin roughly matches its speed.
   */
  private emitBallMotion(a: SimSnapshot, b: SimSnapshot): void {
    const steps = b.step - a.step;
    if (steps <= 0) return;
    const dt = steps / SIM_HZ;
    const speed = Math.hypot(b.ball.vx, b.ball.vy);
    const ay = (b.ball.vy - a.ball.vy) / dt;
    let dAng = b.ball.angle - a.ball.angle;
    if (dAng > Math.PI) dAng -= Math.PI * 2;
    if (dAng < -Math.PI) dAng += Math.PI * 2;
    const rimSpeed = (Math.abs(dAng) / dt) * BALL_RADIUS;
    const supported = ay < PHYSICS.gravity * 0.8;
    const rolling = supported && speed > 20 && rimSpeed > speed * 0.5 && rimSpeed < speed * 1.6;
    const now = this.clockMs;
    if (rolling === this.motionRolling && now - this.motionAt < 50) return;
    this.motionAt = now;
    this.motionRolling = rolling;
    this.emitter.emit('ballMotion', { speed: Math.round(speed), rolling });
  }

  private endBallMotion(): void {
    if (this.motionAt === -Infinity) return;
    this.motionAt = -Infinity;
    this.motionRolling = false;
    this.emitter.emit('ballMotion', { speed: 0, rolling: false });
  }

  /** Visual reactions to sim events (never feeds back into the sim). */
  private onSimEventFx(ev: SimEvent, sim: Simulation, prev: { vx: number; vy: number } | null): void {
    if (this.reducedMotion) return;
    if (ev.type === 'impact') {
      const strength = ev.strength ?? 0;
      if (strength < 60) return;
      const b = sim.snapshot().ball;
      let dx = prev ? b.vx - prev.vx : 0;
      let dy = prev ? b.vy - prev.vy : 0;
      if (Math.hypot(dx, dy) < 1) {
        dx = b.vx;
        dy = b.vy;
      }
      const amount = Math.min(0.28, 0.06 + (strength - 60) / 2400);
      this.squash = { start: this.clockMs, amount, angle: Math.atan2(dy, dx) };
    } else if (ev.type === 'bumper' && ev.partId) {
      const c = this.comps.get(ev.partId);
      if (!c) return;
      const p = toWorld(c);
      const a = c.rotation * DEG;
      const hh = CATALOG.bumper.height / 2;
      this.fx?.stars(p.x + hh * Math.sin(a), p.y - hh * Math.cos(a), 7, STAR_COLORS, 140, 1.8, a - Math.PI / 2);
    } else if (ev.type === 'basket_enter') {
      this.basketAt = this.clockMs;
    }
  }

  private finishRun(outcome: SimOutcome): void {
    this.runState = 'finished';
    this.recordPath(outcome);
    if (outcome.result === 'success') {
      this.successAt = this.clockMs;
      this.celebrate();
    } else {
      this.failAt = this.clockMs;
      const b = this.snap?.ball;
      if (b && !this.reducedMotion) {
        const x = Math.max(10, Math.min(WORLD_WIDTH - 10, b.x));
        const y = Math.max(10, Math.min(WORLD_HEIGHT - 10, b.y));
        this.fx?.dust(x, y + BALL_RADIUS * 0.5, 10, 0xd5dde9, 1.2);
      }
    }
    const solution: Solution = this.model.mode === 'play' ? this.model.solution() : { parts: [] };
    this.emitter.emit('runFinished', { outcome, solution });
    this.emitter.emit('runStateChanged', { state: 'finished' });
    const msg: Record<SimOutcome['result'], string> = {
      success: 'Success! The ball landed in the basket',
      ball_lost: 'The ball left the board',
      timeout: 'Time is up',
      stuck: 'The ball got stuck',
    };
    this.status(msg[outcome.result]);
  }

  /**
   * The finished run becomes the "last run" ghost. A success at least as fast
   * as the best one so far becomes the best (ties pick the newest, so a
   * repeated identical run is not drawn twice).
   */
  private recordPath(outcome: SimOutcome): void {
    const b = this.snap?.ball;
    const points = b ? this.pathRec.finish(b.x, b.y) : this.pathRec.points();
    this.pathRec.reset();
    if (points.length === 0) return;
    const path: RunPath = { points, result: outcome.result, elapsedMs: outcome.elapsedMs };
    const basket = outcome.result === 'success' ? this.basketComp() : null;
    if (basket) {
      // The check ring sits just above the rim so the basket front can't hide it.
      const p = toWorld(basket);
      path.mark = { x: p.x, y: p.y - CATALOG.basket.height / 2 - BALL_RADIUS - 6 };
    }
    this.lastPath = path;
    if (outcome.result === 'success' && (!this.bestPath || outcome.elapsedMs <= this.bestPath.elapsedMs)) {
      this.bestPath = path;
    }
    this.ghostPaths?.setPaths(this.lastPath, this.bestPath, !this.reducedMotion);
  }

  private basketComp(): BlueprintComponent | null {
    const id = this.model.base.targetComponentId;
    return this.comps.get(id) ?? [...this.comps.values()].find((c) => c.type === 'basket') ?? null;
  }

  private celebrate(): void {
    const basket = this.basketComp();
    if (!basket || this.reducedMotion) return;
    const p = toWorld(basket);
    const top = p.y - CATALOG.basket.height / 2;
    this.fx?.confetti(p.x, top, 40, CONFETTI);
    this.fx?.stars(p.x, top - 6, 16, CONFETTI, 230, 2.6);
  }

  // ===========================================================================
  // Per-frame rendering
  // ===========================================================================
  private renderFrame(deltaMs: number): void {
    const under = this.under;
    const over = this.over;
    const trailG = this.trailG;
    if (!under || !over || !trailG) return;
    under.clear();
    over.clear();
    trailG.clear();
    const dt = deltaMs / 1000;
    const now = this.clockMs;
    const t = now / 1000;
    const editing = this.runState === 'editing';
    const snap = editing ? null : this.snap;
    const reduced = this.reducedMotion;
    const drag = this.drag && this.drag.moved ? this.drag : null;

    // Idle motion in edit mode (visual phase only).
    if (editing && !reduced) {
      for (const [id, c] of this.comps) {
        const rate = idleRate(c);
        if (rate !== 0) this.phaseBase.set(id, (this.phaseBase.get(id) ?? 0) + rate * dt);
      }
    }

    let ballXY: { x: number; y: number } | null = null;

    // Parts.
    for (const [id, view] of this.views) {
      const base = this.comps.get(id);
      if (!base) continue;
      const comp = drag && drag.id === id && drag.candidate ? drag.candidate : base;
      const st = snap ? (snap.parts[id] ?? null) : null;
      const opts: LayoutOptions = { state: st, phase: this.phaseBase.get(id) ?? 0 };
      if (comp.type === 'ball' && snap) opts.ball = snap.ball;
      let scale = 1;
      let tint: number | null = null;

      const popStart = this.pops.get(id);
      if (popStart !== undefined) {
        const k = (now - popStart) / POP_MS;
        if (k >= 1) this.pops.delete(id);
        else scale *= popScale(clamp01(k));
      }
      const shakeStart = this.shakes.get(id);
      if (shakeStart !== undefined) {
        const k = (now - shakeStart) / SHAKE_MS;
        if (k >= 1) this.shakes.delete(id);
        else {
          opts.offsetX = Math.sin(k * Math.PI * 7) * 5 * (1 - k);
          tint = RED;
        }
      }
      if (comp.type === 'ball') {
        if (this.runState === 'running' && this.runStartAt >= 0) {
          const k = (now - this.runStartAt) / GO_MS;
          if (k < 1) scale *= 1 + 0.24 * Math.sin(Math.PI * Math.min(1, k * 1.6));
        }
        if (this.failAt >= 0) {
          const k = (now - this.failAt) / FAIL_FLASH_MS;
          if (reduced) tint = 0xff7a7a;
          else if (k < 1) {
            opts.offsetX = Math.sin(k * 40) * 4 * (1 - k);
            tint = Math.floor(k * 7) % 2 === 0 ? 0xff3b47 : null;
          } else tint = 0xff8a8a;
        }
      }
      opts.scale = scale;
      layoutPartView(view, comp, opts);
      if (drag && drag.id === id) tint = drag.reason ? RED : null;
      setViewTint(view, tint);

      if (comp.type === 'ball') {
        ballXY = { x: view.main.x, y: view.main.y };
        if (!editing && !reduced) this.applySquash(view, now);
      } else if (comp.type === 'basket' && !editing && !reduced && this.basketAt >= 0) {
        this.applyWobble(view, now);
      }

      // Overlays.
      if (comp.type === 'fan') {
        const mode = editing ? 'edit' : st?.active ? 'active' : 'idle';
        drawFanZone(under, comp, mode, t, reduced);
      } else if (comp.type === 'magnet') {
        if (st?.active) drawMagnetField(under, comp, t, reduced);
        else if (editing && !reduced) drawMagnetShimmer(under, comp, t);
      } else if (comp.type === 'conveyor') {
        drawConveyorTreads(over, comp, (st ? st.phase : 0) + (this.phaseBase.get(id) ?? 0));
      }
    }

    if (editing) this.applyResetTween(now);
    this.renderDying(now);
    this.renderRejectFx(now);

    // Start marker.
    const ball = [...this.comps.values()].find((c) => c.type === 'ball');
    if (this.startMarker) {
      if (ball && editing) {
        const p = toWorld(drag && drag.id === ball.id && drag.candidate ? drag.candidate : ball);
        this.startMarker.setVisible(true).setPosition(p.x, p.y).setRotation(reduced ? 0 : t * 0.6);
      } else {
        this.startMarker.setVisible(false);
      }
    }

    // Selection (gentle pulse).
    const selId = this.model.selectedId;
    if (editing && selId) {
      const hit = this.model.find(selId);
      if (hit) {
        const comp = drag && drag.id === selId && drag.candidate ? drag.candidate : hit.comp;
        const bad = drag && drag.id === selId && drag.reason;
        const color = bad ? RED : CYAN;
        const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 4.2);
        drawOutline(over, comp, color, (hit.locked ? 0.12 : 0.18) + 0.16 * pulse, 7 + 4 * pulse, 4);
        drawOutline(over, comp, color, (hit.locked ? 0.5 : 0.85) + 0.15 * pulse, 2.5, 4);
        if (comp.type === 'magnet') drawMagnetRadius(under, comp);
        if (comp.type === 'gear') drawGearDirection(over, comp);
        if (comp.type === 'fan') drawFanZone(under, comp, 'edit', t, reduced);
      }
    }

    // Ghost (bobs gently under the pointer; the outline marks the exact footprint).
    if (this.ghost) {
      const g = this.ghost;
      layoutPartView(g.view, g.comp, { offsetY: reduced ? 0 : Math.sin(t * 5) * 2.5 });
      drawOutline(over, g.comp, g.reason ? RED : CYAN, 0.9, 2, 4);
      if (g.comp.type === 'fan') drawFanZone(under, g.comp, 'edit', t, reduced);
      if (g.comp.type === 'magnet') drawMagnetRadius(under, g.comp);
    }

    this.ghostPaths?.update(deltaMs, {
      on: this.ghostPathOn,
      running: this.runState === 'running',
      reduced,
    });
    this.renderRunFx(over, trailG, ballXY, now);
    this.renderSuccess(over, t);
    this.fx?.update(dt);
  }

  private applySquash(view: PartView, now: number): void {
    const sq = this.squash;
    if (!sq) return;
    const k = (now - sq.start) / SQUASH_MS;
    if (k >= 1) {
      this.squash = null;
      return;
    }
    const s = sq.amount * Math.sin(Math.PI * k);
    const base = view.main.scaleX;
    // The body is radially symmetric: rotating it to the normal is invisible,
    // and lets the x-scale squash along the impact normal.
    view.main.setRotation(sq.angle).setScale(base * (1 - s), base * (1 + 0.55 * s));
    view.seam?.setScale(base * (1 - s));
    view.gloss?.setScale(base * (1 - 0.4 * s));
  }

  private applyWobble(view: PartView, now: number): void {
    const k = (now - this.basketAt) / WOBBLE_MS;
    if (k >= 1) return;
    const w = Math.sin(k * Math.PI * 5) * (1 - k) * 0.07;
    for (const o of [view.main, view.front]) {
      if (!o) continue;
      const s = o.scaleX;
      o.setScale(s * (1 + w), s * (1 - 0.8 * w));
    }
  }

  private applyResetTween(now: number): void {
    const tw = this.resetTween;
    if (!tw) return;
    const k = (now - tw.start) / RESET_TWEEN_MS;
    if (k >= 1) {
      this.resetTween = null;
      return;
    }
    const e = easeOut(clamp01(k));
    for (const [id, view] of this.views) {
      const from = tw.from.get(id);
      if (!from || from.length !== view.objects.length) continue;
      view.objects.forEach((o, i) => {
        const f = from[i];
        if (!f) return;
        o.setPosition(f.x + (o.x - f.x) * e, f.y + (o.y - f.y) * e);
        o.setRotation(lerpAngle(f.rotation, o.rotation, e));
        o.setScale(f.sx + (o.scaleX - f.sx) * e, f.sy + (o.scaleY - f.sy) * e);
      });
    }
  }

  private renderDying(now: number): void {
    if (this.dying.length === 0) return;
    this.dying = this.dying.filter((d) => {
      const k = (now - d.start) / REMOVE_MS;
      if (k >= 1) {
        for (const o of d.objects) o.destroy();
        return false;
      }
      const s = 1 - 0.7 * k * k;
      d.objects.forEach((o, i) => {
        const p = d.poses[i];
        if (!p) return;
        o.setScale(p.sx * s, p.sy * s).setAlpha(p.alpha * (1 - k));
      });
      return true;
    });
  }

  private renderRejectFx(now: number): void {
    const r = this.rejectFx;
    if (!r) return;
    const k = (now - r.start) / SHAKE_MS;
    if (k >= 1) {
      this.clearRejectFx();
      return;
    }
    layoutPartView(r.view, r.comp, { offsetX: Math.sin(k * Math.PI * 7) * 6 * (1 - k) });
    setViewAlpha(r.view, 0.7 * (k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4));
  }

  private renderRunFx(
    over: Phaser.GameObjects.Graphics,
    trailG: Phaser.GameObjects.Graphics,
    ball: { x: number; y: number } | null,
    now: number
  ): void {
    if (this.reducedMotion || this.runState === 'editing' || !ball) {
      this.trail = [];
      return;
    }
    // "Go" ring on run start.
    if (this.runState === 'running' && this.runStartAt >= 0) {
      const k = (now - this.runStartAt) / GO_MS;
      if (k < 1) {
        over.lineStyle(3, CYAN, 0.85 * (1 - k));
        over.strokeCircle(ball.x, ball.y, BALL_RADIUS + 4 + 34 * easeOut(k));
        over.lineStyle(2, 0xffffff, 0.6 * (1 - k));
        over.strokeCircle(ball.x, ball.y, BALL_RADIUS + 2 + 18 * easeOut(k));
      }
    }
    // Fading motion trail.
    if (this.runState === 'running') {
      this.trail.push({ x: ball.x, y: ball.y });
      if (this.trail.length > TRAIL_LEN) this.trail.shift();
    } else if (this.trail.length > 0) {
      this.trail.shift();
    }
    const n = this.trail.length;
    for (let i = 0; i < n - 1; i++) {
      const p = this.trail[i];
      if (!p) continue;
      const f = (i + 1) / n;
      trailG.fillStyle(0xffd0d0, 0.26 * f);
      trailG.fillCircle(p.x, p.y, BALL_RADIUS * (0.3 + 0.6 * f));
    }
  }

  private renderSuccess(over: Phaser.GameObjects.Graphics, t: number): void {
    const glow = this.basketGlow;
    const basket = this.basketComp();
    if (!glow || !basket) return;
    if (this.successAt < 0 || this.runState === 'editing') {
      glow.setVisible(false);
      return;
    }
    const p = toWorld(basket);
    const k = (this.clockMs - this.successAt) / 1000;
    const pulse = this.reducedMotion ? 0.75 : 0.55 + 0.25 * Math.sin(t * 5);
    const grow = this.reducedMotion ? 1 : 0.6 + 0.4 * easeOut(clamp01(k / 0.4));
    glow
      .setVisible(true)
      .setPosition(p.x, p.y - 6)
      .setTint(0x44d878)
      .setAlpha(pulse)
      .setScale((1.9 * grow) / RES, (1.5 * grow) / RES);

    // Motion-line burst above the rim (like the reference).
    if (k < 1.2) {
      const g = this.reducedMotion ? 1 : Math.min(1, k / 0.25);
      const alpha = this.reducedMotion ? 0.9 : Math.max(0, 1 - Math.max(0, k - 0.6) / 0.6);
      over.lineStyle(3, 0xffffff, alpha);
      const top = p.y - 48;
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.42;
        const r0 = 16 + 8 * g;
        const r1 = r0 + 18 * g;
        over.lineBetween(
          p.x + Math.cos(a) * r0,
          top + Math.sin(a) * r0,
          p.x + Math.cos(a) * r1,
          top + Math.sin(a) * r1
        );
      }
    }
  }
}
