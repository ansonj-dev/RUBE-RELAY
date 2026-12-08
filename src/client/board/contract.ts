/**
 * Board contract (FROZEN, owned by lead). The Phaser board is implemented in
 * src/client/board/** by the physics agent and consumed by the UI via
 * `createBoard` exported from src/client/board/index.ts.
 *
 * Modes
 *  - 'play':  blueprint components are locked. The player adds parts from
 *             blueprint.inventory (budget enforced by the board).
 *  - 'build': the creator edits blueprint.components directly (ball and basket
 *             can be moved but never deleted; other parts can be added freely up
 *             to LIMITS.maxComponents).
 *
 * The board never talks to the server. React-free: the UI is plain DOM.
 */
import type {
  BlueprintComponent,
  ComponentType,
  MachineBlueprint,
  PlaceableType,
  Solution,
} from '../../shared/blueprint.ts';
import type { SimEvent, SimOutcome } from '../../shared/sim/types.ts';

export type BoardMode = 'play' | 'build';
export type RunState = 'editing' | 'running' | 'finished';

export type BoardSelection = {
  id: string;
  type: ComponentType;
  /** True for fixed challenge parts in play mode (cannot be moved / rotated / deleted). */
  locked: boolean;
} | null;

export type BoardLoadOptions = {
  blueprint: MachineBlueprint;
  mode: BoardMode;
  /** Play mode: restore previously placed solver parts. */
  solution?: Solution | null;
};

export type BoardEventMap = {
  /** Emitted when the Phaser scene is created and ready for load(). */
  ready: undefined;
  selectionChanged: BoardSelection;
  /**
   * Editable parts changed. Play mode: solver parts. Build mode: full
   * blueprint component list (including ball and basket).
   */
  partsChanged: { parts: BlueprintComponent[] };
  runStateChanged: { state: RunState };
  runFinished: { outcome: SimOutcome; solution: Solution };
  simEvent: SimEvent;
  /** A placement / move was rejected (overlap, out of bounds, budget). */
  placementRejected: { reason: string };
  historyChanged: { canUndo: boolean; canRedo: boolean };
  /** Short human-readable text for an aria-live status region. */
  status: { message: string };
  /** Palette arming changed from inside the board (e.g. after a tap-to-place). */
  armedChanged: { type: PlaceableType | null };
  /**
   * Ball motion for audio, ~20 Hz while running plus a final {0,false} when
   * the run stops. `speed` is world units / s; `rolling` is true while the
   * ball is in rolling contact with a surface (not airborne, not riding a
   * belt without spinning). Derived from snapshots; never affects the sim.
   */
  ballMotion: { speed: number; rolling: boolean };
};

export type BoardEventName = keyof BoardEventMap;
export type BoardListener<K extends BoardEventName> = (payload: BoardEventMap[K]) => void;

export interface BoardController {
  load(options: BoardLoadOptions): void;

  /** Arm a part for tap/click-to-place. null disarms. */
  setArmedPart(type: PlaceableType | null): void;
  /**
   * Begin a drag that originated on a DOM palette tile. The board tracks the
   * pointer on window until pointerup and places the part if released over a
   * valid board location.
   */
  beginPaletteDrag(type: PlaceableType, event: PointerEvent): void;

  rotateSelected(direction: 1 | -1): void;
  /** Toggle conveyor / gear direction or magnet mode for the selected part. */
  flipSelected(): void;
  /** Change length of selected ramp / lever / conveyor by delta world units. */
  resizeSelected(delta: number): void;
  /** Keyboard nudge in world units. */
  nudgeSelected(dx: number, dy: number): void;
  deleteSelected(): void;
  selectNext(direction: 1 | -1): void;
  /** Select a component by id (locked parts are selectable for inspection). Unknown id clears. */
  select(id: string | null): void;
  clearSelection(): void;

  undo(): void;
  redo(): void;

  run(): void;
  /** Stop any run and rebuild the world from the editable state. */
  reset(): void;
  setFast(on: boolean): void;
  setSnap(on: boolean): void;
  setReducedMotion(on: boolean): void;
  /**
   * "Ghost path": after a run, while editing, draw the ball path of the last
   * run (and the best successful run of this load) as faint trails so the
   * player can see how an edit changes the route. Default on. Cleared by load().
   */
  setGhostPath(on: boolean): void;

  getRunState(): RunState;
  /** Current editable blueprint (build mode returns edited components). */
  getBlueprint(): MachineBlueprint;
  /** Current solver parts (play mode). */
  getSolution(): Solution;

  on<K extends BoardEventName>(event: K, listener: BoardListener<K>): () => void;
  destroy(): void;
}

export type CreateBoard = (parent: HTMLElement) => BoardController;
