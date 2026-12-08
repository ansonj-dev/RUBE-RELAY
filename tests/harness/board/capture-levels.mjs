// Dev-only: screenshots of every built-in level (server must run on :5181).
//   npx vite --config tests/harness/board/vite.config.ts --port 5181
//   node tests/harness/board/capture-levels.mjs
// Saves <slug>.png (challenge as the player sees it), <slug>-solved.png (known
// solution placed) and <slug>-run.png (mid-run with the solution) per level.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SLUGS = [
  'first-relay',
  'bounce-house',
  'wrong-way',
  'opposites-attract',
  'spin-cycle',
  'stop-right-there',
  'the-gauntlet',
  'gravity-flip',
  'chain-reaction-chaos',
  'the-big-drop',
  'bank-shot',
  'seesaw-express',
  'backspin',
  'pinball-wizard',
  'tail-wind',
  'hover-bridge',
  'personal-space',
  'spin-doctor',
];
// Optional filter: node capture-levels.mjs bank-shot spin-doctor
const only = process.argv.slice(2);
const out = fileURLToPath(new URL('./screenshots/levels/', import.meta.url));
mkdirSync(out, { recursive: true });
const base = 'http://localhost:5181/';
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' });

async function open(query) {
  const page = await browser.newPage({ viewport: { width: 1240, height: 700 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(base + query);
  await page.waitForFunction(() => window.rr && window.rr.isReady(), null, { timeout: 15000 });
  await page.waitForTimeout(300);
  return { page, errors };
}
const shot = (page, name) => page.locator('#stage').screenshot({ path: out + name });

for (const slug of only.length ? SLUGS.filter((s) => only.includes(s)) : SLUGS) {
  {
    const { page, errors } = await open(`?level=${slug}`);
    await shot(page, `${slug}.png`);
    if (errors.length) console.log(slug, 'errors:', errors);
    await page.close();
  }
  {
    const { page, errors } = await open(`?level=${slug}&sol=1`);
    await shot(page, `${slug}-solved.png`);
    await page.evaluate(() => window.rr.board.run());
    await page.waitForTimeout(1800);
    await shot(page, `${slug}-run.png`);
    await page.waitForFunction(() => window.rr.runState() === 'finished', null, { timeout: 40000 });
    console.log(slug, 'outcome:', await page.evaluate(() => window.rr.outcome()));
    if (errors.length) console.log(slug, 'errors:', errors);
    await page.close();
  }
}
await browser.close();
console.log('saved to', out);
