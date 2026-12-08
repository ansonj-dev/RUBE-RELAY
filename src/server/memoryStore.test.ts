import assert from 'node:assert/strict';
import { test } from 'node:test';
import { transact } from './kv.ts';
import { MemoryStore } from './memoryStore.ts';

test('sorted sets order by score then member, with reverse and negative ranks', async () => {
  const s = new MemoryStore();
  await s.zAdd('z', { member: 'b', score: 2 }, { member: 'a', score: 2 }, { member: 'c', score: 1 });
  assert.deepEqual(
    (await s.zRange('z', 0, -1, { by: 'rank' })).map((m) => m.member),
    ['c', 'a', 'b']
  );
  assert.deepEqual(
    (await s.zRange('z', 0, 1, { by: 'rank', reverse: true })).map((m) => m.member),
    ['b', 'a']
  );
  assert.equal(await s.zRank('z', 'a'), 1);
  assert.equal(await s.zRank('z', 'missing'), undefined);
  assert.equal(await s.zCard('z'), 3);
  assert.equal(await s.zIncrBy('z', 'c', 5), 6);
  assert.deepEqual(
    (await s.zRange('z', 2, '+inf', { by: 'score' })).map((m) => m.member),
    ['a', 'b', 'c']
  );
  await s.zRem('z', ['a', 'b', 'c']);
  assert.equal(await s.zCard('z'), 0);
});

test('strings support nx and expiration; hashes support hSetNX / hIncrBy', async () => {
  let now = 1_000_000;
  const s = new MemoryStore({ now: () => now });
  assert.equal(await s.set('k', 'v1', { nx: true, expiration: new Date(now + 5000) }), 'OK');
  assert.equal(await s.set('k', 'v2', { nx: true }), '');
  assert.equal(await s.get('k'), 'v1');
  now += 5001;
  assert.equal(await s.get('k'), undefined);
  assert.equal(await s.hSetNX('h', 'f', '1'), 1);
  assert.equal(await s.hSetNX('h', 'f', '2'), 0);
  assert.equal(await s.hIncrBy('h', 'n', 3), 3);
  assert.deepEqual(await s.hGetAll('h'), { f: '1', n: '3' });
  assert.equal(await s.hLen('h'), 2);
  assert.deepEqual(await s.hMGet('h', ['f', 'x']), ['1', null]);
});

test('watch/multi/exec aborts on a conflicting write and transact retries', async () => {
  const s = new MemoryStore();
  await s.set('n', '1');
  const tx = await s.watch('n');
  await s.set('n', '2'); // concurrent writer
  await tx.multi();
  await tx.set('n', '3');
  assert.deepEqual(await tx.exec(), []);
  assert.equal(await s.get('n'), '2');

  let runs = 0;
  const value = await transact(s, ['n'], async (t) => {
    runs++;
    const cur = Number(await s.get('n'));
    if (runs === 1) await s.set('n', String(cur + 100)); // conflict on first pass
    await t.multi();
    await t.set('n', String(cur + 1));
    return { queued: 1, value: cur + 1 };
  });
  assert.equal(runs, 2);
  assert.equal(value, 103);
  assert.equal(await s.get('n'), '103');
});

test('failing store throws', async () => {
  const s = new MemoryStore();
  s.failing = true;
  await assert.rejects(() => s.get('x'));
});
