// Heuristic vocal-presence check for the music tracks (cannot replace listening).
// Lead vocals are usually centre-panned and dominate 300–3400 Hz with strong
// syllable-rate (3–8 Hz) amplitude modulation. For each track we measure, in the
// voice band of the MID (L+R) signal minus the SIDE (L−R) signal, the share of
// envelope modulation energy at 3–8 Hz. The "instrumental" Daily track is the
// reference. Prints a per-track score; higher = more speech-like modulation.
//   node tests/audio/vocal-check.mjs
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const files = ['music/Daily Challenge instrumental.mp3', 'music/main-gameplay-theme.mp3', 'music/build-mode-draft.mp3'];
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' });
const page = await browser.newPage();
for (const f of files) {
  const b64 = readFileSync(join(ROOT, 'RUBE_RELAY_AUDIO_PACK', f)).toString('base64');
  const r = await page.evaluate(async (data) => {
    const bin = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const buf = await new OfflineAudioContext(2, 44100, 44100).decodeAudioData(bin.buffer);
    const sr = buf.sampleRate;
    const n = buf.length;
    const L = buf.getChannelData(0);
    const R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
    // Render mid and side through a 300–3400 Hz band-pass.
    async function bandOf(mk) {
      const oc = new OfflineAudioContext(1, n, sr);
      const b = oc.createBuffer(1, n, sr);
      const d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = mk(i);
      const s = oc.createBufferSource();
      s.buffer = b;
      const hp = oc.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300;
      const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400;
      s.connect(hp).connect(lp).connect(oc.destination);
      s.start();
      return (await oc.startRendering()).getChannelData(0);
    }
    const mid = await bandOf((i) => (L[i] + R[i]) / 2);
    const side = await bandOf((i) => (L[i] - R[i]) / 2);
    // 10 ms envelopes
    const hop = Math.floor(sr / 100);
    const env = (x) => { const e = []; for (let s = 0; s + hop <= n; s += hop) { let a = 0; for (let i = s; i < s + hop; i++) a += x[i] * x[i]; e.push(Math.sqrt(a / hop)); } return e; };
    const em = env(mid);
    const es = env(side);
    let midE = 0, sideE = 0;
    for (let i = 0; i < em.length; i++) { midE += em[i] * em[i]; sideE += es[i] * es[i]; }
    // Modulation spectrum of the mid envelope in 4 s windows (DFT at 0.5..20 Hz).
    const W = 400;
    let syl = 0, all = 0;
    for (let s = 0; s + W <= em.length; s += W / 2) {
      const seg = em.slice(s, s + W);
      const mean = seg.reduce((a, b) => a + b, 0) / W;
      for (let f = 0.5; f <= 20; f += 0.25) {
        let re = 0, im = 0;
        for (let k = 0; k < W; k++) { const v = seg[k] - mean; const ph = (2 * Math.PI * f * k) / 100; re += v * Math.cos(ph); im -= v * Math.sin(ph); }
        const p = re * re + im * im;
        all += p;
        if (f >= 3 && f <= 8) syl += p;
      }
    }
    return { syllableShare: +(syl / all).toFixed(3), midToSideDb: +(10 * Math.log10(midE / (sideE + 1e-12))).toFixed(1) };
  }, b64);
  console.log(`${f.padEnd(40)} syllable-rate modulation share ${r.syllableShare}  mid/side (voice band) ${r.midToSideDb} dB`);
}
await browser.close();
