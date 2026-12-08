import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG,
  GRID_SNAP,
  PLACEABLE_TYPES,
  ROTATION_STEP_DEG,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  componentLength,
  inventoryTotal,
  type BlueprintComponent,
  type ComponentType,
  type Solution,
} from '../blueprint.ts';
import { runToCompletion } from '../sim/engine.ts';
import { validateBlueprint, validateDescription, validateSolution, validateTitle } from '../validation.ts';
import { DAILY_POOL, ONBOARDING_STEPS, SAMPLE_CHALLENGES, type BuiltInLevel } from './index.ts';

const ALL: BuiltInLevel[] = [...DAILY_POOL, ...SAMPLE_CHALLENGES];
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** How far (world units, along x) every solution part is nudged in the robustness check. */
const NUDGE = 10;
/** Share of nudged variants that must still succeed: all of them below hard. */
const MIN_NUDGE_SUCCESS: Record<BuiltInLevel['difficulty'], number> = { easy: 1, medium: 1, hard: 0.75 };
/** Step of the editor's Longer / Shorter buttons. */
const RESIZE_STEP = 20;

function shifted(parts: readonly BlueprintComponent[], dx: number, only?: number): Solution {
  return {
    parts: parts.map((p, i) => (only === undefined || i === only ? { ...p, x: p.x + dx / WORLD_WIDTH } : { ...p })),
  };
}

/** Each part nudged alone by ±NUDGE, plus all parts together (when there are several). */
function nudgedVariants(level: BuiltInLevel): { label: string; solution: Solution }[] {
  const parts = level.solution.parts;
  const out: { label: string; solution: Solution }[] = [];
  for (const dx of [-NUDGE, NUDGE]) {
    parts.forEach((p, i) => out.push({ label: `${p.id} ${dx > 0 ? '+' : ''}${dx}`, solution: shifted(parts, dx, i) }));
    if (parts.length > 1) out.push({ label: `all ${dx > 0 ? '+' : ''}${dx}`, solution: shifted(parts, dx) });
  }
  return out;
}

function nearMultiple(v: number, step: number): boolean {
  return Math.abs(v / step - Math.round(v / step)) < 0.01;
}

test('daily pool has 7 levels with a sensible difficulty curve', () => {
  assert.equal(DAILY_POOL.length, 7);
  const hard = DAILY_POOL.filter((l) => l.difficulty === 'hard').length;
  assert.ok(hard >= 1 && hard <= 2, `hard levels: ${hard}`);
  const first = DAILY_POOL[0];
  assert.ok(first);
  assert.equal(first.title, 'Get the ball into the basket!');
  assert.equal(first.difficulty, 'easy');
  const firstTypes = new Set(first.blueprint.components.map((c) => c.type));
  for (const t of ['ball', 'basket', 'ramp', 'lever', 'gear', 'fan', 'crate'] as const) {
    assert.ok(firstTypes.has(t), `first level shows a ${t}`);
  }
});

test('sample challenges keep the original three first, then the second batch', () => {
  // Order is part of the contract: live records use `sample-<slug>` ids and the
  // server ranks Featured by array position.
  assert.deepEqual(
    SAMPLE_CHALLENGES.map((l) => [l.slug, l.difficulty]),
    [
      ['gravity-flip', 'medium'],
      ['chain-reaction-chaos', 'hard'],
      ['the-big-drop', 'easy'],
      ['bank-shot', 'easy'],
      ['seesaw-express', 'hard'],
      ['backspin', 'medium'],
      ['pinball-wizard', 'hard'],
      ['tail-wind', 'easy'],
      ['hover-bridge', 'hard'],
      ['personal-space', 'medium'],
      ['spin-doctor', 'hard'],
    ]
  );
  const hard = SAMPLE_CHALLENGES.filter((l) => l.difficulty === 'hard').length;
  assert.ok(hard >= 4, `hard samples: ${hard}`);
});

test('hard levels chain several parts from a tight inventory', () => {
  for (const l of ALL.filter((x) => x.difficulty === 'hard')) {
    assert.ok(l.solution.parts.length >= 2, `${l.slug}: hard levels need at least two solution parts`);
    const total = inventoryTotal(l.blueprint.inventory);
    assert.ok(total >= 3 && total <= 5, `${l.slug}: inventory total ${total}`);
  }
});

test('slugs are unique and well formed', () => {
  const slugs = ALL.map((l) => l.slug);
  assert.equal(new Set(slugs).size, slugs.length, 'unique slugs');
  for (const s of slugs) assert.match(s, SLUG_RE);
});

test('every placeable part type appears across the levels, and in at least one known solution', () => {
  const anywhere = new Set<ComponentType>();
  const solved = new Set<ComponentType>();
  for (const l of ALL) {
    for (const c of l.blueprint.components) anywhere.add(c.type);
    for (const t of PLACEABLE_TYPES) if ((l.blueprint.inventory[t] ?? 0) > 0) anywhere.add(t);
    for (const p of l.solution.parts) solved.add(p.type);
  }
  for (const t of PLACEABLE_TYPES) {
    assert.ok(anywhere.has(t), `${t} appears somewhere`);
    assert.ok(solved.has(t), `${t} is needed by some solution`);
  }
});

test('sample challenge solutions use every placeable part type', () => {
  const solved = new Set<ComponentType>();
  for (const l of SAMPLE_CHALLENGES) for (const p of l.solution.parts) solved.add(p.type);
  for (const t of PLACEABLE_TYPES) assert.ok(solved.has(t), `${t} is needed by some sample solution`);
});

test('onboarding copy is short and complete', () => {
  assert.equal(ONBOARDING_STEPS.length, 4);
  for (const s of ONBOARDING_STEPS) assert.ok(s.length > 0 && s.length <= 40, s);
});

for (const level of ALL) {
  test(`level ${level.slug}: valid, needs solving, solution works and tolerates nudges`, (t) => {
    // Text.
    const title = validateTitle(level.title);
    assert.ok(title.ok, `title: ${title.ok ? '' : title.errors.join(', ')}`);
    assert.equal(title.value, level.title, 'title is already sanitized');
    const desc = validateDescription(level.description);
    assert.ok(desc.ok, `description: ${desc.ok ? '' : desc.errors.join(', ')}`);
    assert.equal(desc.value, level.description, 'description is already sanitized');
    assert.ok(level.description.length > 0);

    // Structure.
    const bp = validateBlueprint(level.blueprint);
    assert.ok(bp.ok, `blueprint: ${bp.ok ? '' : bp.errors.join(', ')}`);
    const total = inventoryTotal(level.blueprint.inventory);
    assert.ok(total >= 2 && total <= 6, `inventory total ${total}`);
    const sol = validateSolution(level.solution, level.blueprint);
    assert.ok(sol.ok, `solution: ${sol.ok ? '' : sol.errors.join(', ')}`);
    assert.ok(level.solution.parts.length >= 1);

    // Solution parts are reachable with the editor: grid snap, 15° steps,
    // default length ± resize steps, default direction / magnet mode.
    for (const p of level.solution.parts) {
      assert.ok(nearMultiple(p.x * WORLD_WIDTH, GRID_SNAP), `${p.id} x on grid`);
      assert.ok(nearMultiple(p.y * WORLD_HEIGHT, GRID_SNAP), `${p.id} y on grid`);
      assert.ok(nearMultiple(p.rotation, ROTATION_STEP_DEG), `${p.id} rotation in ${ROTATION_STEP_DEG}° steps`);
      if (p.type === 'gear') assert.equal(p.rotation, 0, 'gears do not rotate');
      const range = CATALOG[p.type].length;
      if (range) {
        const len = componentLength(p);
        assert.ok(len === range.min || len === range.max || nearMultiple(len - range.default, RESIZE_STEP), `${p.id} length ${len}`);
      }
    }

    // Behaviour.
    const unsolved = runToCompletion(level.blueprint, { parts: [] });
    assert.notEqual(unsolved.result, 'success', 'the machine must not solve itself');
    const solved = runToCompletion(level.blueprint, level.solution);
    assert.equal(solved.result, 'success', `known solution: ${solved.result}`);

    // Every part of a multi-part solution matters.
    if (level.solution.parts.length > 1) {
      for (const p of level.solution.parts) {
        const without = runToCompletion(level.blueprint, { parts: level.solution.parts.filter((q) => q !== p) });
        assert.notEqual(without.result, 'success', `solution without ${p.id} should fail`);
      }
    }

    // Robustness: nudged placements stay valid and mostly still succeed.
    const variants = nudgedVariants(level);
    const failed: string[] = [];
    for (const v of variants) {
      const valid = validateSolution(v.solution, level.blueprint);
      if (!valid.ok || runToCompletion(level.blueprint, v.solution).result !== 'success') failed.push(v.label);
    }
    const ok = variants.length - failed.length;
    t.diagnostic(
      `${level.slug} [${level.difficulty}]: solved in ${solved.elapsedMs} ms using ${level.solution.parts.length}/${total} parts; ` +
        `unsolved ends "${unsolved.result}"; ` +
        `nudge ±${NUDGE}: ${ok}/${variants.length} succeed${failed.length ? ` (failed: ${failed.join(', ')})` : ''}`
    );
    assert.ok(ok / variants.length >= MIN_NUDGE_SUCCESS[level.difficulty], `nudge tolerance ${ok}/${variants.length}`);
  });
}
