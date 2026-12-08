// Shared helpers for the Rube Relay end-to-end QA scripts (dev only).
// Requires `npm run preview:local` running on http://localhost:5190.
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BASE = process.env.RR_BASE ?? 'http://localhost:5190';
export const CHROME = process.env.CHROME ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const HERE = dirname(fileURLToPath(import.meta.url));
export const SHOTS = join(HERE, 'screenshots');
export const RESULTS = join(HERE, 'results');
mkdirSync(SHOTS, { recursive: true });
mkdirSync(RESULTS, { recursive: true });

export const WORLD_W = 1200;
export const WORLD_H = 450;

export async function launch() {
  return chromium.launch({ executablePath: CHROME, headless: true });
}

/** New context logged in as `name` with console error collection. */
export async function openAs(browser, name, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1672, height: 941 }, ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`http ${r.status()} ${r.request().method()} ${r.url().replace(BASE, '')}`);
  });
  await page.goto(`${BASE}/?as=${name}`);
  await waitReady(page);
  return { ctx, page, errors };
}

/** Waits for the board canvas and the stage title to show a loaded challenge. */
export async function waitReady(page) {
  await page.waitForSelector('.rr-board-host canvas', { timeout: 15000 });
  await page.waitForFunction(() => {
    const t = document.querySelector('#rr-stage-title')?.textContent ?? '';
    return t && !t.startsWith('Loading');
  }, null, { timeout: 15000 });
  await page.waitForTimeout(400);
}

export async function dismissDialogs(page) {
  // The first-visit coach-mark tour starts just after the board is ready; Escape skips it.
  await page.waitForSelector('.rr-dialog, .rr-tour-card', { timeout: 1500 }).catch(() => {});
  for (let i = 0; i < 4; i++) {
    const open = await page.$('.rr-dialog, .rr-tour-card');
    if (!open) return;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
  }
}

export async function canvasRect(page) {
  return page.$eval('.rr-board-host canvas', (c) => {
    const r = c.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
}

export async function worldToClient(page, wx, wy) {
  const r = await canvasRect(page);
  return { x: r.x + (wx / WORLD_W) * r.w, y: r.y + (wy / WORLD_H) * r.h };
}

/** Opens "More" if needed and clicks the palette tile for `type`. */
export async function clickTile(page, type) {
  let tile = await page.$(`.rr-tray [data-part="${type}"]:visible`);
  if (!tile) {
    await page.click('.rr-tile--more');
    await page.waitForTimeout(100);
    tile = await page.$(`.rr-more-pop [data-part="${type}"]`);
  }
  if (!tile) throw new Error(`no tile for ${type}`);
  await tile.click();
}

export async function tapWorld(page, wx, wy, touch = false) {
  const p = await worldToClient(page, wx, wy);
  if (touch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(120);
}

/** Arm via palette click then tap the board. */
export async function placePart(page, type, wx, wy, touch = false) {
  await clickTile(page, type);
  await page.waitForTimeout(80);
  await tapWorld(page, wx, wy, touch);
}

export async function liveText(page) {
  return page.$eval('.rr-app > .rr-sr[role="status"]', (e) => e.textContent ?? '');
}

export async function storedSolution(page, id) {
  return page.evaluate((k) => {
    const raw = localStorage.getItem(k);
    return raw ? JSON.parse(raw) : null;
  }, `rr:solution:${id}`);
}

export async function bootstrap(page) {
  return page.evaluate(() => fetch('/api/bootstrap').then((r) => r.json()));
}

export async function runAndWait(page, timeout = 30000) {
  await page.click('.rr-btn--run');
  await page.waitForSelector('.rr-result:not([hidden]) .rr-result-title', { timeout });
  const out = await page.$eval('.rr-result', (e) => ({
    cls: e.className,
    title: e.querySelector('.rr-result-title')?.textContent ?? '',
    time: e.querySelector('.rr-result-time')?.textContent ?? null,
    text: e.textContent ?? '',
  }));
  return out;
}

/** Waits for the server verification line to settle. */
export async function serverLine(page, timeout = 15000) {
  await page.waitForFunction(() => {
    const el = document.querySelector('.rr-result-server');
    return el && !el.classList.contains('is-pending') && (el.textContent ?? '').length > 0;
  }, null, { timeout });
  return page.$eval('.rr-result-server', (e) => e.textContent ?? '');
}

export async function shot(page, name) {
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
  return `${name}.png`;
}

export function recorder(section) {
  const checks = [];
  const rec = (name, pass, evidence = '') => {
    checks.push({ name, pass: Boolean(pass), evidence: String(evidence) });
    console.log(`${pass ? 'PASS' : 'FAIL'} [${section}] ${name}${evidence ? ` — ${evidence}` : ''}`);
  };
  const save = (extra = {}) => {
    writeFileSync(join(RESULTS, `${section}.json`), JSON.stringify({ section, checks, ...extra }, null, 2));
    const failed = checks.filter((c) => !c.pass).length;
    console.log(`[${section}] ${checks.length - failed}/${checks.length} passed`);
  };
  return { rec, save, checks };
}

export async function tryStep(rec, name, fn, page = null) {
  try {
    await fn();
  } catch (err) {
    if (page) await shot(page, `FAIL-${name.replace(/[^a-z0-9]+/gi, '-')}`).catch(() => {});
    rec(name, false, `threw: ${err instanceof Error ? err.message.split('\n')[0] : String(err)}`);
  }
}
