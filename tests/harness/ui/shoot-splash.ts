/**
 * Inline feed splash: screenshots + behaviour checks against the built app.
 * Run after `npm run build`:
 *   node --experimental-strip-types tests/harness/ui/shoot-splash.ts
 * Serves dist/client itself on a random port (plus a /feed.html host page
 * that embeds the splash in an iframe so it can be scrolled out of view).
 */
import { chromium, type Frame, type Page } from 'playwright-core';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';

const ROOT = fileURLToPath(new URL('../../../dist/client/', import.meta.url));
const OUT = fileURLToPath(new URL('./screenshots/splash/', import.meta.url));
mkdirSync(OUT, { recursive: true });
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.mp3': 'audio/mpeg',
  '.map': 'application/json',
};
const FEED = `<!doctype html><link rel="icon" href="data:,"><body style="margin:0;background:#111">
<iframe id="post" src="/splash.html" style="display:block;border:0;width:470px;height:345px"></iframe>
<div style="height:3000px"></div></body>`;

const server = createServer((req, res) => {
  const path = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/');
  if (path === '/feed.html') {
    res.writeHead(200, { 'content-type': TYPES['.html'] ?? '' }).end(FEED);
    return;
  }
  const file = normalize(join(ROOT, path === '/' ? 'splash.html' : path));
  try {
    if (!file.startsWith(normalize(ROOT)) || !statSync(file).isFile()) throw new Error('nope');
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
  } catch {
    res.writeHead(404).end('not found');
  }
});
await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

const results: string[] = [];
const check = (ok: boolean, label: string) => results.push(`${ok ? 'OK  ' : 'FAIL'} ${label}`);

/** Records every media element that play() is called on. */
function audioSpy() {
  const w = window as unknown as { __rrPlayed: HTMLMediaElement[] };
  w.__rrPlayed = [];
  const orig = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
    w.__rrPlayed.push(this);
    return orig.call(this);
  };
}
type Probe = { count: number; paused: boolean | null; src: string; volume: number };
async function probe(target: Page | Frame): Promise<Probe> {
  return target.evaluate(() => {
    const list = (window as unknown as { __rrPlayed: HTMLMediaElement[] }).__rrPlayed;
    const a = list[list.length - 1];
    return { count: list.length, paused: a ? a.paused : null, src: a ? a.currentSrc || a.src : '', volume: a ? a.volume : 0 };
  });
}
async function frameAt(page: Page, ms: number) {
  await page.evaluate((t) => {
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = t;
    }
  }, ms);
}
async function overflow(page: Page, label: string) {
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, sh: document.documentElement.scrollHeight, ih: window.innerHeight }));
  check(r.sw <= r.iw && r.sh <= r.ih, `${label} no overflow (scroll ${r.sw}x${r.sh} vs ${r.iw}x${r.ih})`);
}
function watchErrors(page: Page, label: string) {
  page.on('pageerror', (e) => results.push(`FAIL ${label} pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') results.push(`FAIL ${label} console.error: ${m.text()}`);
  });
}

const CYCLE = 5600;
const LOOP0 = 1100;
const FRAMES: [string, number][] = [
  ['entrance', 380],
  ['ledge', LOOP0 + 0.12 * CYCLE],
  ['plank', LOOP0 + 0.3 * CYCLE],
  ['bumper', LOOP0 + 0.452 * CYCLE],
  ['basket', LOOP0 + 0.6 * CYCLE],
];
const SIZES: [number, number][] = [
  [470, 345],
  [360, 300],
  [720, 400],
];

const browser = await chromium.launch({ executablePath: CHROME, args: ['--autoplay-policy=user-gesture-required'] });
try {
  for (const [w, h] of SIZES) {
    const tag = `${w}x${h}`;
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    watchErrors(page, tag);
    await page.goto(`${BASE}/splash.html`);
    await page.waitForTimeout(300);
    for (const [name, t] of FRAMES) {
      await frameAt(page, t);
      await page.screenshot({ path: `${OUT}${name}-${tag}.png` });
    }
    await frameAt(page, LOOP0 + 3 * CYCLE + 0.72 * CYCLE); // third loop, ball resting in the basket
    await page.screenshot({ path: `${OUT}settled-${tag}.png` });
    await overflow(page, tag);
    await ctx.close();
    const rctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    const rpage = await rctx.newPage();
    watchErrors(rpage, `${tag} reduced`);
    await rpage.goto(`${BASE}/splash.html`);
    await rpage.waitForTimeout(400);
    const running = await rpage.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    check(running === 0, `${tag} reduced motion: ${running} running animations`);
    await rpage.screenshot({ path: `${OUT}reduced-${tag}.png` });
    await rctx.close();
  }

  // ---- Music + visibility behaviour (standalone page).
  {
    const ctx = await browser.newContext({ viewport: { width: 470, height: 345 } });
    await ctx.addInitScript(audioSpy);
    const page = await ctx.newPage();
    watchErrors(page, 'music');
    const mp3: string[] = [];
    page.on('request', (r) => {
      if (r.url().endsWith('.mp3')) mp3.push(r.url());
    });
    await page.goto(`${BASE}/splash.html`);
    await page.waitForTimeout(2500);
    const before = await probe(page);
    check(before.count === 0 && mp3.length === 0, `nothing played or downloaded before tap (play calls ${before.count}, mp3 requests ${mp3.length})`);
    const btn = page.locator('#splash-music');
    check((await btn.getAttribute('aria-label')) === 'Play music', 'toggle starts as "Play music"');
    await btn.click();
    await page.waitForTimeout(1600);
    const on = await probe(page);
    check(on.paused === false && on.src.endsWith('/assets/audio/music/main-gameplay-theme.mp3'), `tap plays ${on.src} (paused=${String(on.paused)})`);
    check(Math.abs(on.volume - 0.35) < 0.02, `volume faded in to ${on.volume.toFixed(2)}`);
    check((await btn.getAttribute('aria-pressed')) === 'true' && (await btn.getAttribute('aria-label')) === 'Mute music', 'toggle shows pressed / "Mute music"');
    await page.screenshot({ path: `${OUT}music-on-470x345.png` });
    // Fake a hidden document.
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(200);
    const hidden = await probe(page);
    check(hidden.paused === true, `hidden document pauses music (paused=${String(hidden.paused)})`);
    const idleHidden = await page.evaluate(() => document.getAnimations().every((a) => a.playState !== 'running'));
    check(idleHidden, 'hidden document: no running animations');
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(1500);
    const back = await probe(page);
    check(back.paused === false, `visible again resumes music (paused=${String(back.paused)})`);
    await btn.click();
    await page.waitForTimeout(700);
    const off = await probe(page);
    check(off.paused === true, `second tap fades out and pauses (paused=${String(off.paused)})`);
    // Play press fades music out.
    await btn.click();
    await page.waitForTimeout(1400);
    await page.locator('#splash-play').click({ force: true }); // breathing CTA is never 'stable'
    await page.waitForTimeout(700);
    const left = await probe(page);
    check(left.paused === true, `Play press stops splash music (paused=${String(left.paused)})`);
    await ctx.close();
  }

  // ---- Saved game mute: toggle starts off, no auto resume, tap still works.
  {
    const ctx = await browser.newContext({ viewport: { width: 470, height: 345 } });
    await ctx.addInitScript(audioSpy);
    await ctx.addInitScript(() => localStorage.setItem('rr:audio', JSON.stringify({ muted: true, master: 0.8 })));
    const page = await ctx.newPage();
    watchErrors(page, 'muted');
    await page.goto(`${BASE}/splash.html`);
    await page.waitForTimeout(1500);
    check((await probe(page)).count === 0, 'saved mute: nothing plays on load');
    await page.locator('#splash-music').click();
    await page.waitForTimeout(800);
    check((await probe(page)).paused === false, 'saved mute: tap still plays');
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(800);
    const p = await probe(page);
    const pressed = await page.locator('#splash-music').getAttribute('aria-pressed');
    check(p.paused === true && pressed === 'false', `saved mute: no auto-resume after hide (paused=${String(p.paused)}, pressed=${pressed ?? ''})`);
    await ctx.close();
  }

  // ---- Feed: scroll the post out of view inside a host page.
  {
    const ctx = await browser.newContext({ viewport: { width: 520, height: 420 } });
    await ctx.addInitScript(audioSpy);
    const page = await ctx.newPage();
    watchErrors(page, 'feed');
    await page.goto(`${BASE}/feed.html`);
    const frame = page.frames().find((f) => f.url().endsWith('/splash.html'));
    if (!frame) throw new Error('splash iframe not found');
    await frame.waitForLoadState();
    await page.waitForTimeout(1500);
    const runningOn = await frame.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    check(runningOn > 0, `feed on screen: ${runningOn} running animations`);
    await frame.locator('#splash-music').click();
    await page.waitForTimeout(1500);
    check((await probe(frame)).paused === false, 'feed: music playing on screen');
    await page.evaluate(() => window.scrollTo(0, 1500));
    await page.waitForTimeout(900);
    const idle = await frame.evaluate(() => document.getAnimations().every((a) => a.playState !== 'running'));
    check(idle, 'feed scrolled away: every animation paused');
    check((await probe(frame)).paused === true, 'feed scrolled away: music paused');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(1500);
    check((await probe(frame)).paused === false, 'feed scrolled back: music resumed');
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(results.join('\n'));
if (results.some((r) => r.startsWith('FAIL'))) process.exitCode = 1;
