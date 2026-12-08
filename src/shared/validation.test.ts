import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blankBlueprint, LIMITS, type MachineBlueprint } from './blueprint.ts';
import { footprintOf, overlaps } from './geometry.ts';
import { sanitizeText, validateBlueprint, validateSolution, validateTitle } from './validation.ts';
import { dailyChallengeId, dailyPoolIndex, nextResetMs, utcDateKey } from './daily.ts';

test('blank blueprint is valid', () => {
  const r = validateBlueprint(blankBlueprint());
  assert.equal(r.ok, true, r.ok ? '' : r.errors.join('; '));
});

test('rejects unknown types, bad config keys, out-of-range values', () => {
  const bp: MachineBlueprint = blankBlueprint();
  const raw = JSON.parse(JSON.stringify(bp));
  raw.components.push({ id: 'x1', type: 'laser', x: 0.5, y: 0.5, rotation: 0 });
  raw.components.push({ id: 'x2', type: 'ramp', x: 0.5, y: 0.5, rotation: 0, config: { evil: 'code()' } });
  raw.components.push({ id: 'x3', type: 'ramp', x: 2, y: 0.5, rotation: 0 });
  const r = validateBlueprint(raw);
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.ok(r.errors.some((e) => e.includes('unknown component type')));
    assert.ok(r.errors.some((e) => e.includes('unknown config key')));
    assert.ok(r.errors.some((e) => e.includes('0..1')));
  }
});

test('requires exactly one ball and basket', () => {
  const raw = JSON.parse(JSON.stringify(blankBlueprint()));
  raw.components = raw.components.filter((c: { type: string }) => c.type !== 'ball');
  const r = validateBlueprint(raw);
  assert.equal(r.ok, false);
});

test('solution enforces inventory, overlap and bounds', () => {
  const bp = blankBlueprint(); // inventory ramp:3 bumper:1 fan:1
  const ok = validateSolution({ parts: [{ id: 'p1', type: 'ramp', x: 0.5, y: 0.5, rotation: 15 }] }, bp);
  assert.equal(ok.ok, true);
  const tooMany = validateSolution(
    { parts: [1, 2].map((i) => ({ id: `m${i}`, type: 'magnet', x: 0.3 + i * 0.1, y: 0.5, rotation: 0 })) },
    bp
  );
  assert.equal(tooMany.ok, false);
  const overlapping = validateSolution({ parts: [{ id: 'p1', type: 'crate', x: 0.08, y: 0.15, rotation: 0 }] }, bp);
  assert.equal(overlapping.ok, false);
  const outside = validateSolution({ parts: [{ id: 'p1', type: 'ramp', x: 0.01, y: 0.5, rotation: 0 }] }, bp);
  assert.equal(outside.ok, false);
  const cap = validateSolution({ parts: new Array(LIMITS.maxSolutionParts + 1).fill(0) }, bp);
  assert.equal(cap.ok, false);
});

test('touching parts do not count as overlapping', () => {
  const crate = footprintOf({ id: 'c', type: 'crate', x: 0.5, y: 0.5, rotation: 0 });
  const plank = footprintOf({ id: 'r', type: 'ramp', x: 0.5, y: (225 - 35 - 8) / 450, rotation: 0 });
  assert.equal(overlaps(crate, plank), false);
});

test('text sanitizing and title rules', () => {
  assert.equal(sanitizeText('  <b>Hi</b>\u0000 there  '), 'bHi/b there');
  assert.equal(validateTitle('ok').ok, false);
  assert.equal(validateTitle('Visit https://evil.example').ok, false);
  assert.equal(validateTitle('Gravity Flip').ok, true);
});

test('daily keying is stable and UTC based', () => {
  const t = Date.UTC(2026, 11, 6, 23, 59, 0);
  assert.equal(utcDateKey(t), '2026-12-06');
  assert.equal(nextResetMs(t), Date.UTC(2026, 11, 7));
  assert.equal(dailyPoolIndex('2026-12-06', 7), dailyPoolIndex('2026-12-06', 7));
  assert.notEqual(dailyPoolIndex('2026-12-06', 7), dailyPoolIndex('2026-12-07', 7));
  assert.equal(dailyChallengeId('2026-12-06'), 'daily-2026-12-06');
});
