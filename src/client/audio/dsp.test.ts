import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_AUDIO_SETTINGS,
  bakeSlice,
  musicCrossfadeSchedule,
  musicFor,
  parseAudioSettings,
} from './dsp.ts';

const SR = 1000;
const ramp = (n: number) => Float32Array.from({ length: n }, (_, i) => i / n);
const ones = (n: number) => new Float32Array(n).fill(0.5);

test('bakeSlice trims by offset and duration', () => {
  const [c] = bakeSlice([ramp(2000)], SR, { offset: 0.5, duration: 0.25 });
  assert.ok(c);
  assert.equal(c.length, 250);
  assert.ok(Math.abs((c[0] ?? 0) - 0.25) < 1e-6);
});

test('bakeSlice clamps out-of-range slices', () => {
  const [c] = bakeSlice([ones(100)], SR, { offset: 5, duration: 1 });
  assert.equal(c?.length, 0);
  const [d] = bakeSlice([ones(100)], SR, { offset: 0.05, duration: 9 });
  assert.equal(d?.length, 50);
});

test('fades start and end at silence; middle untouched', () => {
  const [c] = bakeSlice([ones(1000)], SR, { fadeIn: 0.1, fadeOut: 0.2 });
  assert.ok(c);
  assert.equal(c[0], 0);
  assert.ok(Math.abs(c[c.length - 1] ?? 1) < 1e-6);
  assert.equal(c[500], 0.5);
});

test('normalise hits the target peak and caps gain', () => {
  const [c] = bakeSlice([ones(100)], SR, { normalizeDb: -6 });
  assert.ok(Math.abs(Math.max(...(c ?? [])) - 10 ** (-6 / 20)) < 1e-4);
  const quiet = new Float32Array(100).fill(0.001);
  const [q] = bakeSlice([quiet], SR, { normalizeDb: 0 });
  assert.ok((q?.[0] ?? 0) <= 0.001 * 10 ** (18 / 20) + 1e-9, 'gain capped at +18 dB');
});

test('seamless loop: length shrinks by crossfade and the seam is continuous', () => {
  const n = 1000;
  const sine = Float32Array.from({ length: n }, (_, i) => Math.sin(i * 0.37));
  const [loop] = bakeSlice([sine], SR, { loopCrossfade: 0.1 });
  assert.ok(loop);
  assert.equal(loop.length, 900);
  // Wrapping end → start must not jump more than the largest step inside the clip.
  let maxStep = 0;
  for (let i = 1; i < loop.length; i++) maxStep = Math.max(maxStep, Math.abs((loop[i] ?? 0) - (loop[i - 1] ?? 0)));
  const seam = Math.abs((loop[0] ?? 0) - (loop[loop.length - 1] ?? 0));
  assert.ok(seam <= maxStep * 1.5, `seam ${seam} vs max step ${maxStep}`);
});

test('stereo channels are processed alike', () => {
  const out = bakeSlice([ones(100), ones(100)], SR, { offset: 0.01, fadeOut: 0.02 });
  assert.equal(out.length, 2);
  assert.deepEqual(Array.from(out[0] ?? []), Array.from(out[1] ?? []));
});

test('settings: defaults, v1 migration, validation', () => {
  assert.deepEqual(parseAudioSettings(null), DEFAULT_AUDIO_SETTINGS);
  assert.deepEqual(parseAudioSettings({ muted: true, volume: 0.3 }), { ...DEFAULT_AUDIO_SETTINGS, muted: true, master: 0.3 });
  assert.deepEqual(parseAudioSettings({ master: 0.5, music: 0, sfx: 1 }), { muted: false, master: 0.5, music: 0, sfx: 1 });
  assert.deepEqual(parseAudioSettings({ master: 7, music: 'x', sfx: -1, muted: 'yes' }), DEFAULT_AUDIO_SETTINGS);
});

test('music policy per screen', () => {
  assert.equal(musicFor({ tab: 'play', challengeKind: 'daily' }), 'daily');
  assert.equal(musicFor({ tab: 'play', challengeKind: 'community' }), 'main');
  assert.equal(musicFor({ tab: 'play', challengeKind: 'sample' }), 'main');
  assert.equal(musicFor({ tab: 'play', challengeKind: null }), 'main');
  assert.equal(musicFor({ tab: 'build', challengeKind: 'daily' }), 'build');
  assert.equal(musicFor({ tab: 'daily', challengeKind: 'community' }), 'daily');
  assert.equal(musicFor({ tab: 'leaderboard', challengeKind: 'daily' }), 'main');
});

test('music loop schedule', () => {
  assert.equal(musicCrossfadeSchedule(105, 3), 102);
  assert.equal(musicCrossfadeSchedule(105, 3, 100.5), 100.5);
  assert.equal(musicCrossfadeSchedule(105, 3, 104), 102, 'loopAt cannot leave less than the crossfade');
  assert.equal(musicCrossfadeSchedule(NaN, 3), Infinity);
});
