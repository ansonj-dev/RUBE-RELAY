/**
 * Screenshot + overflow check for the UI harness. Requires the harness dev
 * server on :5182 (npx vite --config tests/harness/ui/vite.config.ts).
 * Run: node --experimental-strip-types tests/harness/ui/shoot.ts
 */
import { chromium, type Page } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('./screenshots/', import.meta.url));
mkdirSync(OUT, { recursive: true });
const BASE = process.env.HARNESS_URL ?? 'http://localhost:5182/';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const SIZES: [number, number][] = [
  [1672, 941],
  [1366, 768],
  [1024, 768],
  [390, 844],
  [360, 800],
];

const results: string[] = [];

async function settle(page: Page) {
  await page.waitForSelector('.rr-card:not(.rr-card--skeleton), .rr-empty', { timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(500);
}

async function overflow(page: Page, label: string) {
  const r = await page.evaluate(() => ({
    sw: document.scrollingElement ? document.scrollingElement.scrollWidth : 0,
    iw: window.innerWidth,
    sh: document.scrollingElement ? document.scrollingElement.scrollHeight : 0,
  }));
  const ok = r.sw <= r.iw;
  results.push(`${ok ? 'OK  ' : 'FAIL'} ${label}: scrollWidth=${r.sw} innerWidth=${r.iw} scrollHeight=${r.sh}`);
}

async function clickTab(page: Page, name: string) {
  await page.getByRole('tab', { name }).click();
  await page.waitForTimeout(700);
}

const browser = await chromium.launch({ executablePath: CHROME });
try {
  for (const [w, hgt] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => {
      localStorage.setItem('rr:tutorial-done', 'true');
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => results.push(`PAGEERROR ${w}x${hgt}: ${e.message}`));
    await page.goto(BASE);
    await settle(page);
    await page.screenshot({ path: `${OUT}play-${w}x${hgt}.png`, fullPage: w < 1100 });
    await overflow(page, `play ${w}x${hgt}`);
    if (w === 1672 || w === 390) {
      // Select a part tile (armed state) then capture build / daily / leaderboard.
      await clickTab(page, 'Build a Machine');
      await page.screenshot({ path: `${OUT}build-${w}x${hgt}.png`, fullPage: w < 1100 });
      await overflow(page, `build ${w}x${hgt}`);
      await clickTab(page, 'Daily Event');
      await page.screenshot({ path: `${OUT}daily-${w}x${hgt}.png`, fullPage: w < 1100 });
      await overflow(page, `daily ${w}x${hgt}`);
      await clickTab(page, 'Leaderboard');
      await page.screenshot({ path: `${OUT}leaderboard-${w}x${hgt}.png`, fullPage: w < 1100 });
      await overflow(page, `leaderboard ${w}x${hgt}`);
      // Deterministic overlay: scripted fake board (real physics may take longer / differ).
      await page.goto(`${BASE}?fake=1`);
      await settle(page);
      await page.locator('.rr-tile[data-part="ramp"]').click();
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${OUT}armed-${w}x${hgt}.png`, fullPage: w < 1100 });
      await page.getByRole('button', { name: 'Run the machine' }).click();
      await page.waitForTimeout(2300);
      await page.screenshot({ path: `${OUT}success-${w}x${hgt}.png`, fullPage: w < 1100 });
      await overflow(page, `success ${w}x${hgt}`);
    }
    await ctx.close();
  }
  // Failure overlay, empty state, offline, tutorial, splash.
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}?result=stuck&empty=1&fake=1`);
  await settle(page);
  await page.screenshot({ path: `${OUT}tutorial-1366x768.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}empty-1366x768.png` });
  await page.getByRole('button', { name: 'Run the machine' }).click();
  await page.waitForTimeout(2300);
  await page.screenshot({ path: `${OUT}fail-1366x768.png` });
  await page.goto(`${BASE}?offline=1`);
  await settle(page);
  await page.keyboard.press('Escape');
  await page.screenshot({ path: `${OUT}offline-1366x768.png` });
  await ctx.close();
} finally {
  await browser.close();
}
console.log(results.join('\n'));
