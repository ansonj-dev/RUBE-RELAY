// Captures high-res frames of a ball rolling through a wide, low machine in the
// real game (local preview must be running on :5190).
// Run: node --experimental-strip-types banners/capture-run.mjs
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { basketAt, floorCrate, machine, part } from '../src/shared/levels/build.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'frames');
mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://localhost:5190';

// Everything lives in the bottom strip of the 1200x450 world (y ~ 290..443).
const blueprint = machine(
  [
    part('ball', 'ball', 50, 292),
    part('start', 'ramp', 175, 340, 9, { length: 270 }),
    part('belt', 'conveyor', 450, 392, 0, { length: 220, direction: 1 }),
    part('kick', 'bumper', 640, 410, -25),
    floorCrate('crate-1', 760),
    part('gear', 'gear', 890, 360, 0, { direction: 1 }),
    part('fan', 'fan', 990, 394, -60),
    basketAt(1120),
  ],
  { ramp: 1 }
);

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 2300, height: 1300 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(`${BASE}/?as=banner`);
await page.evaluate((bp) => {
  localStorage.setItem('rr:tutorial-done', 'true');
  localStorage.setItem('rr:editor', JSON.stringify({ draftId: null, title: 'Banner', description: '', difficulty: 'medium', blueprint: bp, dirty: true }));
}, blueprint);
await page.reload();
await page.waitForSelector('.rr-board-host canvas', { timeout: 15000 });
await page.waitForTimeout(800);
for (let i = 0; i < 4; i++) {
  if (!(await page.$('.rr-dialog, .rr-tour-card'))) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
}
await page.click('#rr-tab-build');
await page.waitForTimeout(800);
const canvas = await page.$('.rr-board-host canvas');
await canvas.screenshot({ path: join(OUT, 'f00.png') });
await page.click('.rr-btn--run');
for (let i = 1; i <= 28; i++) {
  await page.waitForTimeout(120);
  await canvas.screenshot({ path: join(OUT, `f${String(i).padStart(2, '0')}.png`) });
}
await browser.close();
console.log('done');
