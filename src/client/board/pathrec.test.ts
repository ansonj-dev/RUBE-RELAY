import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PATH_MAX_POINTS, PathRecorder } from './pathrec.ts';

test('keeps points at least the spacing apart', () => {
  const r = new PathRecorder(6, 600);
  r.add(0, 0);
  assert.equal(r.add(3, 0), false);
  assert.equal(r.add(5.9, 0), false);
  assert.equal(r.add(6, 0), true);
  assert.equal(r.add(Number.NaN, 0), false);
  assert.deepEqual(r.points(), [
    { x: 0, y: 0 },
    { x: 6, y: 0 },
  ]);
});

test('finish always ends exactly at the final position', () => {
  const r = new PathRecorder(6, 600);
  r.add(0, 0);
  r.add(10, 0);
  const pts = r.finish(12, 0);
  assert.deepEqual(pts, [
    { x: 0, y: 0 },
    { x: 12, y: 0 },
  ]);
  const s = new PathRecorder(6, 600);
  s.add(0, 0);
  assert.deepEqual(s.finish(1, 0), [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
  ]);
});

test('long runs stay under the cap and keep both ends', () => {
  const r = new PathRecorder(6, PATH_MAX_POINTS);
  for (let i = 0; i <= 20000; i++) r.add(i, Math.sin(i / 50) * 40);
  const pts = r.finish(20000.5, 0);
  assert.ok(pts.length < PATH_MAX_POINTS, `got ${pts.length}`);
  assert.ok(pts.length > PATH_MAX_POINTS / 4, `got ${pts.length}`);
  assert.deepEqual(pts[0], { x: 0, y: 0 });
  assert.deepEqual(pts[pts.length - 1], { x: 20000.5, y: 0 });
});

test('reset clears points and spacing', () => {
  const r = new PathRecorder(6, 8);
  for (let i = 0; i < 100; i++) r.add(i * 6, 0);
  r.reset();
  r.add(0, 0);
  assert.equal(r.add(6, 0), true);
  assert.equal(r.length, 2);
});
