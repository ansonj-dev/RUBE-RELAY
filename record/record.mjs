// Records three short gameplay clips from the local preview (must be running on :5190).
// Run: node --experimental-strip-types record/record.mjs
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DAILY_POOL, SAMPLE_CHALLENGES } from '../src/shared/levels/index.ts';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../src/shared/blueprint.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const RAW = join(HERE, '_raw');
const CHROME = process.env.CHROME ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://localhost:5190';
const W = 1600;
const H = 900;
const FFMPEG = (() => {
  const root = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright');
  const dir = readdirSync(root).find((d) => d.startsWith('ffmpeg'));
  return join(root, dir, 'ffmpeg-win64.exe');
})();

// Visible cursor (headless video has none) with a click ripple.
const CURSOR = `
addEventListener('DOMContentLoaded', () => {
  const c = document.createElement('div');
  c.style.cssText = 'position:fixed;left:0;top:0;width:22px;height:22px;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px);transition:transform 40ms linear';
  c.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M3 2l17 10-7.5 1.6L9 21z" fill="#fff" stroke="#0d1b3a" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  document.body.appendChild(c);
  addEventListener('mousemove', (e) => { c.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)'; }, true);
  addEventListener('mousedown', (e) => {
    const r = document.createElement('div');
    r.style.cssText = 'position:fixed;z-index:2147483646;pointer-events:none;width:34px;height:34px;border-radius:50%;border:3px solid #ffd24a;left:' + (e.clientX - 17) + 'px;top:' + (e.clientY - 17) + 'px;opacity:.95;transition:transform .35s ease-out,opacity .35s ease-out';
    document.body.appendChild(r);
    requestAnimationFrame(() => { r.style.transform = 'scale(1.8)'; r.style.opacity = '0'; });
    setTimeout(() => r.remove(), 400);
  }, true);
});`;

async function session(browser, name, user, fn) {
  if (process.env.RR_ONLY && !name.startsWith(process.env.RR_ONLY)) return;
  rmSync(RAW, { recursive: true, force: true });
  mkdirSync(RAW, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: RAW, size: { width: W, height: H } } });
  await ctx.addInitScript(CURSOR);
  await ctx.addInitScript(() => {
    localStorage.setItem('rr:tutorial-done', 'true');
    localStorage.setItem('rr:rotate-hint-dismissed', 'true');
  });
  const t0 = Date.now();
  const page = await ctx.newPage();
  await page.goto(`${BASE}/?as=${user}`);
  await page.waitForSelector('.rr-board-host canvas', { timeout: 20000 });
  await page.waitForFunction(() => {
    const t = document.querySelector('#rr-stage-title')?.textContent ?? '';
    return t && !t.startsWith('Loading');
  });
  await page.waitForTimeout(700);
  for (let i = 0; i < 4 && (await page.$('.rr-dialog, .rr-tour-card')); i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
  }
  await page.mouse.move(W / 2, H / 2);
  const start = (Date.now() - t0) / 1000;
  await fn(page);
  const end = (Date.now() - t0) / 1000;
  const video = page.video();
  await ctx.close();
  const raw = await video.path();
  const out = join(HERE, `${name}.webm`);
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-ss', start.toFixed(2), '-i', raw, '-t', (end - start).toFixed(2), '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '20', '-deadline', 'good', '-cpu-used', '5', '-an', out]);
  console.log(`${name}: ${(end - start).toFixed(1)}s`);
}

async function canvasRect(page) {
  return page.$eval('.rr-board-host canvas', (c) => {
    const r = c.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
}
async function glide(page, x, y, steps = 4) {
  await page.mouse.move(x, y, { steps });
}
async function clickAt(page, x, y, steps = 4) {
  await glide(page, x, y, steps);
  await page.mouse.down();
  await page.mouse.up();
}
let last = Date.now();
function lap(label) {
  const now = Date.now();
  if (process.env.RR_TIMING) console.log(`  ${label}: ${now - last}ms`);
  last = now;
}
async function clickEl(page, locator, steps = 4) {
  lap('before click');
  const b = await locator.first().boundingBox();
  if (!b) throw new Error('no box');
  await clickAt(page, b.x + b.width / 2, b.y + b.height / 2, steps);
}
async function tapWorld(page, wx, wy) {
  const r = await canvasRect(page);
  await clickAt(page, r.x + (wx / WORLD_WIDTH) * r.w, r.y + (wy / WORLD_HEIGHT) * r.h, 4);
}
async function pickTile(page, type) {
  const tile = page.locator(`.rr-tray [data-part="${type}"]:visible`);
  if (await tile.count()) return clickEl(page, tile);
  await clickEl(page, page.locator('.rr-tile--more'));
  await page.waitForTimeout(250);
  await clickEl(page, page.locator(`.rr-more-pop [data-part="${type}"]`));
}
async function place(page, type, wx, wy) {
  await pickTile(page, type);
  await page.waitForTimeout(120);
  await tapWorld(page, wx, wy);
  await page.waitForTimeout(80);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

// 1. Play today's challenge and solve it.
await session(browser, '1-play-a-challenge', 'player', async (page) => {
  const title = (await page.textContent('#rr-stage-title'))?.trim() ?? '';
  const level = [...DAILY_POOL, ...SAMPLE_CHALLENGES].find((l) => l.title === title);
  if (!level) throw new Error(`no level for ${title}`);
  await page.waitForTimeout(600);
  for (const p of level.solution.parts) await place(page, p.type, p.x * WORLD_WIDTH, p.y * WORLD_HEIGHT);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await clickEl(page, page.locator('.rr-btn--run'));
  await page.waitForSelector('.rr-result:not([hidden]) .rr-result-title', { timeout: 20000 });
  await page.waitForTimeout(2200);
});

// 2. Build a machine from parts and test it.
await session(browser, '2-build-a-machine', 'builder', async (page) => {
  await clickEl(page, page.locator('#rr-tab-build'));
  await page.waitForTimeout(700);
  await place(page, 'ramp', 330, 250);
  await page.keyboard.press('r');
  await page.waitForTimeout(250);
  await place(page, 'conveyor', 600, 330);
  await place(page, 'bumper', 820, 415);
  await place(page, 'gear', 960, 250);
  await place(page, 'magnet', 700, 120);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await clickEl(page, page.locator('#rr-ed-title'));
  await page.keyboard.type('Wild Relay', { delay: 20 });
  await page.waitForTimeout(250);
  await clickEl(page, page.locator('.rr-btn--run'));
  await page.waitForTimeout(3200);
});

// 3. Tour the other features: community feed, daily event, leaderboards.
await session(browser, '3-game-features', 'visitor', async (page) => {
  await clickEl(page, page.getByText('Chain Reaction Chaos', { exact: true }));
  await page.waitForFunction(() => /Chain Reaction/.test(document.querySelector('#rr-stage-title')?.textContent ?? ''), null, { timeout: 15000 });
  await page.waitForTimeout(1200);
  await clickEl(page, page.getByText('New', { exact: true }));
  await page.waitForTimeout(700);
  await clickEl(page, page.getByRole('tab', { name: /Daily/ }));
  await page.waitForTimeout(1400);
  await clickEl(page, page.getByRole('tab', { name: /Leaderboard/ }));
  await page.waitForTimeout(800);
  await clickEl(page, page.getByText('Most clears', { exact: true }));
  await page.waitForTimeout(700);
  await clickEl(page, page.getByText('Top creators', { exact: true }));
  await page.waitForTimeout(900);
});
await browser.close();
rmSync(RAW, { recursive: true, force: true });
