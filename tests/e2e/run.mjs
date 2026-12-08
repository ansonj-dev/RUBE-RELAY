// Runs every QA section in order against a FRESH `npm run preview:local`
// (the in-memory store must be empty so counts are predictable). The scripts
// solve the 2026-12-06 daily ("Opposites Attract"), so pin the server day:
//   $env:RR_DATE='2026-12-06'; npm run preview:local     (PowerShell)
//   node tests/e2e/run.mjs
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
for (const s of ['first-session.mjs', 'community.mjs', 'api.mjs', 'responsive.mjs', 'a11y.mjs', 'audio.mjs']) {
  console.log(`\n=== ${s}`);
  const r = spawnSync(process.execPath, [join(HERE, s)], { stdio: 'inherit' });
  if (r.status !== 0) console.log(`!!! ${s} exited with ${r.status}`);
}
let pass = 0;
let fail = 0;
console.log('\n=== Summary');
for (const f of readdirSync(join(HERE, 'results')).filter((n) => n.endsWith('.json')).sort()) {
  const { section, checks } = JSON.parse(readFileSync(join(HERE, 'results', f), 'utf8'));
  const failed = checks.filter((c) => !c.pass);
  pass += checks.length - failed.length;
  fail += failed.length;
  console.log(`${section}: ${checks.length - failed.length}/${checks.length}${failed.length ? `  FAILED: ${failed.map((c) => c.name).join('; ')}` : ''}`);
}
console.log(`TOTAL: ${pass} passed, ${fail} failed`);
