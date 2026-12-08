// One-off community icon renderer using the real game emblem SVG.
// Run: node --experimental-strip-types banners/make-icon.mjs
import { chromium } from 'playwright-core';
import { writeFileSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { emblemSvg } from '../src/client/ui/brand.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const S = 256;
const page = `<!doctype html><html><head><style>
html,body{margin:0;width:${S}px;height:${S}px;overflow:hidden}
.bg{position:absolute;inset:0;
  background:
    linear-gradient(#7fb0ff1f 1px,transparent 1px) 0 0/16px 16px,
    linear-gradient(90deg,#7fb0ff1f 1px,transparent 1px) 0 0/16px 16px,
    radial-gradient(circle at 50% 40%,#2a63b8,#15336b 70%,#0d1f45)}
.em{position:absolute;left:50%;top:50%;width:200px;height:200px;
  transform:translate(-52%,-55%);filter:drop-shadow(0 6px 8px rgba(0,0,0,.45))}
.em svg{width:100%;height:100%}
</style></head><body><div class="bg"></div><div class="em">${emblemSvg(200)}</div></body></html>`;

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
for (const scale of [1, 2]) {
  const p = await browser.newPage({ viewport: { width: S, height: S }, deviceScaleFactor: scale });
  const tmp = join(HERE, '_tmp-icon.html');
  writeFileSync(tmp, page);
  await p.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  unlinkSync(tmp);
  await p.screenshot({ path: join(HERE, `icon-${S * scale}x${S * scale}.png`) });
  await p.close();
}
await browser.close();
console.log('done');
