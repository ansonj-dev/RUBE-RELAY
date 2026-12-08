// Section J: malformed API payloads from the page (as alice and anon).
import { bootstrap, launch, openAs, recorder } from './lib.mjs';

const browser = await launch();
const J = recorder('J');
const { page } = await openAs(browser, 'alice');
const daily = (await bootstrap(page)).daily.challenge;

const call = (method, path, body, raw = false) =>
  page.evaluate(
    async ({ method, path, body, raw }) => {
      const init = { method, headers: { 'content-type': 'application/json' } };
      if (body !== undefined) init.body = raw ? body : JSON.stringify(body);
      const r = await fetch(path, init);
      const text = await r.text();
      return { status: r.status, ct: r.headers.get('content-type') ?? '', text };
    },
    { method, path, body, raw }
  );

const bigBlueprint = {
  schemaVersion: 1,
  world: { width: 1200, height: 450 },
  components: Array.from({ length: 4000 }, (_, i) => ({ id: `c${i}`, type: 'crate', x: 0.5, y: 0.5, rotation: 0 })),
  inventory: { ramp: 1 },
  startComponentId: 'ball',
  targetComponentId: 'basket',
};
const cases = [
  ['bad blueprint (create)', 'POST', '/api/challenges', { title: 'Bad one', description: '', difficulty: 'easy', blueprint: { components: 'nope' }, verification: { parts: [] } }],
  ['bad blueprint (draft)', 'POST', '/api/drafts', { title: 'Bad one', description: '', difficulty: 'easy', blueprint: { schemaVersion: 99 } }],
  ['oversized body', 'POST', '/api/drafts', { title: 'Big', description: '', difficulty: 'easy', blueprint: bigBlueprint, pad: 'x'.repeat(300_000) }],
  ['non-JSON body', 'POST', '/api/drafts', '{not json', true],
  ['unknown feed sort', 'GET', '/api/challenges?sort=hottest'],
  ['bad feed cursor', 'GET', '/api/challenges?sort=new&cursor=-5'],
  ['bad challenge id', 'GET', `/api/challenges/${encodeURIComponent('../../etc<script>')}`],
  ['bad id on attempt', 'POST', '/api/challenges/%20%20/attempts', { solution: { parts: [] }, clientResult: 'success', clientElapsedMs: 10 }],
  ['solution exceeding inventory', 'POST', `/api/challenges/${daily.id}/attempts`, {
    solution: { parts: [0, 1, 2].map((i) => ({ id: `p${i}`, type: 'magnet', x: 0.1 + i * 0.2, y: 0.1, rotation: 0 })) },
    clientResult: 'success',
    clientElapsedMs: 1000,
  }],
  ['attempt with bad clientResult', 'POST', `/api/challenges/${daily.id}/attempts`, { solution: { parts: [] }, clientResult: 'win', clientElapsedMs: 'fast' }],
  ['unknown leaderboard', 'GET', '/api/leaderboard?scope=weekly&metric=fastest'],
  ['bad moderate action', 'POST', `/api/challenges/${daily.id}/moderate`, { action: 'delete' }],
  ['array body', 'POST', '/api/drafts', [1, 2, 3]],
];

for (const [name, method, path, body, raw] of cases) {
  const r = await call(method, path, body, raw);
  let json = null;
  try {
    json = JSON.parse(r.text);
  } catch {
    /* not json */
  }
  const isJson = r.ct.includes('application/json') && json && json.error && typeof json.error.message === 'string';
  const leak = /\bat .+\(|\.ts:\d+|node_modules|Error: |stack/i.test(r.text);
  const ok4xx = r.status === 400 || r.status === 413;
  J.rec(`${name} → ${r.status} JSON error, no stack`, ok4xx && isJson && !leak, `${r.status} ${r.text.slice(0, 160)}`);
}
// Unknown route
const u = await call('GET', '/api/nope');
J.rec('unknown API route → 404 JSON', u.status === 404 && u.ct.includes('json'), `${u.status} ${u.text}`);
await browser.close();
J.save();
