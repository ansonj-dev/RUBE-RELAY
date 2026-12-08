/**
 * Validation for untrusted blueprint / solution / text payloads.
 * Used by the client for quick feedback and by the server at every boundary.
 */
import {
  CATALOG,
  DIFFICULTIES,
  LIMITS,
  PLACEABLE_TYPES,
  SCHEMA_VERSION,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  countByType,
  inventoryTotal,
  isComponentType,
  isPlaceableType,
  type BlueprintComponent,
  type ComponentConfig,
  type Difficulty,
  type Inventory,
  type MachineBlueprint,
  type Solution,
} from './blueprint.ts';
import { findOverlaps, footprintOf, insideBoard } from './geometry.ts';

export type Result<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const ID_RE = /^[A-Za-z0-9_-]{1,32}$/;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function finiteIn(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
}

function parseConfig(
  type: BlueprintComponent['type'],
  raw: unknown,
  errors: string[],
  where: string
): ComponentConfig | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (!isRecord(raw)) {
    errors.push(`${where}: config must be an object`);
    return undefined;
  }
  const entry = CATALOG[type];
  const out: ComponentConfig = {};
  for (const key of Object.keys(raw)) {
    const val = raw[key];
    if (key === 'length' && entry.length) {
      if (!finiteIn(val, entry.length.min, entry.length.max)) {
        errors.push(`${where}: length out of range`);
      } else out.length = Math.round(val);
    } else if (key === 'direction' && (type === 'conveyor' || type === 'gear')) {
      if (val !== 1 && val !== -1) errors.push(`${where}: direction must be 1 or -1`);
      else out.direction = val;
    } else if (key === 'mode' && type === 'magnet') {
      if (val !== 'attract' && val !== 'repel') errors.push(`${where}: invalid magnet mode`);
      else out.mode = val;
    } else {
      errors.push(`${where}: unknown config key "${key}"`);
    }
  }
  return Object.keys(out).length ? out : undefined;
}

export function parseComponent(raw: unknown, errors: string[], where: string): BlueprintComponent | null {
  if (!isRecord(raw)) {
    errors.push(`${where}: must be an object`);
    return null;
  }
  const { id, type, x, y, rotation, config } = raw;
  if (typeof id !== 'string' || !ID_RE.test(id)) {
    errors.push(`${where}: invalid id`);
    return null;
  }
  if (typeof type !== 'string' || !isComponentType(type)) {
    errors.push(`${where}: unknown component type`);
    return null;
  }
  if (!finiteIn(x, 0, 1) || !finiteIn(y, 0, 1)) {
    errors.push(`${where}: position must be within 0..1`);
    return null;
  }
  if (!finiteIn(rotation, -360, 360)) {
    errors.push(`${where}: rotation out of range`);
    return null;
  }
  const out: BlueprintComponent = { id, type, x, y, rotation };
  const cfg = parseConfig(type, config, errors, where);
  if (cfg) out.config = cfg;
  return out;
}

function parseInventory(raw: unknown, errors: string[]): Inventory {
  const inv: Inventory = {};
  if (!isRecord(raw)) {
    errors.push('inventory must be an object');
    return inv;
  }
  for (const key of Object.keys(raw)) {
    const val = raw[key];
    if (!isPlaceableType(key)) {
      errors.push(`inventory: "${key}" is not a placeable part`);
      continue;
    }
    if (typeof val !== 'number' || !Number.isInteger(val) || val < 0 || val > LIMITS.maxInventoryPerType) {
      errors.push(`inventory: ${key} count must be 0..${LIMITS.maxInventoryPerType}`);
      continue;
    }
    if (val > 0) inv[key] = val;
  }
  if (inventoryTotal(inv) > LIMITS.maxSolutionParts) {
    errors.push(`inventory: at most ${LIMITS.maxSolutionParts} parts in total`);
  }
  return inv;
}

export function validateBlueprint(raw: unknown): Result<MachineBlueprint> {
  const errors: string[] = [];
  if (!isRecord(raw)) return { ok: false, errors: ['blueprint must be an object'] };
  let bytes: number;
  try {
    bytes = JSON.stringify(raw).length;
  } catch {
    return { ok: false, errors: ['blueprint is not serializable'] };
  }
  if (bytes > LIMITS.maxBlueprintBytes) errors.push('blueprint is too large');
  if (raw.schemaVersion !== SCHEMA_VERSION) errors.push('unsupported schemaVersion');
  const world = raw.world;
  if (!isRecord(world) || world.width !== WORLD_WIDTH || world.height !== WORLD_HEIGHT) {
    errors.push('world size mismatch');
  }
  if (!Array.isArray(raw.components)) {
    return { ok: false, errors: [...errors, 'components must be an array'] };
  }
  if (raw.components.length > LIMITS.maxComponents) {
    errors.push(`at most ${LIMITS.maxComponents} components`);
  }
  const components: BlueprintComponent[] = [];
  const ids = new Set<string>();
  raw.components.slice(0, LIMITS.maxComponents).forEach((c, i) => {
    const parsed = parseComponent(c, errors, `component ${i + 1}`);
    if (!parsed) return;
    if (ids.has(parsed.id)) errors.push(`duplicate id "${parsed.id}"`);
    ids.add(parsed.id);
    components.push(parsed);
  });
  const counts = countByType(components);
  if (counts.ball !== 1) errors.push('machine needs exactly one ball');
  if (counts.basket !== 1) errors.push('machine needs exactly one basket');
  const start = typeof raw.startComponentId === 'string' ? raw.startComponentId : '';
  const target = typeof raw.targetComponentId === 'string' ? raw.targetComponentId : '';
  if (components.find((c) => c.id === start)?.type !== 'ball') errors.push('startComponentId must reference the ball');
  if (components.find((c) => c.id === target)?.type !== 'basket') errors.push('targetComponentId must reference the basket');
  const inventory = parseInventory(raw.inventory, errors);
  for (const c of components) {
    if (!insideBoard(footprintOf(c))) errors.push(`"${c.id}" is outside the board`);
  }
  for (let i = 0; i < components.length; i++) {
    const c = components[i];
    if (!c) continue;
    const hits = findOverlaps(c, components.slice(i + 1));
    if (hits.length) errors.push(`"${c.id}" overlaps "${hits[0]}"`);
  }
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      schemaVersion: SCHEMA_VERSION,
      world: { width: WORLD_WIDTH, height: WORLD_HEIGHT },
      components,
      inventory,
      startComponentId: start,
      targetComponentId: target,
    },
  };
}

/** Validates solver parts against a (trusted, already validated) blueprint. */
export function validateSolution(raw: unknown, blueprint: MachineBlueprint): Result<Solution> {
  const errors: string[] = [];
  if (!isRecord(raw) || !Array.isArray(raw.parts)) return { ok: false, errors: ['solution.parts must be an array'] };
  if (raw.parts.length > LIMITS.maxSolutionParts) return { ok: false, errors: ['too many parts'] };
  const fixedIds = new Set(blueprint.components.map((c) => c.id));
  const parts: BlueprintComponent[] = [];
  const ids = new Set<string>();
  raw.parts.forEach((p, i) => {
    const parsed = parseComponent(p, errors, `part ${i + 1}`);
    if (!parsed) return;
    if (!isPlaceableType(parsed.type)) {
      errors.push(`part ${i + 1}: ${parsed.type} cannot be placed`);
      return;
    }
    if (fixedIds.has(parsed.id) || ids.has(parsed.id)) errors.push(`part ${i + 1}: duplicate id`);
    ids.add(parsed.id);
    parts.push(parsed);
  });
  const counts = countByType(parts);
  for (const t of PLACEABLE_TYPES) {
    if ((counts[t] ?? 0) > (blueprint.inventory[t] ?? 0)) errors.push(`too many ${t} parts for this challenge`);
  }
  const all = [...blueprint.components, ...parts];
  for (const p of parts) {
    if (!insideBoard(footprintOf(p))) errors.push(`"${p.id}" is outside the board`);
    const hits = findOverlaps(p, all);
    if (hits.length) errors.push(`"${p.id}" overlaps "${hits[0]}"`);
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { parts } };
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------
const URL_RE = /(https?:\/\/|www\.|\.(com|net|org|io|gg|ly)\b)/i;

/** Strip control characters / angle brackets and collapse whitespace. */
export function sanitizeText(raw: string): string {
  let out = '';
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    const invisible =
      code < 0x20 ||
      (code >= 0x7f && code <= 0x9f) ||
      (code >= 0x200b && code <= 0x200f) ||
      (code >= 0x2028 && code <= 0x202e);
    out += invisible ? ' ' : ch;
  }
  return out
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function validateTitle(raw: unknown): Result<string> {
  if (typeof raw !== 'string') return { ok: false, errors: ['title is required'] };
  const t = sanitizeText(raw);
  if (t.length < LIMITS.titleMin) return { ok: false, errors: [`title needs at least ${LIMITS.titleMin} characters`] };
  if (t.length > LIMITS.titleMax) return { ok: false, errors: [`title must be ${LIMITS.titleMax} characters or fewer`] };
  if (URL_RE.test(t)) return { ok: false, errors: ['links are not allowed in titles'] };
  return { ok: true, value: t };
}

export function validateDescription(raw: unknown): Result<string> {
  if (raw === undefined || raw === null || raw === '') return { ok: true, value: '' };
  if (typeof raw !== 'string') return { ok: false, errors: ['description must be text'] };
  const d = sanitizeText(raw);
  if (d.length > LIMITS.descriptionMax) {
    return { ok: false, errors: [`description must be ${LIMITS.descriptionMax} characters or fewer`] };
  }
  if (URL_RE.test(d)) return { ok: false, errors: ['links are not allowed in descriptions'] };
  return { ok: true, value: d };
}

export function validateDifficulty(raw: unknown): Result<Difficulty> {
  if (typeof raw === 'string' && (DIFFICULTIES as readonly string[]).includes(raw)) {
    const found = DIFFICULTIES.find((d) => d === raw);
    if (found) return { ok: true, value: found };
  }
  return { ok: false, errors: ['difficulty must be easy, medium or hard'] };
}
