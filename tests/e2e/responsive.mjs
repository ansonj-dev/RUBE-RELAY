// Section K: responsive layouts and touch tap-to-place.
import { BASE, bootstrap, launch, recorder, shot, storedSolution, waitReady, worldToClient } from './lib.mjs';

const browser = await launch();
const K = recorder('K');
const VIEWPORTS = [
  [1672, 941],
  [1366, 768],
  [1024, 768],
  [390, 844],
  [360, 800],
];
const TABS = ['play', 'build', 'daily', 'leaderboard'];
const small = [];

for (const [w, h] of VIEWPORTS) {
  const mobile = w < 500;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(mobile ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) });
  await ctx.addInitScript(() => localStorage.setItem('rr:tutorial-done', 'true'));
  const page = await ctx.newPage();
  await page.goto(`${BASE}/?as=resp${w}`);
  await waitReady(page);
  for (const tab of TABS) {
    await page.click(`#rr-tab-${tab}`);
    await page.waitForTimeout(700);
    const m = await page.evaluate(() => {
      const de = document.documentElement;
      const c = document.querySelector('.rr-board-host canvas');
      const r = c?.getBoundingClientRect();
      const stage = document.querySelector('.rr-stage');
      const covered = stage?.classList.contains('is-covered');
      const tooSmall = [];
      for (const b of document.querySelectorAll('button, [role="button"], select, input, textarea')) {
        const br = b.getBoundingClientRect();
        if (br.width === 0 || br.height === 0) continue;
        const st = getComputedStyle(b);
        if (st.visibility === 'hidden' || b.closest('[hidden]')) continue;
        if (br.height < 44 || br.width < 44) tooSmall.push(`${b.getAttribute('aria-label') ?? b.textContent?.trim().slice(0, 24) ?? b.tagName}(${Math.round(br.width)}x${Math.round(br.height)})`);
      }
      return {
        overflow: de.scrollWidth - window.innerWidth,
        canvas: r ? { w: r.width, h: r.height, top: r.top + window.scrollY } : null,
        covered,
        tooSmall,
      };
    });
    const label = `${w}x${h} ${tab}`;
    K.rec(`${label}: no horizontal overflow`, m.overflow <= 0, `scrollWidth-innerWidth=${m.overflow}`);
    if (tab === 'play' || tab === 'build') {
      const aspect = m.canvas ? m.canvas.w / m.canvas.h : 0;
      K.rec(`${label}: canvas visible, aspect ≈ 2.667`, m.canvas && m.canvas.w > 250 && Math.abs(aspect - 1200 / 450) < 0.03, m.canvas ? `${Math.round(m.canvas.w)}x${Math.round(m.canvas.h)} aspect ${aspect.toFixed(3)}` : 'no canvas');
    }
    if (mobile) {
      small.push({ label, list: m.tooSmall });
      K.rec(`${label}: interactive controls ≥44px`, m.tooSmall.length === 0, m.tooSmall.join(', ') || 'all ≥44px');
    }
    await shot(page, `K-${tab}-${w}x${h}`);
    if (tab === 'build' && w === 1672) {
      // leave build without prompts (no edits made)
    }
  }
  if (w === 390) {
    await page.click('#rr-tab-play');
    await page.waitForTimeout(500);
    const daily = (await bootstrap(page)).daily.challenge;
    const tile = await page.$('.rr-tray [data-part="magnet"]');
    await tile.scrollIntoViewIfNeeded();
    const tb = await tile.boundingBox();
    await page.touchscreen.tap(tb.x + tb.width / 2, tb.y + tb.height / 2);
    await page.waitForTimeout(150);
    const armed = await page.getAttribute('.rr-tray [data-part="magnet"]', 'aria-pressed');
    await page.$eval('.rr-board-host canvas', (c) => c.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(200);
    const p = await worldToClient(page, 770, 200);
    await page.touchscreen.tap(p.x, p.y);
    await page.waitForTimeout(250);
    const s = await storedSolution(page, daily.id);
    const placed = s?.parts?.find((x) => x.type === 'magnet');
    K.rec('390x844 touch: tap tile then tap board places part', armed === 'true' && placed && Math.abs(placed.x * 1200 - 770) <= 10 && Math.abs(placed.y * 450 - 200) <= 10, `armed=${armed} ${JSON.stringify(placed)}`);
    await shot(page, 'K-touch-placed-390x844');
  }
  await ctx.close();
}
await browser.close();
K.save({ small });
