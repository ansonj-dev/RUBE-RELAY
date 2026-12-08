// Dev-only: freeze-frame captures of short effects (headless frame pacing is
// too uneven to catch them with timeouts). Server on :5181.
//   node tests/harness/board/probe-fx.mjs
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
const out = fileURLToPath(new URL('./screenshots/letterbox/', import.meta.url));
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' });

async function open(query, viewport) {
  const page = await browser.newPage({ viewport });
  await page.goto('http://localhost:5181/' + query);
  await page.waitForFunction(() => window.rr && window.rr.isReady());
  await page.waitForTimeout(300);
  return page;
}

// Installs a hook: after `frames` more frames (each forced to 16.7ms), updates stop.
const freezeAfter = (page, frames) =>
  page.evaluate((n) => {
    const b = window.rr.board;
    const orig = b.onSceneUpdate.bind(b);
    let left = n;
    b.lastFrameAt = -1;
    b.onSceneUpdate = () => {
      if (left-- > 0) {
        b.lastFrameAt = -1;
        orig(1000 / 60);
      }
    };
  }, frames);

const shot = (page, name) => page.locator('#stage').screenshot({ path: out + name });

for (const [w, h, frames] of [
  [1400, 420, 14],
  [900, 520, 22],
  [380, 300, 14],
]) {
  // Success burst.
  const page = await open(`?w=${w}&h=${h}`, { width: w + 60, height: h + 260 });
  await page.evaluate(() => {
    const b = window.rr.board;
    b.setFast(true);
    b.on('runFinished', () => {
      window.__finished = true;
    });
    b.run();
  });
  await page.evaluate(
    (n) =>
      new Promise((resolve) => {
        const b = window.rr.board;
        const orig = b.onSceneUpdate.bind(b);
        let left = -1;
        b.onSceneUpdate = (d) => {
          if (left < 0 && window.__finished) left = n;
          if (left === 0) return resolve(true);
          if (left > 0) {
            left--;
            b.lastFrameAt = -1;
            orig(1000 / 60);
            return;
          }
          orig(d);
        };
      }),
    frames
  );
  await page.waitForTimeout(200);
  await shot(page, `${w}x${h}-success-burst.png`);
  await page.close();
}

// Placement pop + dust, removal shrink, reject shake, go pulse, impact squash (900x520).
{
  const page = await open('?w=900&h=520', { width: 960, height: 800 });
  const box = await page.locator('#stage canvas').boundingBox();
  const z = Math.min(box.width / 1200, box.height / 450);
  const at = (x, y) => [box.x + box.width / 2 + (x - 600) * z, box.y + box.height / 2 + (y - 225) * z];
  await page.evaluate(() => window.rr.board.setArmedPart('crate'));
  await freezeAfter(page, 5);
  await page.mouse.click(...at(780, 120));
  await page.waitForTimeout(250);
  await shot(page, 'fx-place-pop-dust.png');
  await page.reload();
  await page.waitForFunction(() => window.rr && window.rr.isReady());
  await page.waitForTimeout(300);
  await page.evaluate(() => window.rr.board.setArmedPart('crate'));
  await freezeAfter(page, 6);
  await page.mouse.click(...at(470, 320));
  await page.waitForTimeout(250);
  await shot(page, 'fx-reject-shake.png');
  await page.reload();
  await page.waitForFunction(() => window.rr && window.rr.isReady());
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    window.rr.board.select('p3');
  });
  await freezeAfter(page, 4);
  await page.evaluate(() => window.rr.board.deleteSelected());
  await page.waitForTimeout(250);
  await shot(page, 'fx-remove-shrink.png');
  await page.reload();
  await page.waitForFunction(() => window.rr && window.rr.isReady());
  await page.waitForTimeout(300);
  await freezeAfter(page, 7);
  await page.evaluate(() => window.rr.board.run());
  await page.waitForTimeout(250);
  await shot(page, 'fx-run-go.png');
  await page.close();
}
await browser.close();
console.log('saved to', out);
