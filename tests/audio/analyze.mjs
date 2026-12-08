// Decodes every MP3 in RUBE_RELAY_AUDIO_PACK in Chrome (Web Audio) and prints
// measurable properties: duration, leading/trailing silence, peak/RMS, a coarse
// loudness envelope, band energy (speech band share) and loop-seam continuity.
//   node tests/audio/analyze.mjs
import { chromium } from 'playwright-core';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PACK = join(ROOT, 'RUBE_RELAY_AUDIO_PACK');
const files = [];
for (const sub of ['music', 'effects']) {
  for (const n of readdirSync(join(PACK, sub))) if (n.toLowerCase().endsWith('.mp3')) files.push(`${sub}/${n}`);
}

const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' });
const page = await browser.newPage();
await page.goto('about:blank');
const out = [];
for (const f of files) {
  const b64 = readFileSync(join(PACK, f)).toString('base64');
  const r = await page.evaluate(async (data) => {
    const bin = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const ctx = new OfflineAudioContext(2, 44100, 44100);
    const buf = await ctx.decodeAudioData(bin.buffer);
    const sr = buf.sampleRate;
    const n = buf.length;
    const mono = new Float32Array(n);
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) mono[i] += d[i] / buf.numberOfChannels;
    }
    let peak = 0;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const a = Math.abs(mono[i]);
      if (a > peak) peak = a;
      sum += mono[i] * mono[i];
    }
    const thr = 0.01; // ~ -40 dBFS
    let lead = 0;
    while (lead < n && Math.abs(mono[lead]) < thr) lead++;
    let tail = n - 1;
    while (tail > 0 && Math.abs(mono[tail]) < thr) tail--;
    // 100 ms RMS envelope (dBFS)
    const win = Math.floor(sr / 10);
    const env = [];
    for (let s = 0; s + win <= n; s += win) {
      let e = 0;
      for (let i = s; i < s + win; i++) e += mono[i] * mono[i];
      env.push(Math.round(10 * Math.log10(e / win + 1e-12)));
    }
    // Band energy via offline render through filters.
    async function band(lo, hi) {
      const oc = new OfflineAudioContext(1, n, sr);
      const src = oc.createBufferSource();
      src.buffer = buf;
      let node = src;
      if (lo) { const f = oc.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = lo; node.connect(f); node = f; }
      if (hi) { const f = oc.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = hi; node.connect(f); node = f; }
      node.connect(oc.destination);
      src.start();
      const rb = await oc.startRendering();
      const d = rb.getChannelData(0);
      let e = 0;
      for (let i = 0; i < d.length; i++) e += d[i] * d[i];
      return e;
    }
    const total = await band(0, 0);
    const low = await band(0, 250);
    const voice = await band(300, 3400);
    const high = await band(4000, 0);
    // Loop seam: RMS of last/first 50 ms and jump between last and first sample.
    const w50 = Math.floor(sr / 20);
    const rms = (a, b) => { let e = 0; for (let i = a; i < b; i++) e += mono[i] * mono[i]; return Math.round(10 * Math.log10(e / (b - a) + 1e-12)); };
    return {
      duration: +(n / sr).toFixed(3),
      sampleRate: sr,
      channels: buf.numberOfChannels,
      peakDb: +(20 * Math.log10(peak + 1e-12)).toFixed(1),
      rmsDb: +(10 * Math.log10(sum / n + 1e-12)).toFixed(1),
      leadSilenceMs: Math.round((lead / sr) * 1000),
      tailSilenceMs: Math.round(((n - 1 - tail) / sr) * 1000),
      audibleMs: Math.round(((tail - lead) / sr) * 1000),
      bands: { low: +(low / total).toFixed(2), voice: +(voice / total).toFixed(2), high: +(high / total).toFixed(2) },
      seam: { startDb: rms(0, w50), endDb: rms(n - w50, n), jump: +Math.abs(mono[n - 1] - mono[0]).toFixed(3) },
      envelope: env,
    };
  }, b64);
  out.push({ file: f, ...r });
  console.log(`${f.padEnd(42)} ${r.duration}s  peak ${r.peakDb}dB rms ${r.rmsDb}dB  lead ${r.leadSilenceMs}ms tail ${r.tailSilenceMs}ms audible ${r.audibleMs}ms  bands ${JSON.stringify(r.bands)} seam ${JSON.stringify(r.seam)}`);
}
await browser.close();
writeFileSync(join(ROOT, 'tests', 'audio', 'analysis.json'), JSON.stringify(out, null, 1));
