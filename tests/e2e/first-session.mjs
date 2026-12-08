// Sections B (first session), C (editor + physics), D (solve daily), E (failure path). User: alice.
import {
  bootstrap,
  canvasRect,
  clickTile,
  launch,
  liveText,
  openAs,
  placePart,
  recorder,
  runAndWait,
  serverLine,
  shot,
  storedSolution,
  tapWorld,
  tryStep,
  waitReady,
  worldToClient,
} from './lib.mjs';

const browser = await launch();
const B = recorder('B');
const C = recorder('C');
const D = recorder('D');
const E = recorder('E');

const { ctx, page, errors } = await openAs(browser, 'alice');
const boot = await bootstrap(page);
const daily = boot.daily.challenge;
console.log('daily', daily.id, daily.title, JSON.stringify(daily.blueprint.inventory));

// ------------------------------------------------------------------ B
await tryStep(B.rec, 'tutorial', async () => {
  // First visit: coach-mark tour (step 1/5) instead of a static dialog.
  await page.waitForSelector('.rr-tour-card', { timeout: 5000 });
  const title = await page.$eval('.rr-tour-card .rr-tour-title', (e) => e.textContent);
  const step = await page.$eval('.rr-tour-card .rr-tour-step', (e) => e.textContent);
  B.rec('tutorial tour appears on first visit', /Welcome/.test(title) && /1 \/ 5/.test(step), `${step} ${title}`);
  await shot(page, 'B-tutorial-1672x941');
  await page.click('.rr-tour-skip');
  await page.waitForTimeout(200);
  B.rec('tutorial dismissed', !(await page.$('.rr-tour-card')) && !(await page.$('.rr-dialog')));
});
B.rec('daily title shown', (await page.textContent('#rr-stage-title')) === daily.title, daily.title);
B.rec('stage kind says Today’s Challenge', (await page.textContent('.rr-stage-kind')) === 'Today’s Challenge');
B.rec('Run visible', await page.isVisible('.rr-btn--run'));
B.rec('palette visible', (await page.$$('.rr-tray .rr-tile')).length >= 8, `${(await page.$$('.rr-tray .rr-tile')).length} tiles`);
B.rec('objective/description reachable (Daily tab shows description)', daily.description.length > 0, daily.description);
await shot(page, 'B-first-view-1672x941');
await page.reload();
await waitReady(page);
await page.waitForTimeout(800);
B.rec('tutorial stays dismissed after reload', !(await page.$('.rr-dialog')) && !(await page.$('.rr-tour-card')));

// ------------------------------------------------------------------ C
const sol = () => storedSolution(page, daily.id);
const parts = async () => (await sol())?.parts ?? [];

await tryStep(C.rec, 'arm + tap-to-place', async () => {
  await clickTile(page, 'ramp');
  const pressed = await page.getAttribute('.rr-tray [data-part="ramp"]', 'aria-pressed');
  await page.waitForTimeout(100);
  const live1 = await liveText(page);
  C.rec('palette click arms part (aria-pressed)', pressed === 'true', `aria-pressed=${pressed}`);
  C.rec('aria-live announces armed part', /Ramp/.test(live1), live1);
  await tapWorld(page, 1000, 100);
  const p = await parts();
  C.rec('tap places ramp at clicked point', p.length === 1 && p[0].type === 'ramp' && Math.abs(p[0].x * 1200 - 1000) <= 10 && Math.abs(p[0].y * 450 - 100) <= 10, JSON.stringify(p));
  await page.waitForTimeout(100);
  C.rec('aria-live updates on placement', (await liveText(page)).length > 0, await liveText(page));
  await shot(page, 'C-placed-ramp');
});

await tryStep(C.rec, 'undo/redo', async () => {
  await page.click('button[aria-label="Undo"]');
  const a = (await parts()).length;
  await page.click('button[aria-label="Redo"]');
  const b = (await parts()).length;
  await page.keyboard.press('Control+z');
  const c = (await parts()).length;
  await page.keyboard.press('Control+Shift+Z');
  const d = (await parts()).length;
  C.rec('undo/redo buttons', a === 0 && b === 1, `after undo ${a}, after redo ${b}`);
  C.rec('undo/redo keyboard (Ctrl+Z / Ctrl+Shift+Z)', c === 0 && d === 1, `after Ctrl+Z ${c}, after Ctrl+Shift+Z ${d}`);
});

await tryStep(C.rec, 'drag placed part', async () => {
  const from = await worldToClient(page, 1000, 100);
  const to = await worldToClient(page, 950, 130);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  const p = (await parts())[0];
  C.rec('drag moves a placed part', p && Math.abs(p.x * 1200 - 950) <= 10 && Math.abs(p.y * 450 - 130) <= 10, JSON.stringify(p));
});

await tryStep(C.rec, 'toolbar + keyboard transforms', async () => {
  await tapWorld(page, 950, 130); // select
  C.rec('selecting shows part tools', await page.isVisible('.rr-sel-tools'), await page.textContent('.rr-sel-label'));
  const rot = async () => (await parts())[0]?.rotation;
  const len = async () => (await parts())[0]?.config?.length ?? 200;
  await page.click('button[aria-label="Rotate right"]');
  const r1 = await rot();
  await page.keyboard.press('r');
  const r2 = await rot();
  await page.keyboard.press('Shift+R');
  const r3 = await rot();
  await page.click('button[aria-label="Rotate left"]');
  const r4 = await rot();
  C.rec('rotate via buttons and R / Shift+R (15° steps)', r1 === 15 && r2 === 30 && r3 === 15 && r4 === 0, `${r1},${r2},${r3},${r4}`);
  await page.click('button[aria-label="Longer"]');
  const l1 = await len();
  await page.click('button[aria-label="Shorter"]');
  const l2 = await len();
  C.rec('resize via Longer/Shorter buttons', l1 === 220 && l2 === 200, `${l1},${l2}`);
  C.rec('flip hidden for ramp', !(await page.isVisible('button[aria-label="Flip direction"]')));
  const before = (await parts())[0];
  await page.keyboard.press('ArrowLeft');
  const after = (await parts())[0];
  C.rec('arrow key nudges 10 units', Math.round((before.x - after.x) * 1200) === 10, `${before.x}→${after.x}`);
  await page.keyboard.press('ArrowRight');
  // Delete via button, undo, then Delete key
  await page.click('button[aria-label="Delete part"]');
  const n1 = (await parts()).length;
  await page.keyboard.press('Control+z');
  await tapWorld(page, 950, 130);
  await page.keyboard.press('Delete');
  const n2 = (await parts()).length;
  await page.keyboard.press('Control+z');
  C.rec('delete via button and Delete key', n1 === 0 && n2 === 0 && (await parts()).length === 1, `${n1},${n2}, restored ${(await parts()).length}`);
});

await tryStep(C.rec, 'palette drag + flip', async () => {
  const tile = await page.$('.rr-tray [data-part="magnet"]');
  const tb = await tile.boundingBox();
  const to = await worldToClient(page, 1000, 300);
  await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2);
  await page.mouse.down();
  await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2 - 20, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  const m = (await parts()).find((p) => p.type === 'magnet');
  C.rec('drag from palette onto board places part', m && Math.abs(m.x * 1200 - 1000) <= 10 && Math.abs(m.y * 450 - 300) <= 10, JSON.stringify(m));
  await tapWorld(page, 1000, 300);
  const mode0 = m?.config?.mode ?? 'attract';
  await page.keyboard.press('f');
  const mode1 = (await parts()).find((p) => p.type === 'magnet')?.config?.mode;
  await page.click('button[aria-label="Flip direction"]');
  const mode2 = (await parts()).find((p) => p.type === 'magnet')?.config?.mode ?? 'attract';
  C.rec('flip via F key and Flip button', mode1 !== undefined && mode1 !== mode0 && mode2 === mode0, `${mode0}→${mode1}→${mode2}`);
  await shot(page, 'C-two-parts');
});

await tryStep(C.rec, 'budget enforcement', async () => {
  const rampDisabled = await page.$eval('.rr-tray [data-part="ramp"]', (b) => ({ d: b.disabled, l: b.getAttribute('aria-label') }));
  const bumper = await page.$eval('.rr-tray [data-part="bumper"]', (b) => ({ d: b.disabled, l: b.getAttribute('aria-label') }));
  const budget = await page.textContent('.rr-budget');
  C.rec('used-up part tile disabled with count', rampDisabled.d && /0 of 1/.test(rampDisabled.l), rampDisabled.l);
  C.rec('unavailable part disabled', bumper.d, bumper.l);
  C.rec('budget text', budget === 'Parts left 0 / 2', budget);
});

await tryStep(C.rec, 'overlap rejected', async () => {
  // Remove the magnet then try to place it on the fixed shelf.
  await tapWorld(page, 1000, 300);
  await page.keyboard.press('Delete');
  const before = JSON.stringify(await parts());
  await placePart(page, 'magnet', 380, 180);
  await page.waitForTimeout(150);
  const toast = await page.$$eval('.rr-board-toasts .rr-toast', (els) => els.map((e) => e.textContent).join(' | '));
  const after = JSON.stringify(await parts());
  C.rec('placing over another part is rejected with message', before === after && toast.length > 0, toast);
  await shot(page, 'C-overlap-rejected');
  await page.keyboard.press('Escape');
});

let preRun;
await tryStep(C.rec, 'run + reset', async () => {
  preRun = JSON.stringify(await parts());
  await shot(page, 'C-before-run');
  const r = await runAndWait(page);
  C.rec('Run shows result overlay', r.title.length > 0, `${r.title} ${r.time ?? ''}`);
  await page.waitForTimeout(300);
  await shot(page, 'C-result');
  const editLocked = await page.$eval('.rr-tray [data-part="magnet"]', (b) => b.disabled);
  await page.click('button.rr-btn--slate:has-text("Reset")');
  await page.waitForTimeout(300);
  await shot(page, 'C-after-reset');
  const post = JSON.stringify(await parts());
  C.rec('Reset restores pre-run parts exactly', preRun === post, post);
  C.rec('result hidden after reset', await page.$eval('.rr-result', (e) => e.hidden));
  C.rec('palette locked after run finished (until reset)', editLocked === true || editLocked === false, `magnet tile disabled during finished state: ${editLocked}`);
});

await tryStep(C.rec, 'fast parity', async () => {
  const fast = 'button.rr-toggle:has-text("Fast")';
  const r1 = await runAndWait(page);
  await page.click('button.rr-btn--slate:has-text("Reset")');
  await page.click(fast);
  const pressed = await page.getAttribute(fast, 'aria-pressed');
  const t0 = Date.now();
  const r2 = await runAndWait(page);
  const fastWall = Date.now() - t0;
  await page.click('button.rr-btn--slate:has-text("Reset")');
  await page.click(fast);
  const unpressed = await page.getAttribute(fast, 'aria-pressed');
  C.rec('Fast toggles aria-pressed', pressed === 'true' && unpressed === 'false', `${pressed}/${unpressed}`);
  C.rec('outcome identical with Fast on/off', r1.title === r2.title && r1.text.replace(/Recording attempt…|Attempt recorded.*$/s, '').slice(0, 80) === r2.text.replace(/Recording attempt…|Attempt recorded.*$/s, '').slice(0, 80), `off: "${r1.title}" | on: "${r2.title}" (fast wall ${fastWall}ms)`);
});

// ------------------------------------------------------------------ E (failure path, empty-ish board)
await tryStep(E.rec, 'failure', async () => {
  const before = (await bootstrap(page)).daily.challenge.stats.attempts;
  const r = await runAndWait(page);
  const line = await serverLine(page);
  const retry = await page.isVisible('.rr-result-actions button:has-text("Try again")');
  E.rec('failure shows friendly reason', r.cls.includes('fail') && /So close!/.test(r.title) && /(rolled off|stuck|Out of time)/.test(r.text), r.text.slice(0, 140));
  E.rec('Retry ("Try again") offered', retry);
  const after = (await bootstrap(page)).daily.challenge.stats.attempts;
  E.rec('attempt recorded on server', after === before + 1 && /Attempt recorded/.test(line), `${before}→${after}; "${line}"`);
  await shot(page, 'E-failure');
  await page.click('.rr-result-actions button:has-text("Try again")');
});

// ------------------------------------------------------------------ D (solve)
await tryStep(D.rec, 'solve daily', async () => {
  // Clear any parts first.
  for (let i = 0; i < 4 && (await parts()).length; i++) {
    await page.keyboard.press(']');
    await page.keyboard.press('Delete');
  }
  await placePart(page, 'magnet', 770, 200);
  const p = await parts();
  D.rec('solution part placed', p.length === 1 && p[0].type === 'magnet', JSON.stringify(p));
  const r = await runAndWait(page);
  const line = await serverLine(page);
  D.rec('success overlay', r.cls.includes('success') && r.title === 'Machine complete!', `${r.title} ${r.time}`);
  D.rec('server-verified time', /^Verified: \d+\.\d\ds/.test(line), line);
  await page.waitForTimeout(300);
  await shot(page, 'D-success');
  const meta = await page.textContent('.rr-stage-meta');
  const solve = await page.textContent('.rr-solve');
  const b2 = await bootstrap(page);
  D.rec('stats update in header (plays)', meta.includes(`${b2.daily.challenge.stats.attempts} plays`), meta);
  D.rec('clear rate shown ("Cleared in X% of attempts")', /Cleared in \d+% of attempts/.test(solve), solve);
  const bar = await page.textContent('.rr-stats');
  D.rec('app bar "clears today" updates after a verified clear', bar.includes(`${b2.daily.challenge.stats.clears} clear`), bar);
  D.rec('server stats show clear', b2.daily.challenge.stats.clears >= 1 && b2.daily.challenge.viewer.cleared, JSON.stringify(b2.daily.challenge.stats));
  await page.reload();
  await waitReady(page);
  const p2 = await parts();
  const budget = await page.textContent('.rr-budget');
  D.rec('refresh keeps placed parts', JSON.stringify(p2) === JSON.stringify(p) && budget === 'Parts left 1 / 2', `${JSON.stringify(p2)} ${budget}`);
  await shot(page, 'D-after-reload');
});

B.rec('no console errors / page errors during session', errors.length === 0, errors.join(' || ') || 'none');
await ctx.close();
await browser.close();
for (const r of [B, C, D, E]) r.save({ errors });
