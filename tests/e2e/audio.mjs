// Audio integration test (dev only). Starts its own local previews, so the
// normal preview on 5190 is not needed:
//   npm run build; node tests/e2e/audio.mjs
//
// Black-box instrumentation: every AudioBufferSourceNode start / stop and every
// <audio> play / pause is recorded in the page. Cues are identified by their
// baked buffer duration (see public/assets/audio/manifest.json slices).
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHROME, dismissDialogs, placePart, recorder, shot, waitReady } from './lib.mjs';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const A = recorder('AUDIO');

const CUES = {
  part_place: { dur: 0.4 },
  run_start: { dur: 2.85 },
  ball_roll_loop: { dur: 1.95, loop: true },
  bumper_boing: { dur: 0.42 },
  fan_activate: { dur: 1.9 },
  gear_activate: { dur: 0.9 },
  target_success: { dur: 1.0 },
  run_fail: { dur: 1.2 },
};
const cueOf = (s) => {
  for (const [id, c] of Object.entries(CUES)) {
    if (Math.abs(s.dur - c.dur) < 0.006 && Boolean(c.loop) === s.loop) return id;
  }
  return null;
};

function startPreview(port, date) {
  const p = spawn(process.execPath, ['--experimental-strip-types', '--no-warnings=ExperimentalWarning', 'tools/local-preview.ts'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), RR_DATE: date },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`preview ${port} did not start`)), 20000);
    p.stdout.on('data', (d) => {
      if (String(d).includes('local preview')) {
        clearTimeout(t);
        resolve(p);
      }
    });
    p.on('exit', (c) => reject(new Error(`preview exited ${c}`)));
  });
}

const probe = () => {
  const log = [];
  const live = new Set();
  const media = new Set();
  window.__rrA = { log, live, media };
  const P = AudioBufferSourceNode.prototype;
  const start = P.start;
  const stop = P.stop;
  P.start = function (...a) {
    const rec = { t: performance.now(), dur: +(this.buffer?.duration ?? -1).toFixed(3), loop: this.loop, rate: this.playbackRate.value, procedural: !this.buffer || this.buffer.duration > 1.4 && !this.loop && this.buffer.numberOfChannels === 1 };
    log.push(rec);
    live.add(this);
    this.addEventListener('ended', () => live.delete(this));
    return start.apply(this, a);
  };
  P.stop = function (...a) {
    live.delete(this);
    return stop.apply(this, a);
  };
  const M = HTMLMediaElement.prototype;
  const play = M.play;
  M.play = function (...a) {
    media.add(this);
    return play.apply(this, a);
  };
};

const state = (page) =>
  page.evaluate(() => {
    const a = window.__rrA;
    const playing = [...a.media].filter((m) => !m.paused).map((m) => (m.currentSrc || m.src).split('/').pop());
    const rolls = [...a.live].filter((n) => n.loop && n.buffer && Math.abs(n.buffer.duration - 1.95) < 0.006).length;
    return { log: a.log.slice(), live: a.live.size, playing, rolls };
  });

const count = (log, id, since = 0) => log.filter((s) => s.t >= since && cueOfSafe(s) === id).length;
const cueOfSafe = (s) => cueOf(s);

async function openSession(browser, port, user) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  await ctx.addInitScript(probe);
  await ctx.addInitScript(() => localStorage.setItem('rr:tutorial-done', 'true'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${port}/?as=${user}`);
  await waitReady(page);
  await dismissDialogs(page);
  return { ctx, page, errors };
}

async function settleMusic(page, ms = 2200) {
  await page.waitForTimeout(ms);
  return (await state(page)).playing;
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--autoplay-policy=user-gesture-required'] });
const previews = [];
try {
  previews.push(await startPreview(5191, '2026-12-03')); // first-relay: fan, lever, gear
  previews.push(await startPreview(5192, '2026-12-04')); // bounce-house: needs a bumper

  // ------------------------------------------------------------------ session 1
  const s1 = await openSession(browser, 5191, 'audio_a');
  const { page } = s1;
  let st = await state(page);
  A.rec('autoplay: no sound and no music before the first gesture', st.log.length === 0 && st.playing.length === 0, JSON.stringify({ sources: st.log.length, music: st.playing }));

  // First gesture: a harmless click on the stage title.
  await page.click('#rr-stage-title');
  let playing = await settleMusic(page, 2600);
  A.rec('first gesture starts exactly one soundtrack (Daily theme for the daily challenge)', playing.length === 1 && playing[0] === 'daily-challenge-theme.mp3', playing.join(','));

  const expectTrack = async (tabSel, file, label) => {
    await page.click(tabSel);
    await page.waitForTimeout(500);
    const mid = (await state(page)).playing;
    const settled = await settleMusic(page, 1800);
    A.rec(`${label}: crossfades to ${file}`, settled.length === 1 && settled[0] === file && mid.length <= 2, `during ${mid.join('+') || '-'} → after ${settled.join(',')}`);
  };
  await expectTrack('#rr-tab-build', 'build-mode-draft.mp3', 'Build Mode');
  await expectTrack('#rr-tab-leaderboard', 'main-gameplay-theme.mp3', 'Leaderboard');
  await expectTrack('#rr-tab-daily', 'daily-challenge-theme.mp3', 'Daily Event');
  await expectTrack('#rr-tab-play', 'daily-challenge-theme.mp3', 'Play (daily challenge)');

  // Rapid switching never stacks tracks.
  let maxPlaying = 0;
  for (const sel of ['#rr-tab-build', '#rr-tab-leaderboard', '#rr-tab-build', '#rr-tab-daily', '#rr-tab-leaderboard', '#rr-tab-play']) {
    await page.click(sel);
    await page.waitForTimeout(150);
    maxPlaying = Math.max(maxPlaying, (await state(page)).playing.length);
  }
  playing = await settleMusic(page, 2200);
  A.rec('rapid mode switching: never more than 3 voices, settles on one', maxPlaying <= 3 && playing.length === 1 && playing[0] === 'daily-challenge-theme.mp3', `max ${maxPlaying}, settled ${playing.join(',')}`);

  // Community challenge → main theme.
  await page.click('.rr-community-btn:visible', { timeout: 1000 }).catch(() => {});
  await page.waitForTimeout(400);
  const card = await page.$('button.rr-card:visible');
  if (card) {
    await card.click();
    await page.waitForTimeout(800);
    await page.keyboard.press('Escape');
    playing = await settleMusic(page, 2000);
    const title = await page.$eval('#rr-stage-title', (e) => e.textContent);
    A.rec('community/sample challenge uses the main theme', playing.length === 1 && playing[0] === 'main-gameplay-theme.mp3', `${title}: ${playing.join(',')}`);
    await page.click('#rr-tab-daily');
    await page.click('.rr-daily-actions button');
    await page.waitForTimeout(800);
  }

  // Placement cue.
  const t0 = (await page.evaluate(() => performance.now()));
  await placePart(page, 'ramp', 900, 120);
  await page.waitForTimeout(300);
  st = await state(page);
  A.rec('part placement plays part-placement (once)', count(st.log, 'part_place', t0) === 1, `${count(st.log, 'part_place', t0)} cue(s)`);
  await page.click('button[aria-label="Undo"]').catch(() => {});
  await page.waitForTimeout(200);

  // Empty-board run of first-relay: fan → lever → gear → stuck.
  const tRun = await page.evaluate(() => performance.now());
  await page.click('.rr-btn--run');
  let liveMax = 0;
  let rollMax = 0;
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(100);
    const s = await state(page);
    liveMax = Math.max(liveMax, s.live);
    rollMax = Math.max(rollMax, s.rolls);
  }
  await page.waitForSelector('.rr-result:not([hidden]) .rr-result-title', { timeout: 30000 });
  await page.waitForTimeout(400);
  st = await state(page);
  const runLog = st.log.filter((s) => s.t >= tRun);
  const ids = runLog.map(cueOf).filter(Boolean);
  const tally = Object.fromEntries(Object.keys(CUES).map((k) => [k, ids.filter((x) => x === k).length]));
  A.rec('run start plays chain-reaction exactly once', tally.run_start === 1, JSON.stringify(tally));
  A.rec('fan activation plays gear-fan-activation', tally.fan_activate >= 1 && tally.fan_activate <= 2, `fan ${tally.fan_activate}`);
  A.rec('gear contact plays the shorter, faster gear cue', tally.gear_activate >= 1 && runLog.some((s) => cueOf(s) === 'gear_activate' && Math.abs(s.rate - 1.2) < 0.01), `gear ${tally.gear_activate}`);
  A.rec('rolling ball plays the rolling-ball loop (single instance per roll)', tally.ball_roll_loop >= 1, `roll loop starts ${tally.ball_roll_loop}`);
  A.rec('no procedural fan/gear loop runs alongside the recorded cue', !runLog.some((s) => s.loop && cueOf(s) === null && s.dur > 1.4), 'checked looped noise buffers');
  A.rec('failed run plays fail-reset once, no victory', tally.run_fail === 1 && tally.target_success === 0, `fail ${tally.run_fail}, victory ${tally.target_success}`);
  A.rec('never more than 8 simultaneous effect voices', liveMax <= 8, `max ${liveMax}`);
  A.rec('rolling loop never stacks (at most one live at a time)', rollMax <= 1, `max concurrent roll loops ${rollMax}`);
  await shot(page, 'audio-fail-first-relay');

  // Reset: stops loops and run cues, does not replay fail.
  const tReset = await page.evaluate(() => performance.now());
  await page.click('button.rr-btn--slate:has-text("Reset")');
  await page.waitForTimeout(450);
  st = await state(page);
  A.rec('reset stops every effect voice and plays no fail cue', st.live === 0 && count(st.log, 'run_fail', tReset) === 0, `live ${st.live}`);
  A.rec('music keeps playing through runs and resets', st.playing.length === 1, st.playing.join(','));

  // Mute / unmute.
  await page.click('button[aria-label="Turn sound off"]');
  await page.waitForTimeout(300);
  st = await state(page);
  A.rec('mute pauses music', st.playing.length === 0, st.playing.join(',') || 'none');
  await page.click('button[aria-label="Turn sound on"]');
  playing = await settleMusic(page, 900);
  A.rec('unmute resumes the same soundtrack', playing.length === 1 && playing[0] === 'daily-challenge-theme.mp3', playing.join(','));

  // Page hidden → paused + context suspended; visible → resumed.
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(300);
  st = await state(page);
  A.rec('page hidden pauses the music', st.playing.length === 0, st.playing.join(',') || 'none');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  playing = await settleMusic(page, 900);
  A.rec('page visible resumes the music', playing.length === 1, playing.join(','));

  // Settings: three sliders persist.
  await page.click('button[aria-label="Settings"]');
  await page.waitForSelector('#rr-vol-music');
  await page.$eval('#rr-vol-music', (e) => {
    e.value = '20';
    e.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.$eval('#rr-vol-sfx', (e) => {
    e.value = '60';
    e.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.keyboard.press('Escape');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('rr:audio') ?? '{}'));
  A.rec('music / effects / master volumes persist', saved.music === 0.2 && saved.sfx === 0.6 && typeof saved.master === 'number', JSON.stringify(saved));
  A.rec('no console errors (session 1)', s1.errors.length === 0, s1.errors.join(' || ') || 'none');
  await s1.ctx.close();

  // ------------------------------------------------------------------ session 2: bumper + victory
  const s2 = await openSession(browser, 5192, 'audio_b');
  const p2 = s2.page;
  await p2.click('#rr-stage-title');
  await p2.waitForTimeout(400);
  await placePart(p2, 'bumper', 460, 420);
  const tB = await p2.evaluate(() => performance.now());
  await p2.click('.rr-btn--run');
  await p2.waitForSelector('.rr-result:not([hidden]) .rr-result-title', { timeout: 30000 });
  await p2.waitForTimeout(400);
  const title2 = await p2.$eval('.rr-result-title', (e) => e.textContent);
  const log2 = (await state(p2)).log.filter((s) => s.t >= tB);
  const t2 = Object.fromEntries(Object.keys(CUES).map((k) => [k, log2.filter((s) => cueOf(s) === k).length]));
  A.rec('bumper activation plays bumper-bounce (trimmed, no 1.4 s delay)', t2.bumper_boing >= 1, JSON.stringify(t2));
  A.rec('successful run plays victory-jingle once and no fail cue', /complete/i.test(title2 ?? '') && t2.target_success === 1 && t2.run_fail === 0, `${title2}`);
  const vic = log2.find((s) => cueOf(s) === 'target_success');
  const chainLive = await p2.evaluate(() => window.__rrA.live.size);
  A.rec('victory is not buried under the chain-reaction cue (run cues faded at finish)', Boolean(vic) && chainLive <= 1, `live voices after finish ${chainLive}`);
  await shot(p2, 'audio-success-bounce-house');
  A.rec('no console errors (session 2)', s2.errors.length === 0, s2.errors.join(' || ') || 'none');
  await s2.ctx.close();
} catch (err) {
  A.rec('audio suite ran', false, err instanceof Error ? err.message : String(err));
} finally {
  await browser.close();
  for (const p of previews) p.kill();
  A.save();
}
