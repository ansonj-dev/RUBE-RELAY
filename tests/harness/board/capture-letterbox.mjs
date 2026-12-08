// Dev-only: letterbox fill + animation screenshots and pointer-mapping checks
// at several host sizes. Server must run on :5181:
//   npx vite --config tests/harness/board/vite.config.ts --port 5181
//   node tests/harness/board/capture-letterbox.mjs
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('./screenshots/letterbox/', import.meta.url));
mkdirSync(out, { recursive: true });
const base = 'http://localhost:5181/';
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' });

const SIZES = [
  { name: 'wide-1400x420', w: 1400, h: 420 },
  { name: '900x520', w: 900, h: 520 },
  { name: '380x200', w: 380, h: 200 },
  { name: 'tall-380x300', w: 380, h: 300 },
];
const W = 1200;
const H = 450;
const results = [];

/** World point → client point using the same fit rule as the board (contain + centre). */
async function worldToClient(page, wx, wy) {
  const box = await page.locator('#stage canvas').boundingBox();
  const z = Math.min(box.width / W, box.height / H);
  return [box.x + box.width / 2 + (wx - W / 2) * z, box.y + box.height / 2 + (wy - H / 2) * z];
}

async function open(query, viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(base + query);
  await page.waitForFunction(() => window.rr && window.rr.isReady(), null, { timeout: 15000 });
  await page.waitForTimeout(400);
  return { page, errors };
}

const shot = (page, name) => page.locator('#stage').screenshot({ path: out + name });

for (const s of SIZES) {
  const viewport = { width: s.w + 60, height: s.h + 260 };
  // Play mode: edit state with a selection, mapping checks, mid-run, success.
  {
    const { page, errors } = await open(`?w=${s.w}&h=${s.h}`, viewport);
    const canvasBox = await page.locator('#stage canvas').boundingBox();
    await page.evaluate(() => window.rr.board.selectNext(1));
    await page.waitForTimeout(250);
    await shot(page, `${s.name}-edit.png`);

    // Mapping 1: locked gear (fixed part) at world (470, 320).
    await page.mouse.click(...(await worldToClient(page, 470, 320)));
    await page.waitForTimeout(60);
    const lockLog = await page.evaluate(() => window.rr.log());
    const lockedOk = lockLog.at(-1) === 'status: Fixed challenge part';

    // Mapping 2: tap-to-place a crate at a free world point; compare to the placed part.
    const target = { x: 780, y: 120 };
    await page.evaluate(() => {
      window.rr.board.setSnap(false);
      window.rr.board.setArmedPart('crate');
    });
    await page.mouse.click(...(await worldToClient(page, target.x, target.y)));
    await page.waitForTimeout(60);
    const placed = await page.evaluate(() => {
      const parts = window.rr.board.getSolution().parts;
      const p = parts.find((q) => q.type === 'crate');
      return p ? { x: p.x * 1200, y: p.y * 450 } : null;
    });
    const err = placed ? Math.hypot(placed.x - target.x, placed.y - target.y) : Infinity;
    await page.waitForTimeout(90);
    await shot(page, `${s.name}-place-pop.png`);

    // Mapping 3: tap outside the world (letterbox) with a part armed -> rejected.
    let outsideReject = 'n/a (no letterbox)';
    const z = Math.min(canvasBox.width / W, canvasBox.height / H);
    const extraX = (canvasBox.width - W * z) / 2;
    const extraY = (canvasBox.height - H * z) / 2;
    if (extraX > 6 || extraY > 6) {
      await page.evaluate(() => window.rr.board.setArmedPart('ramp'));
      const pt =
        extraX > 6
          ? [canvasBox.x + extraX / 2, canvasBox.y + canvasBox.height / 2]
          : [canvasBox.x + canvasBox.width / 2, canvasBox.y + extraY / 2];
      await page.mouse.click(...pt);
      await page.waitForTimeout(80);
      await shot(page, `${s.name}-reject-outside.png`);
      const l = await page.evaluate(() => window.rr.log());
      outsideReject = l.filter((x) => x.startsWith('rejected:')).at(-1) ?? 'none';
      await page.evaluate(() => window.rr.board.setArmedPart(null));
    }
    // Undo the crate so the demo still solves.
    await page.evaluate(() => window.rr.board.undo());
    await page.waitForTimeout(100);
    await shot(page, `${s.name}-remove-shrink.png`);
    await page.waitForTimeout(300);

    await page.evaluate(() => window.rr.board.run());
    await page.waitForTimeout(160);
    await shot(page, `${s.name}-run-go.png`);
    await page.waitForTimeout(2000);
    await shot(page, `${s.name}-midrun.png`);
    await page.waitForFunction(() => window.rr.runState() === 'finished', null, { timeout: 30000 });
    await page.waitForTimeout(250);
    await shot(page, `${s.name}-success.png`);
    const outcome = await page.evaluate(() => window.rr.outcome());
    await page.evaluate(() => window.rr.board.reset());
    await page.waitForTimeout(90);
    await shot(page, `${s.name}-reset-tween.png`);
    await page.waitForTimeout(400);
    const exact = await page.evaluate(() => JSON.stringify(window.rr.board.getSolution()));
    results.push({
      size: s.name,
      canvas: `${Math.round(canvasBox.width)}x${Math.round(canvasBox.height)}`,
      lockedOk,
      placeError: Number(err.toFixed(2)),
      outsideReject,
      outcome,
      solutionAfterReset: exact.length,
      errors,
    });
    await page.close();
  }
}

// Build mode: armed ghost (valid / invalid) + selection pulse at the wide size.
{
  const { page, errors } = await open('?mode=build&w=1400&h=420', { width: 1460, height: 700 });
  await page.mouse.click(...(await worldToClient(page, 1000, 120)));
  await page.evaluate(() => window.rr.board.setArmedPart('fan'));
  await page.mouse.move(...(await worldToClient(page, 200, 300)));
  await page.waitForTimeout(120);
  await shot(page, 'build-ghost.png');
  await page.mouse.move(...(await worldToClient(page, 470, 320)));
  await page.waitForTimeout(120);
  await shot(page, 'build-ghost-invalid.png');
  await page.mouse.click(...(await worldToClient(page, 470, 320)));
  await page.waitForTimeout(120);
  await shot(page, 'build-reject-shake.png');
  if (errors.length) console.log('build errors:', errors);
  await page.close();
}

// Failure (crate removed from the demo → the ball misses) at 900x520.
{
  const { page, errors } = await open('?w=900&h=520', { width: 960, height: 800 });
  await page.evaluate(() => {
    const b = window.rr.board;
    b.select('p2');
    b.deleteSelected();
    b.setFast(true);
    b.run();
  });
  await page.waitForFunction(() => window.rr.runState() === 'finished', null, { timeout: 30000 });
  await page.waitForTimeout(150);
  await shot(page, '900x520-fail.png');
  console.log('fail outcome:', await page.evaluate(() => window.rr.outcome()));
  if (errors.length) console.log('fail errors:', errors);
  await page.close();
}

// Reduced motion sanity: no errors, static frame.
{
  const { page, errors } = await open('?w=900&h=520', { width: 960, height: 800 });
  await page.evaluate(() => {
    window.rr.board.setReducedMotion(true);
    window.rr.board.run();
  });
  await page.waitForTimeout(1200);
  await shot(page, '900x520-reduced-midrun.png');
  if (errors.length) console.log('reduced errors:', errors);
  await page.close();
}

await browser.close();
console.log(JSON.stringify(results, null, 2));
console.log('saved to', out);
