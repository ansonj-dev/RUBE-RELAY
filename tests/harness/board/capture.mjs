// Dev-only: screenshots of the board harness (server must run on :5181).
//   npx vite --config tests/harness/board/vite.config.ts --port 5181
//   node tests/harness/board/capture.mjs
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('./screenshots/', import.meta.url));
const base = 'http://localhost:5181/';
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' });

async function open(query, viewport = { width: 1240, height: 700 }) {
  const page = await browser.newPage({ viewport });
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

// 1. Edit state (play mode) with a selected solver part.
{
  const { page, errors } = await open('');
  await page.evaluate(() => window.rr.board.selectNext(1));
  await page.waitForTimeout(100);
  await shot(page, 'edit.png');

  // Pointer mapping check: click the gear (fixed part) -> locked selection status.
  const box = await page.locator('canvas').boundingBox();
  await page.mouse.click(box.x + (470 / 1200) * box.width, box.y + (320 / 450) * box.height);
  await page.waitForTimeout(50);

  // Mid-run and finished.
  await page.evaluate(() => window.rr.board.run());
  await page.waitForTimeout(2300);
  await shot(page, 'midrun.png');
  await page.waitForFunction(() => window.rr.runState() === 'finished', null, { timeout: 25000 });
  await shot(page, 'finished.png');
  console.log('play log:', JSON.stringify(await page.evaluate(() => window.rr.log())));
  console.log('outcome:', await page.evaluate(() => window.rr.outcome()));
  if (errors.length) console.log('errors:', errors);
  await page.close();
}

// 2. Build mode with an armed ghost (valid + invalid) and a selected magnet.
{
  const { page, errors } = await open('?mode=build');
  const box = await page.locator('canvas').boundingBox();
  const at = (x, y) => [box.x + (x / 1200) * box.width, box.y + (y / 450) * box.height];
  // Select the magnet by clicking it, drag it a little.
  await page.mouse.click(...at(1000, 120));
  await page.evaluate(() => window.rr.board.setArmedPart('fan'));
  await page.mouse.move(...at(200, 300));
  await page.waitForTimeout(100);
  await shot(page, 'build-ghost.png');
  await page.mouse.move(...at(470, 320));
  await page.waitForTimeout(100);
  await shot(page, 'build-ghost-invalid.png');
  console.log('build log:', JSON.stringify(await page.evaluate(() => window.rr.log())));
  if (errors.length) console.log('errors:', errors);
  await page.close();
}

// 3. Narrow container (390px).
{
  const { page, errors } = await open('?w=390&h=240', { width: 420, height: 700 });
  await page.evaluate(() => window.rr.board.run());
  await page.waitForTimeout(1500);
  await shot(page, 'mobile-390.png');
  if (errors.length) console.log('errors:', errors);
  await page.close();
}

// 4. Success burst, frozen shortly after the outcome (headless frames are slow).
{
  const { page, errors } = await open('');
  await page.evaluate(() => {
    const b = window.rr.board;
    b.setFast(true);
    b.on('runFinished', () => {
      // Dev-only peek at the private frame hook: let ~12 frames play, then freeze.
      const orig = b.onSceneUpdate.bind(b);
      let n = 0;
      b.onSceneUpdate = (d) => {
        if (n++ < 12) orig(d);
      };
    });
    b.run();
  });
  await page.waitForFunction(() => window.rr.runState() === 'finished', null, { timeout: 25000 });
  await page.waitForTimeout(500);
  await shot(page, 'success-burst.png');
  if (errors.length) console.log('errors:', errors);
  await page.close();
}

await browser.close();
console.log('saved to', out);
