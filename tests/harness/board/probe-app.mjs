// Dev-only: board sizing inside the full app (needs `npm run preview:local` on :5190).
import { chromium } from 'playwright-core';
const out = 'tests/harness/board/screenshots/letterbox/';
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' });
for (const [name, vp] of [['app-desktop-1600x800', { width: 1600, height: 800 }], ['app-mobile-390x844', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto('http://localhost:5190/');
  await page.waitForTimeout(5000);
  const info = await page.evaluate(() => {
    const hosts = [...document.querySelectorAll('.rr-board-host')].map((h) => { const r = h.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; });
    const c = document.querySelector('.rr-board-host canvas');
    const r = c ? c.getBoundingClientRect() : null;
    return { hosts, canvas: r ? `${Math.round(r.width)}x${Math.round(r.height)} px=${c.width}x${c.height}` : null };
  });
  console.log(name, JSON.stringify(info), errs);
  await page.screenshot({ path: out + name + '.png' });
  await page.close();
}
await browser.close();
