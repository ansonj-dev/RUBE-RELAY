// Sections L (accessibility), M (integrity), N (cleanup).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, bootstrap, dismissDialogs, launch, openAs, placePart, recorder, runAndWait, shot, waitReady } from './lib.mjs';

const browser = await launch();
const L = recorder('L');
const M = recorder('M');
const N = recorder('N');

// Count started-but-not-stopped audio source nodes (loops) for N.
const audioProbe = () => {
  const active = new Set();
  window.__rrAudio = { active, started: 0 };
  for (const proto of [AudioBufferSourceNode.prototype, OscillatorNode.prototype]) {
    const start = proto.start;
    const stop = proto.stop;
    proto.start = function (...a) {
      active.add(this);
      window.__rrAudio.started++;
      this.addEventListener('ended', () => active.delete(this));
      return start.apply(this, a);
    };
    proto.stop = function (...a) {
      active.delete(this);
      return stop.apply(this, a);
    };
  }
};

const { ctx, page, errors } = await openAs(browser, 'carol');
await ctx.addInitScript(audioProbe);
await page.reload();
await waitReady(page);
await dismissDialogs(page);

// ------------------------------------------------------------------ L: accessible names
const unnamed = {};
for (const tab of ['play', 'build', 'daily', 'leaderboard']) {
  await page.click(`#rr-tab-${tab}`);
  await page.waitForTimeout(700);
  unnamed[tab] = await page.evaluate(() => {
    const out = [];
    for (const b of document.querySelectorAll('button, [role="button"], [role="tab"], [role="menuitem"], input, select, textarea')) {
      if (b.closest('[hidden]') || b.getBoundingClientRect().width === 0) continue;
      let name = b.getAttribute('aria-label') ?? '';
      if (!name && b.getAttribute('aria-labelledby')) name = document.getElementById(b.getAttribute('aria-labelledby'))?.textContent ?? '';
      if (!name && b.id) name = document.querySelector(`label[for="${b.id}"]`)?.textContent ?? '';
      if (!name && b.tagName === 'BUTTON') name = b.textContent ?? '';
      if (!name) name = b.getAttribute('title') ?? '';
      if (!name.trim()) out.push(b.outerHTML.slice(0, 120));
    }
    return out;
  });
  L.rec(`${tab}: every control has an accessible name`, unnamed[tab].length === 0, unnamed[tab].join(' | ') || 'all named');
}
// Settings dialog controls
await page.click('#rr-tab-play');
await page.click('button[aria-label="Settings"]');
await page.waitForSelector('.rr-dialog');
const dlgUnnamed = await page.$$eval('.rr-dialog button, .rr-dialog input', (els) =>
  els.filter((b) => !(b.getAttribute('aria-label') || b.textContent?.trim() || (b.id && document.querySelector(`label[for="${b.id}"]`)?.textContent?.trim()))).map((b) => b.outerHTML.slice(0, 100))
);
L.rec('settings dialog controls named', dlgUnnamed.length === 0, dlgUnnamed.join(' | ') || 'all named');

// ------------------------------------------------------------------ L: dialogs trap focus + Escape
const inside = [];
for (let i = 0; i < 14; i++) {
  await page.keyboard.press(i % 5 === 4 ? 'Shift+Tab' : 'Tab');
  inside.push(await page.evaluate(() => Boolean(document.activeElement?.closest('.rr-dialog'))));
}
L.rec('dialog traps focus (14 Tab/Shift+Tab presses)', inside.every(Boolean), inside.join(','));
await page.keyboard.press('Escape');
await page.waitForTimeout(150);
const restored = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
L.rec('Escape closes dialog and restores focus', !(await page.$('.rr-dialog')) && restored === 'Settings', `focus → ${restored}`);

// ------------------------------------------------------------------ L: tab order + focus ring
await page.evaluate(() => {
  document.activeElement?.blur();
  window.scrollTo(0, 0);
});
const seen = [];
let ring = null;
for (let i = 0; i < 70; i++) {
  await page.keyboard.press('Tab');
  const info = await page.evaluate(() => {
    const a = document.activeElement;
    if (!a) return null;
    const st = getComputedStyle(a);
    return {
      d: `${a.getAttribute('role') ?? a.tagName.toLowerCase()}:${(a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 30)}`,
      run: a.classList.contains('rr-btn--run'),
      tile: a.classList.contains('rr-tile'),
      tab: a.getAttribute('role') === 'tab' && a.classList.contains('rr-tab'),
      ring: (st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) >= 2) || (st.boxShadow && st.boxShadow !== 'none'),
      outline: `${st.outlineStyle} ${st.outlineWidth} ${st.outlineColor} | ${st.boxShadow.slice(0, 60)}`,
    };
  });
  if (!info) continue;
  seen.push(info);
  if (info.run && ring === null) {
    ring = info;
    await shot(page, 'L-focus-run');
  }
}
L.rec('Tab reaches section tabs', seen.some((s) => s.tab), seen.filter((s) => s.tab).map((s) => s.d).join(', '));
L.rec('Tab reaches Run', seen.some((s) => s.run));
L.rec('Tab reaches palette tiles', seen.some((s) => s.tile), `${seen.filter((s) => s.tile).length} tiles`);
L.rec('visible focus ring on Run', Boolean(ring?.ring), ring?.outline ?? 'n/a');
const noRing = seen.filter((s) => !s.ring && !s.d.startsWith('body:')).map((s) => s.d);
L.rec('every Tab stop shows a focus indicator', noRing.length === 0, noRing.join(' | ') || `${seen.length} stops OK`);

// ------------------------------------------------------------------ L: aria-live on placement
const daily = (await bootstrap(page)).daily.challenge;
await placePart(page, 'ramp', 1000, 100);
await page.waitForTimeout(120);
const live = await page.$eval('.rr-app > .rr-sr[role="status"]', (e) => e.textContent);
L.rec('aria-live status updates on placement', /placed/i.test(live), live);

// ------------------------------------------------------------------ L: reduced motion
{
  const c2 = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
  const p2 = await c2.newPage();
  await p2.goto(`${BASE}/?as=reduced`);
  await waitReady(p2);
  await dismissDialogs(p2);
  const rootCls = await p2.$eval('#app', (e) => e.className);
  await p2.click('button[aria-label="Settings"]');
  await p2.waitForSelector('#rr-set-motion');
  const checked = await p2.isChecked('#rr-set-motion');
  L.rec('prefers-reduced-motion → Reduce motion default on', checked && rootCls.includes('rr-reduced-motion'), `checked=${checked} root="${rootCls}"`);
  await p2.keyboard.press('Escape');
  const anim = await p2.evaluate(() => {
    const el = document.querySelector('.rr-tab');
    return el ? getComputedStyle(el).transitionDuration : '';
  });
  L.rec('reduced motion: transitions disabled', /^0s/.test(anim) || anim === '' || /0\.0+1s|1e-05s/.test(anim), `tab transition-duration ${anim}`);
  await c2.close();
}

// ------------------------------------------------------------------ L: contrast (tokens)
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lum = (rgb) => {
  const [r, g, b] = rgb.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [l1, l2] = [lum(hex(a)), lum(hex(b))].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};
const tokens = Object.fromEntries([...readFileSync('src/client/styles/tokens.css', 'utf8').matchAll(/--(rr-[a-z-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
const contrast = [];
for (const fg of ['rr-text', 'rr-muted', 'rr-faint', 'rr-cyan', 'rr-orange', 'rr-yellow']) {
  for (const bg of ['rr-bg', 'rr-panel', 'rr-panel-raised', 'rr-panel-hover']) {
    const r = ratio(tokens[fg], tokens[bg]);
    contrast.push({ fg, bg, r: Math.round(r * 100) / 100 });
  }
}
const body = contrast.filter((c) => ['rr-text', 'rr-muted'].includes(c.fg));
L.rec('text & muted on all panels ≥ 4.5:1', body.every((c) => c.r >= 4.5), body.map((c) => `${c.fg}/${c.bg} ${c.r}`).join(', '));
const faint = contrast.filter((c) => c.fg === 'rr-faint');
L.rec('faint on panels (info; ≥4.5 needed only if used for text)', true, faint.map((c) => `${c.bg} ${c.r}`).join(', '));
// Runtime spot check of actual computed colors for muted text on its panel
const spot = await page.evaluate(() => {
  const res = [];
  const parse = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  for (const sel of ['.rr-muted', '.rr-card-by', '.rr-dock-help', '.rr-stage-meta', '.rr-budget', '.rr-solve']) {
    const el = document.querySelector(sel);
    if (!el || el.closest('[hidden]')) continue;
    res.push({ sel, color: getComputedStyle(el).color });
  }
  return res;
});
L.rec('runtime muted text colours sampled', spot.length > 0, spot.map((s) => `${s.sel} ${s.color}`).join('; '));

// ------------------------------------------------------------------ M: static greps
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const clientFiles = walk('src/client').filter((f) => /\.(ts|html)$/.test(f));
const inner = [];
const todo = [];
const fixtures = [];
for (const f of clientFiles) {
  const lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((l, i) => {
    if (/innerHTML/.test(l)) inner.push(`${f}:${i + 1}: ${l.trim()}`);
    if (/\b(TODO|FIXME|XXX)\b/.test(l)) todo.push(`${f}:${i + 1}`);
    if (/(online|players online|\d{2,}\s*(plays|players|clears))|fixture|lorem|u\/[a-z_]+\d|fake/i.test(l) && !/^\s*(\*|\/\/)/.test(l)) fixtures.push(`${f}:${i + 1}: ${l.trim().slice(0, 100)}`);
  });
}
M.rec('innerHTML uses limited to static SVG helper', inner.every((l) => /dom\.ts:\d+: span\.innerHTML = markup/.test(l) || /splash\.ts:\d+: .*(blueprintSketchSvg|emblemSvg|emblemLayersSvg|em\.gear|wordmarkSvg)/.test(l)), inner.join(' || '));
M.rec('no TODO/FIXME in client', todo.length === 0, todo.join(', ') || 'none');
M.rec('no hardcoded metrics / fixture names in client', fixtures.length === 0, fixtures.join(' || ') || 'none');
// Post data compactness (server constant + builder)
const pub = readFileSync('src/server/publish.ts', 'utf8');
M.rec('post data bounded (POST_DATA_MAX_BYTES check present)', /POST_DATA_MAX_BYTES/.test(pub));
// Fake-success guard: success card only from runFinished outcome
const app = readFileSync('src/client/ui/app.ts', 'utf8');
M.rec('success UI only from simulation outcome', /const ok = outcome\.result === 'success'/.test(app));

// ------------------------------------------------------------------ M: dead buttons
async function clickAllButtons(tab) {
  await page.click(`#rr-tab-${tab}`);
  await page.waitForTimeout(300);
  if (await page.$('.rr-dialog')) await page.click('.rr-dialog button:has-text("Leave editor")');
  await page.waitForTimeout(400);
  const dead = [];
  let clicked = 0;
  const count = await page.$$eval('button', (b) => b.length);
  for (let i = 0; i < count; i++) {
    const info = await page.evaluate((idx) => {
      const b = document.querySelectorAll('button')[idx];
      if (!b || b.disabled || b.closest('[hidden]') || b.getBoundingClientRect().width === 0 || getComputedStyle(b).visibility === 'hidden') return null;
      if (b.closest('.rr-dialog-layer') || b.classList.contains('rr-tab')) return null;
      const r = b.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight + 2000) return null;
      b.setAttribute('data-qa-i', String(idx));
      return (b.getAttribute('aria-label') ?? b.textContent ?? '').trim().slice(0, 40);
    }, i);
    if (!info) continue;
    // Skip: dismiss tip (removes itself, verified by removal), destructive mod tools
    await page.evaluate(() => {
      window.__qaMut = 0;
      window.__qaObs?.disconnect();
      window.__qaObs = new MutationObserver((m) => (window.__qaMut += m.length));
      window.__qaObs.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    });
    const before = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 60));
    try {
      await page.click(`[data-qa-i="${i}"]`, { timeout: 2000 });
    } catch (e) {
      // Fallback: explicit pointer down/up at the button centre (Playwright's
      // click() can stall when the handler hides the clicked element's panel).
      const box = await page.$(`[data-qa-i="${i}"]`).then((h) => h?.boundingBox());
      if ((await page.evaluate(() => window.__qaMut)) > 0) {
        // The click went through (its handler switched tabs) before Playwright gave up.
        clicked++;
        await page.click(`#rr-tab-${tab}`).catch(() => {});
        if (await page.$('.rr-dialog')) await page.click('.rr-dialog button:has-text("Leave editor")');
        continue;
      }
      if (box) {
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.up();
        await page.waitForTimeout(250);
        if ((await page.evaluate(() => window.__qaMut)) > 0) {
          clicked++;
          await page.click(`#rr-tab-${tab}`).catch(() => {});
          if (await page.$('.rr-dialog')) await page.click('.rr-dialog button:has-text("Leave editor")');
          continue;
        }
      }
      const why = e.message.match(/<[^\n]*intercepts pointer events/)?.[0] ?? e.message.split('\n').slice(0, 6).join(' / ');
      dead.push(`${info} (not clickable: ${why.slice(0, 220)})`);
      continue;
    }
    clicked++;
    await page.waitForTimeout(250);
    const mut = await page.evaluate(() => window.__qaMut);
    const after = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 60));
    if (mut === 0 && before === after) dead.push(info);
    // restore
    for (let k = 0; k < 3 && (await page.$('.rr-dialog')); k++) {
      const cancel = await page.$('.rr-dialog button:has-text("Cancel"), .rr-dialog button:has-text("Keep editing")');
      if (cancel) await cancel.click();
      else await page.keyboard.press('Escape');
      await page.waitForTimeout(150);
    }
    await page.keyboard.press('Escape');
    const curTab = await page.$eval('[role="tab"][aria-selected="true"].rr-tab', (e) => e.id);
    if (curTab !== `rr-tab-${tab}`) {
      await page.click(`#rr-tab-${tab}`);
      await page.waitForTimeout(300);
      if (await page.$('.rr-dialog')) await page.click('.rr-dialog button:has-text("Leave editor")');
    }
    if (await page.$eval('.rr-result', (e) => !e.hidden).catch(() => false)) await page.click('button.rr-btn--slate:has-text("Reset")');
  }
  return { dead, clicked };
}
for (const tab of ['play', 'build', 'daily', 'leaderboard']) {
  const r = await clickAllButtons(tab);
  M.rec(`${tab}: no dead buttons (${r.clicked} clicked)`, r.dead.length === 0, r.dead.join(' | ') || 'all responded');
}
await dismissDialogs(page);
await page.click('#rr-tab-play').catch(() => {});
if (await page.$('.rr-dialog')) await page.click('.rr-dialog button:has-text("Leave editor")');

// ------------------------------------------------------------------ N: cleanup
const boardCanvases = () => page.$$eval('.rr-board-host canvas', (c) => c.length);
const heap = () => page.evaluate(() => performance.memory?.usedJSHeapSize ?? 0);
await page.waitForTimeout(500);
const heap0 = await heap();
for (let i = 0; i < 6; i++) {
  for (const t of ['build', 'daily', 'leaderboard', 'play']) {
    await page.click(`#rr-tab-${t}`);
    await page.waitForTimeout(120);
    if (await page.$('.rr-dialog')) await page.click('.rr-dialog button:has-text("Leave editor")');
  }
}
N.rec('24 tab switches: exactly one board canvas', (await boardCanvases()) === 1, `${await boardCanvases()} board canvas(es), ${await page.$$eval('canvas', (c) => c.length)} canvases total`);
const ids = await page.$$eval('.rr-feed .rr-card[data-id]', (c) => c.map((e) => e.dataset.id));
await page.click('.rr-seg-btn:has-text("New")');
await page.waitForTimeout(500);
const ids2 = await page.$$eval('.rr-feed .rr-card[data-id]', (c) => c.map((e) => e.dataset.id));
const all = [...new Set([...ids, ...ids2])];
const loaded = [];
for (let i = 0; i < 5; i++) {
  const id = all[i % all.length];
  const card = await page.$(`.rr-feed .rr-card[data-id="${id}"]`);
  if (!card) {
    await page.click('.rr-seg-btn:has-text("Featured")');
    await page.waitForTimeout(400);
  }
  await page.click(`.rr-feed .rr-card[data-id="${id}"]`);
  await page.waitForTimeout(700);
  loaded.push(await page.textContent('#rr-stage-title'));
}
const heap1 = await heap();
N.rec('5 challenge loads: still one board canvas', (await boardCanvases()) === 1, `${loaded.join(' → ')}; canvases total ${await page.$$eval('canvas', (c) => c.length)}`);
N.rec('JS heap growth modest', heap1 - heap0 < 30 * 1024 * 1024, `${(heap0 / 1048576).toFixed(1)}MB → ${(heap1 / 1048576).toFixed(1)}MB`);
// Audio loops stop on reset (daily: magnet + rolling ball)
await page.click('#rr-tab-daily');
await page.click('.rr-daily-actions button');
await page.waitForTimeout(600);
const parts = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{"parts":[]}').parts.length, `rr:solution:${daily.id}`);
if (parts < 2) await placePart(page, 'magnet', 770, 200);
await page.click('.rr-btn--run');
let during = 0;
for (let i = 0; i < 20; i++) {
  await page.waitForTimeout(100);
  during = Math.max(during, await page.evaluate(() => window.__rrAudio?.active.size ?? -1));
}
await page.click('button.rr-btn--slate:has-text("Reset")');
await page.waitForTimeout(400);
const afterReset = await page.evaluate(() => window.__rrAudio?.active.size ?? -1);
N.rec('audio loops active during run, stopped on reset', during > 0 && afterReset === 0, `active sources during run ${during}, after reset ${afterReset}, started total ${await page.evaluate(() => window.__rrAudio?.started)}`);
const r = await runAndWait(page);
await page.waitForTimeout(1600);
const afterFinish = await page.evaluate(() => window.__rrAudio?.active.size ?? -1);
N.rec('audio loops stop when run finishes', afterFinish === 0, `${r.title}; active after finish ${afterFinish}`);
L.rec('no console/page errors in a11y session', errors.filter((e) => !/favicon/.test(e)).length === 0, errors.join(' || ') || 'none');

await browser.close();
L.save({ contrast, unnamed });
M.save({ inner, fixtures });
N.save();
