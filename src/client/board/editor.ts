/**
 * Editable board state (no Phaser): parts, selection, history and placement
 * rules. Placement checks use the same geometry helpers as validation.ts so
 * anything accepted here passes validateSolution / validateBlueprint.
 */
import {
  CATALOG,
  GRID_SNAP,
  LIMITS,
  ROTATION_STEP_DEG,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  blankBlueprint,
  cloneComponent,
  componentLength,
  deepCloneBlueprint,
  type BlueprintComponent,
  type ComponentType,
  type MachineBlueprint,
  type PlaceableType,
  type Solution,
} from '../../shared/blueprint.ts';
import { findOverlaps, footprintOf, insideBoard, normalizeDegrees, snap } from '../../shared/geometry.ts';
import type { BoardMode, BoardSelection } from './contract.ts';

export type EditResult = { ok: true; status: string } | { ok: false; reason: string };

const HISTORY_LIMIT = 100;
const POS_PRECISION = 1e5;

function roundNorm(v: number): number {
  return Math.round(v * POS_PRECISION) / POS_PRECISION;
}

export function labelOf(type: ComponentType): string {
  return CATALOG[type].label;
}

export class EditorModel {
  mode: BoardMode = 'play';
  base: MachineBlueprint = blankBlueprint();
  parts: BlueprintComponent[] = [];
  selectedId: string | null = null;
  snapOn = true;
  private undoStack: BlueprintComponent[][] = [];
  private redoStack: BlueprintComponent[][] = [];
  private idCounter = 0;

  load(blueprint: MachineBlueprint, mode: BoardMode, solution: Solution | null | undefined): void {
    this.mode = mode;
    this.base = deepCloneBlueprint(blueprint);
    this.parts =
      mode === 'build'
        ? this.base.components.map(cloneComponent)
        : (solution?.parts ?? []).map(cloneComponent);
    this.selectedId = null;
    this.undoStack = [];
    this.redoStack = [];
    this.idCounter = 0;
  }

  // ---------------------------------------------------------------------------
  // Queries
  // ---------------------------------------------------------------------------
  fixed(): readonly BlueprintComponent[] {
    return this.mode === 'play' ? this.base.components : [];
  }

  all(): BlueprintComponent[] {
    return [...this.fixed(), ...this.parts];
  }

  find(id: string): { comp: BlueprintComponent; locked: boolean } | null {
    const p = this.parts.find((c) => c.id === id);
    if (p) return { comp: p, locked: false };
    const f = this.fixed().find((c) => c.id === id);
    return f ? { comp: f, locked: true } : null;
  }

  selection(): BoardSelection {
    if (!this.selectedId) return null;
    const hit = this.find(this.selectedId);
    return hit ? { id: hit.comp.id, type: hit.comp.type, locked: hit.locked } : null;
  }

  selected(): BlueprintComponent | null {
    const hit = this.selectedId ? this.find(this.selectedId) : null;
    return hit && !hit.locked ? hit.comp : null;
  }

  isProtected(c: BlueprintComponent): boolean {
    return c.type === 'ball' || c.type === 'basket';
  }

  budgetLeft(type: PlaceableType): number {
    if (this.mode === 'build') return LIMITS.maxComponents - this.parts.length;
    const used = this.parts.filter((p) => p.type === type).length;
    return (this.base.inventory[type] ?? 0) - used;
  }

  canAdd(type: PlaceableType): string | null {
    if (this.mode === 'build') {
      return this.parts.length >= LIMITS.maxComponents ? `At most ${LIMITS.maxComponents} parts on a machine` : null;
    }
    if (this.budgetLeft(type) <= 0) return `No ${labelOf(type)} parts left`;
    if (this.parts.length >= LIMITS.maxSolutionParts) return `At most ${LIMITS.maxSolutionParts} parts`;
    return null;
  }

  /** Reason the candidate cannot be at its position, or null if it can. */
  check(candidate: BlueprintComponent): string | null {
    if (candidate.x < 0 || candidate.x > 1 || candidate.y < 0 || candidate.y > 1) return 'Outside the board';
    if (!insideBoard(footprintOf(candidate))) return 'Outside the board';
    const others = this.all().filter((c) => c.id !== candidate.id);
    const hits = findOverlaps(candidate, others);
    const first = hits[0];
    if (first !== undefined) {
      const hit = others.find((c) => c.id === first);
      return `Overlaps the ${hit ? labelOf(hit.type).toLowerCase() : 'part'}`;
    }
    return null;
  }

  /** Candidate copy of `c` centred on world point (snapped when snap is on). */
  movedTo(c: BlueprintComponent, wx: number, wy: number, useSnap = this.snapOn): BlueprintComponent {
    const x = useSnap ? snap(wx, GRID_SNAP) : wx;
    const y = useSnap ? snap(wy, GRID_SNAP) : wy;
    const out = cloneComponent(c);
    out.x = roundNorm(x / WORLD_WIDTH);
    out.y = roundNorm(y / WORLD_HEIGHT);
    return out;
  }

  /** New part candidate. Pass an id for previews so no real id is consumed. */
  newPart(type: PlaceableType, wx: number, wy: number, id?: string): BlueprintComponent {
    return this.movedTo({ id: id ?? this.newId(), type, x: 0, y: 0, rotation: 0 }, wx, wy);
  }

  private newId(): string {
    const used = new Set(this.all().map((c) => c.id));
    this.idCounter++;
    while (used.has(`p${this.idCounter}`)) this.idCounter++;
    return `p${this.idCounter}`;
  }

  // ---------------------------------------------------------------------------
  // Edits
  // ---------------------------------------------------------------------------
  place(type: PlaceableType, wx: number, wy: number): EditResult & { id?: string } {
    const blocked = this.canAdd(type);
    if (blocked) return { ok: false, reason: blocked };
    const c = this.newPart(type, wx, wy);
    const bad = this.check(c);
    if (bad) return { ok: false, reason: bad };
    this.pushHistory();
    this.parts.push(c);
    this.selectedId = c.id;
    return { ok: true, status: `${labelOf(type)} placed`, id: c.id };
  }

  /** Replace an editable part with a candidate after checking it. */
  commit(candidate: BlueprintComponent, status: string): EditResult {
    const idx = this.parts.findIndex((p) => p.id === candidate.id);
    if (idx < 0) return { ok: false, reason: 'Fixed challenge part' };
    const bad = this.check(candidate);
    if (bad) return { ok: false, reason: bad };
    this.pushHistory();
    this.parts[idx] = cloneComponent(candidate);
    return { ok: true, status };
  }

  move(id: string, wx: number, wy: number, useSnap = this.snapOn): EditResult {
    const hit = this.find(id);
    if (!hit || hit.locked) return { ok: false, reason: 'Fixed challenge part' };
    return this.commit(this.movedTo(hit.comp, wx, wy, useSnap), `${labelOf(hit.comp.type)} moved`);
  }

  rotate(direction: 1 | -1): EditResult {
    const c = this.editableSelection();
    if (!c.ok) return c;
    const comp = c.comp;
    if (comp.type === 'ball' || comp.type === 'gear' || comp.type === 'basket') {
      return { ok: false, reason: `The ${labelOf(comp.type).toLowerCase()} does not rotate` };
    }
    const next = cloneComponent(comp);
    next.rotation = normalizeDegrees(comp.rotation + direction * ROTATION_STEP_DEG);
    return this.commit(next, `Rotated to ${next.rotation}°`);
  }

  flip(): EditResult {
    const c = this.editableSelection();
    if (!c.ok) return c;
    const comp = c.comp;
    const next = cloneComponent(comp);
    if (comp.type === 'conveyor' || comp.type === 'gear') {
      const dir = comp.config?.direction === -1 ? 1 : -1;
      next.config = { ...next.config, direction: dir };
      const msg =
        comp.type === 'conveyor'
          ? `Conveyor runs ${dir === 1 ? 'forward' : 'reversed'}`
          : `Gear spins ${dir === 1 ? 'clockwise' : 'counter-clockwise'}`;
      return this.commit(next, msg);
    }
    if (comp.type === 'magnet') {
      const mode = comp.config?.mode === 'repel' ? 'attract' : 'repel';
      next.config = { ...next.config, mode };
      return this.commit(next, `Magnet set to ${mode}`);
    }
    return { ok: false, reason: `The ${labelOf(comp.type).toLowerCase()} has no direction to flip` };
  }

  resize(delta: number): EditResult {
    const c = this.editableSelection();
    if (!c.ok) return c;
    const comp = c.comp;
    const range = CATALOG[comp.type].length;
    if (!range) return { ok: false, reason: `The ${labelOf(comp.type).toLowerCase()} has a fixed size` };
    const cur = componentLength(comp);
    const len = Math.round(Math.max(range.min, Math.min(range.max, cur + delta)));
    if (len === cur) return { ok: false, reason: delta > 0 ? 'Already at maximum length' : 'Already at minimum length' };
    const next = cloneComponent(comp);
    next.config = { ...next.config, length: len };
    return this.commit(next, `Length ${len}`);
  }

  nudge(dx: number, dy: number): EditResult {
    const c = this.editableSelection();
    if (!c.ok) return c;
    const comp = c.comp;
    const wx = comp.x * WORLD_WIDTH + dx;
    const wy = comp.y * WORLD_HEIGHT + dy;
    return this.commit(this.movedTo(comp, wx, wy, false), `${labelOf(comp.type)} moved`);
  }

  remove(): EditResult {
    const c = this.editableSelection();
    if (!c.ok) return c;
    const comp = c.comp;
    if (this.mode === 'build' && this.isProtected(comp)) {
      return { ok: false, reason: `The ${labelOf(comp.type).toLowerCase()} can't be removed` };
    }
    this.pushHistory();
    this.parts = this.parts.filter((p) => p.id !== comp.id);
    this.selectedId = null;
    return { ok: true, status: `${labelOf(comp.type)} removed` };
  }

  /** Cycle selection through editable parts. */
  cycle(direction: 1 | -1): BlueprintComponent | null {
    if (this.parts.length === 0) return null;
    const idx = this.parts.findIndex((p) => p.id === this.selectedId);
    const n = this.parts.length;
    const next = idx < 0 ? (direction === 1 ? 0 : n - 1) : (idx + direction + n) % n;
    const c = this.parts[next] ?? null;
    this.selectedId = c ? c.id : null;
    return c;
  }

  private editableSelection(): { ok: true; comp: BlueprintComponent } | { ok: false; reason: string } {
    if (!this.selectedId) return { ok: false, reason: 'Select a part first' };
    const hit = this.find(this.selectedId);
    if (!hit) return { ok: false, reason: 'Select a part first' };
    if (hit.locked) return { ok: false, reason: 'Fixed challenge part' };
    return { ok: true, comp: hit.comp };
  }

  // ---------------------------------------------------------------------------
  // History
  // ---------------------------------------------------------------------------
  private pushHistory(): void {
    this.undoStack.push(this.parts.map(cloneComponent));
    if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift();
    this.redoStack = [];
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  undo(): boolean {
    const prev = this.undoStack.pop();
    if (!prev) return false;
    this.redoStack.push(this.parts.map(cloneComponent));
    this.parts = prev;
    this.fixSelection();
    return true;
  }

  redo(): boolean {
    const next = this.redoStack.pop();
    if (!next) return false;
    this.undoStack.push(this.parts.map(cloneComponent));
    this.parts = next;
    this.fixSelection();
    return true;
  }

  private fixSelection(): void {
    if (this.selectedId && !this.find(this.selectedId)) this.selectedId = null;
  }

  // ---------------------------------------------------------------------------
  // Output
  // ---------------------------------------------------------------------------
  blueprint(): MachineBlueprint {
    const bp = deepCloneBlueprint(this.base);
    if (this.mode === 'build') bp.components = this.parts.map(cloneComponent);
    return bp;
  }

  solution(): Solution {
    return { parts: this.mode === 'play' ? this.parts.map(cloneComponent) : [] };
  }

  editableParts(): BlueprintComponent[] {
    return this.parts.map(cloneComponent);
  }
}
