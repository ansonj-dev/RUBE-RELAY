// 10 ms envelope + onset list for selected effects, used to choose trim points.
//   node tests/audio/onsets.mjs
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const files = ['effects/part-placement.mp3', 'effects/bumper-bounce.mp3', 'effects/rolling-ball.mp3', 'effects/gear-fan-activation.mp3', 'effects/chain-reaction.mp3', 'effects/fail-reset.mp3', 'effects/victory-jingle.mp3'];
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' });
const page = await browser.newPage();
for (const f of files) {
  const b64 = readFileSync(join(ROOT, 'RUBE_RELAY_AUDIO_PACK', f)).toString('base64');
  const r = await page.evaluate(async (data) => {
    const bin = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const buf = await new OfflineAudioContext(2, 44100, 44100).decodeAudioData(bin.buffer);
    const d = buf.getChannelData(0);
    const w = Math.floor(buf.sampleRate / 100);
    const env = [];
    for (let s = 0; s + w <= d.length; s += w) {
      let e = 0;
      for (let i = s; i < s + w; i++) e += d[i] * d[i];
      env.push(Math.round(10 * Math.log10(e / w + 1e-12)));
    }
    const onsets = [];
    for (let i = 1; i < env.length; i++) if (env[i] > -40 && env[i] - env[i - 1] >= 12) onsets.push(i * 10);
    return { env, onsets };
  }, b64);
  console.log(`${f}\n  onsets(ms): ${r.onsets.join(', ')}\n  env10ms: ${r.env.join(' ')}`);
}
await browser.close();
