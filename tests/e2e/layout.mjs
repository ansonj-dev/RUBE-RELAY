// Layout / tutorial verification (UI agent). Not part of run.mjs.
// Needs a running `npm run preview:local` (RR_DATE=2026-12-06).
//   node tests/e2e/layout.mjs            full check + screenshots
//   node tests/e2e/layout.mjs before     play-tab screenshots only, prefixed "before-"
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, SHOTS, launch, recorder, tapWorld, waitReady } from './lib.mjs';

const BEFORE = process.argv[2] === 'before';
const DIR = join(SHOTS, 'layout');
mkdirSync(DIR, { recursive: true });
const snap = (page, name) => page.screenshot({ path: join(DIR, `${BEFORE ? 'before-' : ''}${name}.png`) });

const VIEWPORTS = [
  [1920, 1000],
  [1366, 768],
  [1024, 545],
  [800, 660],
  [720, 600],
  [400, 660, true],
  [360, 640, true],
  [390, 844, true],
];
const R = recorder('layout');
const browser = await launch();

async function context(w, h, touch, tutorialDone = true) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    ...(touch ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}),
  });
  if (tutorialDone) await ctx.addInitScript(() => localStorage.setItem('rr:tutorial-done', 'true'));
  return ctx;
}

const metrics = (page) =>
  page.evaluate(() => {
    const de = document.documentElement;
    const c = document.querySelector('.rr-board-host canvas')?.getBoundingClientRect();
    const run = document.querySelector('.rr-btn--run')?.getBoundingClientRect();
    const small = [];
    for (const el of document.querySelectorAll('.rr-app *')) {
      if (!(el instanceof HTMLElement) || el.children.length || !el.textContent?.trim()) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || el.closest('[hidden], .rr-sr')) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < 12) small.push(`${el.className || el.tagName}:${fs}`);
    }
    return {
      overflow: de.scrollWidth - window.innerWidth,
      vh: window.innerHeight,
      canvas: c ? { w: Math.round(c.width), h: Math.round(c.height), bottom: Math.round(c.bottom) } : null,
      runBottom: run ? Math.round(run.bottom) : null,
      small: [...new Set(small)].slice(0, 6),
    };
  });

for (const [w, h, touch] of VIEWPORTS) {
  const ctx = await context(w, h, touch);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${BASE}/?as=lay${w}x${h}`);
  await waitReady(page);
  await page.waitForTimeout(900);
  const label = `${w}x${h}`;
  const m = await metrics(page);
  R.rec(`${label} play: no horizontal overflow`, m.overflow <= 0, `${m.overflow}`);
  R.rec(`${label} play: text ≥ 12px`, m.small.length === 0, m.small.join(', ') || 'ok');
  if ((w === 800 && h === 660) || (w === 400 && h === 660)) {
    R.rec(`${label}: board bottom in first viewport`, m.canvas && m.canvas.bottom <= m.vh, JSON.stringify(m.canvas));
    R.rec(`${label}: Run button in first viewport`, m.runBottom !== null && m.runBottom <= m.vh, `run bottom ${m.runBottom} / ${m.vh}`);
  }
  R.rec(`${label} play: canvas`, m.canvas && m.canvas.w > 250, JSON.stringify(m.canvas));
  await snap(page, `play-${label}`);
  if (BEFORE) {
    await ctx.close();
    continue;
  }
  for (const tab of ['build', 'daily', 'leaderboard']) {
    await page.click(`#rr-tab-${tab}`);
    await page.waitForTimeout(800);
    const mt = await metrics(page);
    R.rec(`${label} ${tab}: no horizontal overflow`, mt.overflow <= 0, `${mt.overflow}`);
    await snap(page, `${tab}-${label}`);
  }
  await page.click('#rr-tab-play');
  await page.waitForTimeout(600);
  const drawerBtn = await page.$('.rr-community-btn');
  if (drawerBtn && (await drawerBtn.isVisible())) {
    await drawerBtn.click();
    await page.waitForSelector('.rr-dialog .rr-feed .rr-card[data-id]', { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(500);
    const md = await metrics(page);
    R.rec(`${label} community drawer: opens with cards, no overflow`, (await page.$$('.rr-dialog .rr-card[data-id]')).length > 0 && md.overflow <= 0, `${md.overflow}`);
    await snap(page, `community-${label}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    R.rec(`${label} community drawer: Escape closes, feed back`, !(await page.$('.rr-dialog')));
  }
  // Selection toolbar + success overlay (daily: magnet at 770,200 solves it).
  await page.click('.rr-tray [data-part="magnet"]');
  await page.waitForTimeout(100);
  await page.$eval('.rr-board-host canvas', (c) => c.scrollIntoView({ block: 'nearest' }));
  await tapWorld(page, 770, 200, Boolean(touch));
  await page.waitForTimeout(250);
  await tapWorld(page, 770, 200, Boolean(touch));
  await page.waitForTimeout(250);
  await snap(page, `selected-${label}`);
  await page.click('.rr-btn--run');
  await page.waitForSelector('.rr-result:not([hidden]) .rr-result-title', { timeout: 30000 });
  await page.waitForTimeout(450);
  await snap(page, `success-${label}`);
  const title = await page.textContent('.rr-result-title');
  R.rec(`${label}: success overlay`, title === 'Machine complete!', title);
  await page.waitForTimeout(1300);
  R.rec(`${label}: confetti cleaned up`, (await page.$$('.rr-confetti i')).length === 0);
  R.rec(`${label}: no page errors`, errors.length === 0, errors.join(' | ') || 'none');
  await ctx.close();
}

async function tour(w, h, touch) {
  const label = `${w}x${h}`;
  const ctx = await context(w, h, touch, false);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/?as=tour${w}`);
  await waitReady(page);
  await page.waitForSelector('.rr-tour-card', { timeout: 6000 });
  await page.waitForTimeout(400);
  const step = () => page.textContent('.rr-tour-step');
  const press = async (sel) => {
    if (touch) await page.tap(sel);
    else await page.click(sel);
  };
  R.rec(`${label} tour: step 1 shown`, /1\s*\/\s*5/.test(await step()), await page.textContent('.rr-tour-card'));
  R.rec(`${label} tour: focus moved into card`, await page.evaluate(() => Boolean(document.activeElement?.closest('.rr-tour-card'))));
  await snap(page, `tour-1-${label}`);
  await press('.rr-tour-next');
  await page.waitForTimeout(500);
  R.rec(`${label} tour: step 2`, /2\s*\/\s*5/.test(await step()), await step());
  await snap(page, `tour-2-${label}`);
  const part = await page.getAttribute('.rr-tour-target', 'data-part').catch(() => null);
  const tileSel = `.rr-tray [data-part="${part ?? 'ramp'}"]`;
  await press(tileSel);
  await page.waitForTimeout(500);
  R.rec(`${label} tour: tile click advances to step 3`, /3\s*\/\s*5/.test(await step()), `${part} → ${await step()}`);
  await snap(page, `tour-3-${label}`);
  await page.$eval('.rr-board-host canvas', (c) => c.scrollIntoView({ block: 'nearest' }));
  await tapWorld(page, part === 'magnet' ? 770 : 1000, part === 'magnet' ? 200 : 100, Boolean(touch));
  await page.waitForTimeout(500);
  R.rec(`${label} tour: placing advances to step 4`, /4\s*\/\s*5/.test(await step()), await step());
  await snap(page, `tour-4-${label}`);
  await press('.rr-tour-next');
  await page.waitForTimeout(500);
  R.rec(`${label} tour: step 5`, /5\s*\/\s*5/.test(await step()), await step());
  await snap(page, `tour-5-${label}`);
  await press('.rr-btn--run');
  await page.waitForSelector('.rr-tour-card .rr-tour-done', { timeout: 30000 });
  await page.waitForTimeout(500);
  await snap(page, `tour-done-${label}`);
  await press('.rr-tour-done');
  await page.waitForTimeout(300);
  R.rec(`${label} tour: closes on Done`, !(await page.$('.rr-tour-card')));
  R.rec(`${label} tour: completion stored`, (await page.evaluate(() => localStorage.getItem('rr:tutorial-done'))) === 'true');
  await page.reload();
  await waitReady(page);
  await page.waitForTimeout(1500);
  R.rec(`${label} tour: not shown after reload`, !(await page.$('.rr-tour-card')));
  // Help dialog can restart the tour; Escape skips.
  await press('button[aria-label="How to play"]');
  await page.waitForSelector('.rr-dialog');
  await snap(page, `help-${label}`);
  await press('.rr-dialog button:has-text("Restart tour")');
  await page.waitForSelector('.rr-tour-card', { timeout: 3000 });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  R.rec(`${label} tour: restart from help + Escape skips`, !(await page.$('.rr-tour-card')));
  await ctx.close();
}

if (!BEFORE) {
  await tour(1366, 768, false);
  await tour(400, 660, true);
}
await browser.close();
// Kept out of results/ so run.mjs totals only cover the QA suite.
writeFileSync(join(DIR, `${BEFORE ? 'before-' : ''}results.json`), JSON.stringify(R.checks, null, 2));
const failed = R.checks.filter((c) => !c.pass);
console.log(`[layout] ${R.checks.length - failed.length}/${R.checks.length} passed${failed.length ? ` — FAILED: ${failed.map((c) => c.name).join('; ')}` : ''}`);
