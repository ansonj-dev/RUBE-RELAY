// Dev-only: ghost path screenshots (server must run on :5181).
//   npx vite --config tests/harness/board/vite.config.ts --port 5181
//   node tests/harness/board/capture-ghost.mjs
// Saves to screenshots/ghost/. Scenario on 'first-relay': failing run, reset,
// tap-to-place a ramp over the trail, rerun (mid-run: faded previous path +
// live trail), solve (gold best path), fail again (best persists), toggles.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('./screenshots/ghost/', import.meta.url));
mkdirSync(out, { recursive: true });
const query = process.argv[2] ?? '?level=first-relay';
const vw = Number(process.argv[3] ?? '1240');
const vh = Number(process.argv[4] ?? '700');
const prefix = process.argv[5] ?? '';
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' });
const page = await browser.newPage({ viewport: { width: vw, height: vh } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.goto('http://localhost:5181/' + query);
await page.waitForFunction(() => window.rr && window.rr.isReady(), null, { timeout: 15000 });
await page.waitForTimeout(300);

const shot = async (name) => {
  await page.locator('#stage').screenshot({ path: out + prefix + name + '.png' });
  console.log('shot', prefix + name);
};
const wait = (ms) => page.waitForTimeout(ms);
const finish = async () => {
  await page.waitForFunction(() => window.rr.runState() === 'finished', null, { timeout: 60000 });
  return page.evaluate(() => window.rr.outcome());
};
const tapWorld = async (x, y) => {
  const p = await page.evaluate(([wx, wy]) => window.rr.worldToClient(wx, wy), [x, y]);
  await page.mouse.click(p.x, p.y);
};
const parts = () => page.evaluate(() => window.rr.board.getSolution().parts.map((p) => [p.type, Math.round(p.x * 1200), Math.round(p.y * 450)]));

// 1. Fail on the empty board.
await page.evaluate(() => window.rr.board.setFast(true));
await page.evaluate(() => window.rr.board.run());
console.log('run 1:', await finish());
await wait(400);
await shot('01-finished-fail');

// 2. Reset: editing with the last-run ghost (after the 250ms fade).
await page.evaluate(() => window.rr.board.reset());
await wait(120);
await shot('02a-reset-fading');
await wait(400);
await shot('02-editing-last');

// 3. Tap-to-place a ramp on top of the trail (pointer mapping check).
const [px, py] = (process.env.PLACE ?? '700,262').split(',').map(Number);
await page.evaluate(() => window.rr.board.setArmedPart('ramp'));
await tapWorld(px, py);
await wait(400);
console.log('parts after tap:', JSON.stringify(await parts()));
await shot('03-placed-over-trail');

// 4. Rerun at normal speed: mid-run shows faded previous path + live trail.
await page.evaluate(() => window.rr.board.setFast(false));
await page.evaluate(() => window.rr.board.run());
await wait(Number(process.env.MID ?? '2200'));
await shot('04-midrun-compare');
console.log('run 2:', await finish());
await wait(400);
await shot('05-finished-new-path');

// 5. Solve within the same load: move the ramp to the known solution spot.
await page.evaluate(() => {
  const b = window.rr.board;
  b.reset();
  b.selectNext(1);
});
const sol = await page.evaluate(() => {
  const b = window.rr.board;
  const s = b.getSolution().parts[0];
  return s ? [s.x * 1200, s.y * 450, s.config?.length ?? 0] : null;
});
console.log('selected part', sol);
if (sol) {
  await page.evaluate(([dx, dy, dl]) => {
    const b = window.rr.board;
    b.nudgeSelected(dx, dy);
    if (dl) b.resizeSelected(dl);
    b.clearSelection();
  }, [820 - sol[0], 290 - sol[1], 320 - sol[2]]);
}
console.log('parts after move:', JSON.stringify(await parts()));
await page.evaluate(() => window.rr.board.setFast(true));
await page.evaluate(() => window.rr.board.run());
console.log('run 3:', await finish());
await wait(1300);
await shot('06-finished-success');
await page.evaluate(() => window.rr.board.reset());
await wait(400);
await shot('07-editing-success');

// 6. Break it again: the gold best path persists under the new failing path.
await page.evaluate(() => {
  const b = window.rr.board;
  b.selectNext(1);
  b.rotateSelected(-1);
  b.rotateSelected(-1);
  b.clearSelection();
  b.run();
});
console.log('run 4:', await finish());
await page.evaluate(() => window.rr.board.reset());
await wait(400);
await shot('08-editing-best-and-last');

// 7. Toggle off / on; reduced motion; undo keeps paths; load clears.
await page.evaluate(() => window.rr.board.setGhostPath(false));
await wait(60);
await shot('09-ghost-off');
await page.evaluate(() => window.rr.board.setGhostPath(true));
await wait(80);
await shot('10a-ghost-on-fading');
await wait(400);
await shot('10-ghost-on');
await page.evaluate(() => {
  const b = window.rr.board;
  b.undo();
  b.undo();
});
await wait(300);
await shot('11-after-undo');
await page.evaluate(() => {
  const b = window.rr.board;
  b.setReducedMotion(true);
  b.setGhostPath(false);
  b.setGhostPath(true);
});
await wait(30);
await shot('12-reduced-instant');
await page.evaluate(() => window.rr.loadLevel('first-relay', false));
await wait(300);
await shot('13-after-load-cleared');

console.log('errors:', errors);
await browser.close();
