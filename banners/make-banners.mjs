// One-off banner renderer: composes real game screenshots into subreddit banners.
// Run: node banners/make-banners.mjs
import { chromium } from 'playwright-core';
import { writeFileSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SHOTS = join(HERE, '..', 'tests', 'e2e', 'screenshots');
const shot = (name) => pathToFileURL(join(SHOTS, name)).href;
const CHROME = process.env.CHROME ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

// Source screenshots are 1672x941. Header band: y 56..205. Board: x 100..1125, y 345..725.
const HEADER = shot('K-play-1672x941.png');
const BOARD = shot('K-play-1672x941.png');

function html(width) {
  const H = 128;
  // Logo panel: header band scaled so its 149px height fills the banner.
  const ls = H / 149;
  const logoW = 600 + (width - 1072);
  // Board panel: src y 438..726 (ball to floor) scaled to banner height.
  const bs = H / 288;
  const boardW = Math.round(1025 * bs);
  const boardX = width - boardW;
  return `<!doctype html><html><head><style>
  html,body{margin:0;width:${width}px;height:${H}px;overflow:hidden;background:linear-gradient(90deg,#15336b,#1a4a94)}
  .board{position:absolute;left:${boardX}px;top:0;width:${boardW}px;height:${H}px;
    background:url('${BOARD}') no-repeat;background-size:${1672 * bs}px ${941 * bs}px;
    background-position:${-100 * bs}px ${-438 * bs}px;
    -webkit-mask-image:linear-gradient(90deg,transparent,#000 40px)}
  .logo{position:absolute;left:0;top:0;width:${logoW}px;height:${H}px;
    background:url('${HEADER}') no-repeat;background-size:${1672 * ls}px ${941 * ls}px;
    background-position:${-245 * ls}px ${-56 * ls}px;
    -webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 70px),transparent)}
  .cta{position:absolute;right:14px;top:16px;display:flex;align-items:center;gap:7px;
    padding:6px 14px 6px 11px;border-radius:999px;
    background:linear-gradient(180deg,#3fd26a,#1fa24a);border:2px solid #b8ffcc;
    box-shadow:0 3px 0 #0f6b2e,0 6px 14px rgba(0,0,0,.35);
    font:800 15px 'Arial Rounded MT Bold','Nunito','Segoe UI Black',sans-serif;color:#fff;
    text-shadow:0 1px 0 rgba(0,0,0,.35);letter-spacing:.2px;white-space:nowrap}
  .cta i{width:0;height:0;border-left:11px solid #fff;border-top:7px solid transparent;border-bottom:7px solid transparent}
  .sub{position:absolute;right:16px;top:56px;font:700 12px 'Nunito','Segoe UI',sans-serif;color:#e6f0ff;
    text-shadow:0 1px 2px rgba(0,0,0,.6);white-space:nowrap}
  </style></head><body>
  <div class="board"></div><div class="logo"></div>
  <div class="cta"><i></i>Play today's challenge</div>
  <div class="sub">New puzzle every day</div>
  </body></html>`;
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
for (const [w, name] of [[1072, 'banner-desktop-1072x128.png'], [1080, 'banner-mobile-1080x128.png']]) {
  const page = await browser.newPage({ viewport: { width: w, height: 128 }, deviceScaleFactor: 1 });
  const tmp = join(HERE, `_tmp-${w}.html`);
  writeFileSync(tmp, html(w));
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  unlinkSync(tmp);
  await page.screenshot({ path: join(HERE, name) });
  await page.close();
}
await browser.close();
console.log('done');
