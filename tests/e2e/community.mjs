// Sections F (build flow, alice), G (second user bob), H (moderation), I (logged out).
// The build machine: blank board, start ramp deleted, basket moved to x=380, a
// decorative crate, solver inventory ramp x1. Known solution (checked with the
// engine): ramp at (150, 250) rotated 15°, default length.
import {
  bootstrap,
  clickTile,
  dismissDialogs,
  launch,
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
} from './lib.mjs';

const browser = await launch();
const F = recorder('F');
const G = recorder('G');
const H = recorder('H');
const I = recorder('I');
const TITLE = 'Alice Ramp Drop';
const DESC = 'Catch the falling ball <b>and</b> send it home.';

const editorState = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('rr:editor') ?? 'null'));
const toasts = (page) => page.$$eval('.rr-toasts .rr-toast, .rr-board-toasts .rr-toast', (els) => els.map((e) => e.textContent).join(' | '));

const alice = await openAs(browser, 'alice');
const ap = alice.page;
await dismissDialogs(ap);
let challengeId = null;
let savedComponents = null;

// ------------------------------------------------------------------ F
await tryStep(F.rec, 'build flow', async () => {
  await ap.click('#rr-tab-build');
  await ap.waitForSelector('.rr-editor:not([hidden])');
  await ap.waitForTimeout(400);
  F.rec('Build tab shows editor panel', await ap.isVisible('#rr-ed-title'));
  F.rec('Run button says Test Run in build mode', (await ap.textContent('.rr-btn--run')).includes('Test Run'));
  // Publish with empty title -> validation summary
  await ap.click('.rr-editor button:has-text("Verify & publish")');
  await ap.waitForSelector('.rr-dialog');
  const vt = await ap.textContent('.rr-dialog');
  F.rec('publish validation summary before fixing', /Fix these before publishing/.test(vt) && /Title/.test(vt), vt.slice(0, 120));
  await ap.keyboard.press('Escape');
  await ap.fill('#rr-ed-title', TITLE);
  await ap.fill('#rr-ed-desc', DESC);
  await ap.selectOption('#rr-ed-diff', 'medium');
  await ap.click('button[aria-label="More Ramp parts"]');
  F.rec('inventory stepper updates', /Ramp4/.test(await ap.textContent('.rr-inv-list')), (await ap.textContent('.rr-inv-list')).slice(0, 60));
  // Delete the start ramp
  await tapWorld(ap, 120, 108);
  F.rec('start ramp selectable in build mode', (await ap.textContent('.rr-sel-label')) === 'Ramp');
  await ap.keyboard.press('Delete');
  // Move basket 700 left with keyboard nudges
  await tapWorld(ap, 1080, 410);
  const selBasket = await ap.textContent('.rr-sel-label');
  for (let i = 0; i < 70; i++) await ap.keyboard.press('ArrowLeft');
  // Decorative crate
  await placePart(ap, 'crate', 700, 300);
  const st = await editorState(ap);
  const basket = st.blueprint.components.find((c) => c.type === 'basket');
  F.rec('basket moved by keyboard', selBasket === 'Basket' && Math.round(basket.x * 1200) === 380, `${selBasket} x=${Math.round(basket.x * 1200)}`);
  F.rec('parts placed (crate added, start ramp gone)', st.blueprint.components.some((c) => c.type === 'crate') && !st.blueprint.components.some((c) => c.id === 'start-ramp'), JSON.stringify(st.blueprint.components.map((c) => c.type)));
  F.rec('unsaved status shown', /Unsaved/.test(await ap.textContent('.rr-save-status')), await ap.textContent('.rr-save-status'));
  await shot(ap, 'F-build-edited');
  // Test run in build mode (no solver parts -> fails, toast)
  await ap.click('.rr-btn--run');
  await ap.waitForFunction(() => /Test run/.test(document.querySelector('.rr-board-toasts')?.textContent ?? ''), null, { timeout: 30000 });
  F.rec('Test Run gives feedback toast', true, await toasts(ap));
  await ap.click('button.rr-btn--slate:has-text("Reset")');
  // Save draft
  await ap.click('button[aria-label="Save draft"]');
  await ap.waitForFunction(() => /Saved to drafts/.test(document.querySelector('.rr-save-status')?.textContent ?? ''), null, { timeout: 10000 });
  const saved = await editorState(ap);
  savedComponents = JSON.stringify(saved.blueprint.components);
  F.rec('Save Draft succeeds', Boolean(saved.draftId) && !saved.dirty, `draftId=${saved.draftId}`);
  // Reload, then wipe local editor so the draft must come from the server
  await ap.evaluate(() => localStorage.removeItem('rr:editor'));
  await ap.reload();
  await waitReady(ap);
  await ap.click('#rr-tab-build');
  await ap.waitForTimeout(400);
  F.rec('after wiping local copy, editor is a fresh machine', (await ap.inputValue('#rr-ed-title')) === '');
  await ap.click('button[aria-label="My drafts"]');
  await ap.waitForSelector('.rr-draft-row');
  const rows = await ap.$$eval('.rr-draft-row strong', (e) => e.map((x) => x.textContent));
  F.rec('My Drafts lists the draft', rows.includes(TITLE), rows.join(', '));
  await shot(ap, 'F-drafts');
  await ap.click('.rr-draft-row button:has-text("Load")');
  await ap.waitForTimeout(500);
  const loaded = await editorState(ap);
  F.rec('draft loads intact (components identical)', JSON.stringify(loaded.blueprint.components) === savedComponents, `${loaded.blueprint.components.length} components`);
  F.rec('draft meta intact', (await ap.inputValue('#rr-ed-title')) === TITLE && (await ap.inputValue('#rr-ed-desc')) === DESC.replace(/[<>]/g, '') && (await ap.inputValue('#rr-ed-diff')) === 'medium' && JSON.stringify(loaded.blueprint.inventory) === JSON.stringify(saved.blueprint.inventory), `${await ap.inputValue('#rr-ed-title')} | ${await ap.inputValue('#rr-ed-desc')} | ${await ap.inputValue('#rr-ed-diff')} | ${JSON.stringify(loaded.blueprint.inventory)}`);
  // Leave-editor warning after an edit
  await ap.fill('#rr-ed-title', `${TITLE}!`);
  await ap.fill('#rr-ed-title', TITLE);
  await ap.click('#rr-tab-play');
  await ap.waitForSelector('.rr-dialog');
  F.rec('leaving editor with unsaved changes warns', /Leave the editor/.test(await ap.textContent('.rr-dialog')));
  await ap.click('.rr-dialog button:has-text("Keep editing")');
  // Verify & publish: first a failing verification run
  await ap.click('.rr-editor button:has-text("Verify & publish")');
  await ap.waitForSelector('.rr-verify-bar:not([hidden])');
  const r0 = await runAndWait(ap);
  F.rec('verification run that fails does not publish', /Not solved yet/.test(r0.title), r0.text.slice(0, 120));
  await ap.click('.rr-result-actions button:has-text("Try again")');
  await placePart(ap, 'ramp', 150, 250);
  await tapWorld(ap, 150, 250);
  await ap.keyboard.press('r');
  await ap.click('.rr-btn--run');
  await ap.waitForSelector('.rr-dialog:has-text("Machine published!")', { timeout: 30000 });
  F.rec('publish succeeds after solving', true, await ap.textContent('.rr-dialog .rr-dialog-title'));
  await shot(ap, 'F-published');
  await ap.click('.rr-dialog button:has-text("Create Reddit post")');
  await ap.waitForFunction(() => document.querySelector('.rr-post-status')?.classList.contains('is-warn'), null, { timeout: 10000 });
  const ps = await ap.textContent('.rr-post-status');
  F.rec('Create Reddit post shows honest local error', /Devvit playtest/.test(ps) && !/Post created/.test(ps), ps);
  await shot(ap, 'F-post-error');
  const feed = await ap.evaluate(() => fetch('/api/challenges?sort=new').then((r) => r.json()));
  const mine = feed.items.find((i) => i.title === TITLE);
  challengeId = mine?.id ?? null;
  F.rec('published challenge in New feed API', Boolean(mine) && mine.creatorName === 'alice', `${challengeId} by ${mine?.creatorName}`);
  await ap.click('.rr-dialog button:has-text("Play it")');
  await ap.waitForTimeout(500);
});

// ------------------------------------------------------------------ G
const bob = await openAs(browser, 'bob');
const bp = bob.page;
await dismissDialogs(bp);
await tryStep(G.rec, 'second user', async () => {
  await bp.click('.rr-seg-btn:has-text("New")');
  await bp.waitForSelector(`.rr-card[data-id="${challengeId}"]`);
  const card = await bp.textContent(`.rr-card[data-id="${challengeId}"]`);
  G.rec('New feed shows alice’s machine with real creator', card.includes(TITLE) && card.includes('By u/alice') && card.includes('0 plays'), card);
  await bp.click(`.rr-card[data-id="${challengeId}"]`);
  await bp.waitForFunction((t) => document.querySelector('#rr-stage-title')?.textContent === t, TITLE);
  await bp.waitForTimeout(400);
  const detail = await bp.evaluate((id) => fetch(`/api/challenges/${id}`).then((r) => r.json()), challengeId);
  G.rec('bob loads identical blueprint', JSON.stringify(detail.challenge.blueprint.components) === savedComponents, `${detail.challenge.blueprint.components.length} components`);
  G.rec('description rendered as text (no HTML injection)', (await bp.$$eval('#rr-app b, .rr-app b', (e) => e.length)) === 0 && (await bp.textContent('.rr-stage-title')) === TITLE);
  await shot(bp, 'G-bob-opened');
  const r1 = await runAndWait(bp);
  const l1 = await serverLine(bp);
  G.rec('bob failed attempt recorded', /So close/.test(r1.title) && /Attempt recorded/.test(l1), l1);
  await bp.click('.rr-result-actions button:has-text("Try again")');
  await placePart(bp, 'ramp', 150, 250);
  await tapWorld(bp, 150, 250);
  await bp.keyboard.press('r');
  const r2 = await runAndWait(bp);
  const l2 = await serverLine(bp);
  G.rec('bob solves alice’s machine (server verified)', r2.title === 'Machine complete!' && /Verified/.test(l2), `${r2.time} ${l2}`);
  await shot(bp, 'G-bob-solved');
  const s = await storedSolution(bp, challengeId);
  G.rec('bob solution persisted locally', s?.parts?.length === 1);
  // Alice sees updated attempts
  await ap.reload();
  await waitReady(ap);
  await ap.click('.rr-seg-btn:has-text("New")');
  await ap.waitForSelector(`.rr-card[data-id="${challengeId}"]`);
  const aCard = await ap.textContent(`.rr-card[data-id="${challengeId}"]`);
  G.rec('alice sees updated aggregate attempts', aCard.includes('2 plays') && aCard.includes('50% clear'), aCard);
  // Leaderboards (bob)
  await bp.click('#rr-tab-leaderboard');
  await bp.waitForTimeout(800);
  const lbDaily = await bp.textContent('.rr-lb-body');
  await bp.click('.rr-seg-btn:has-text("Most clears")');
  await bp.waitForTimeout(800);
  const lbClears = await bp.textContent('.rr-lb-body');
  await bp.click('.rr-seg-btn:has-text("Top creators")');
  await bp.waitForTimeout(800);
  const lbCreators = await bp.textContent('.rr-lb-body');
  await shot(bp, 'G-leaderboard-creators');
  G.rec('Today’s fastest shows real rows (alice cleared daily)', /u\/alice/.test(lbDaily), lbDaily);
  G.rec('Most clears shows real rows', /u\/(alice|bob)/.test(lbClears), lbClears);
  G.rec('Top creators credits alice after bob’s clear', /u\/alice/.test(lbCreators), lbCreators);
  // Daily countdown ticks
  await bp.click('#rr-tab-daily');
  await bp.waitForSelector('.rr-countdown');
  const c1 = await bp.textContent('.rr-countdown');
  await bp.waitForTimeout(2100);
  const c2 = await bp.textContent('.rr-countdown');
  G.rec('Daily countdown ticks', /^\d\d:\d\d:\d\d$/.test(c1) && c1 !== c2, `${c1} → ${c2}`);
  await shot(bp, 'G-daily');
  // Bob: no moderation controls
  await bp.click('#rr-tab-play');
  await bp.click('.rr-seg-btn:has-text("New")');
  await bp.waitForSelector(`.rr-card[data-id="${challengeId}"]`);
  await bp.click(`.rr-card[data-id="${challengeId}"]`);
  await bp.waitForTimeout(600);
  H.rec('bob: moderation button absent', !(await bp.isVisible('.rr-mod-btn')));
  const forb = await bp.evaluate((id) => fetch(`/api/challenges/${id}/moderate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'feature' }) }).then(async (r) => ({ s: r.status, b: await r.json() })), challengeId);
  H.rec('bob: feature API forbidden', forb.s === 403, JSON.stringify(forb));
});

// ------------------------------------------------------------------ H
const mod = await openAs(browser, 'mod');
const mp = mod.page;
await dismissDialogs(mp);
await tryStep(H.rec, 'moderation', async () => {
  await mp.click('.rr-seg-btn:has-text("New")');
  await mp.waitForSelector(`.rr-card[data-id="${challengeId}"]`);
  await mp.click(`.rr-card[data-id="${challengeId}"]`);
  await mp.waitForTimeout(600);
  H.rec('mod: moderation button visible', await mp.isVisible('.rr-mod-btn'));
  await mp.click('.rr-mod-btn');
  await mp.click('.rr-mod-menu button:has-text("Feature")');
  await mp.waitForFunction(() => /Challenge featured/.test(document.querySelector('.rr-toasts')?.textContent ?? ''), null, { timeout: 5000 });
  await mp.click('.rr-seg-btn:has-text("Featured")');
  await mp.waitForTimeout(800);
  const featured = await mp.$eval(`.rr-card[data-id="${challengeId}"]`, (e) => e.getAttribute('aria-label')).catch(() => '');
  H.rec('feature works (in Featured feed with star)', /featured/.test(featured), featured);
  await shot(mp, 'H-featured');
  await mp.click('.rr-mod-btn');
  await mp.click('.rr-mod-menu button:has-text("Hide from feeds")');
  await mp.waitForSelector('.rr-dialog');
  await mp.click('.rr-dialog button:has-text("Hide challenge")');
  await mp.waitForFunction(() => /hidden/.test(document.querySelector('.rr-toasts')?.textContent ?? ''), null, { timeout: 5000 });
  const feed = await mp.evaluate(() => Promise.all(['new', 'featured', 'trending'].map((s) => fetch(`/api/challenges?sort=${s}`).then((r) => r.json()))));
  H.rec('hide removes it from all feeds', feed.every((f) => !f.items.some((i) => i.id === challengeId)), feed.map((f) => f.items.length).join(','));
  H.rec('after hide, mod view returns to daily', (await mp.textContent('.rr-stage-kind')) === 'Today’s Challenge');
  const bobView = await bp.evaluate((id) => fetch(`/api/challenges/${id}`).then((r) => r.status), challengeId);
  H.rec('hidden challenge not viewable by other users', bobView === 404, `bob GET → ${bobView}`);
});

// ------------------------------------------------------------------ I
const anon = await openAs(browser, 'anon');
const np = anon.page;
await dismissDialogs(np);
await tryStep(I.rec, 'logged out', async () => {
  I.rec('app bar shows Logged out', /Logged out/.test(await np.textContent('.rr-user')));
  await placePart(np, 'magnet', 770, 200);
  const r = await runAndWait(np);
  const line = await np.textContent('.rr-result-server');
  I.rec('anon can play; result says not recorded', r.title === 'Machine complete!' && /logged out/i.test(line), `${r.title} — ${line}`);
  await shot(np, 'I-anon-result');
  await np.click('#rr-tab-build');
  await np.waitForTimeout(400);
  await np.click('button[aria-label="Save draft"]');
  await np.waitForTimeout(800);
  const t1 = await toasts(np);
  I.rec('save draft logged out: sensible message', /log in/i.test(t1), t1);
  await np.click('button[aria-label="My drafts"]');
  await np.waitForSelector('.rr-dialog .rr-empty, .rr-dialog .rr-draft-row');
  const d1 = await np.textContent('.rr-dialog .rr-drafts');
  I.rec('drafts logged out: sensible message', /log in/i.test(d1), d1);
  await shot(np, 'I-anon-drafts');
  await np.keyboard.press('Escape');
  // Publish attempt: needs a valid machine and title
  await np.fill('#rr-ed-title', 'Anon machine');
  await np.click('button[aria-label="More Ramp parts"]');
  await np.click('.rr-editor button:has-text("Verify & publish")');
  await np.waitForTimeout(300);
  const dlg = await np.$('.rr-dialog');
  let pubText = dlg ? await dlg.textContent() : '';
  if (!dlg) {
    // Blank machine with a flat start ramp is unsolved; run to see the verify path,
    // then call the API directly to confirm the server message.
    pubText = await np.evaluate(() => fetch('/api/challenges', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then((r) => r.json())).then((j) => j.error.message);
  }
  I.rec('publish logged out: sensible login-required message', /log in/i.test(pubText), pubText);
  I.rec('no page errors for anon', anon.errors.filter((e) => e.startsWith('pageerror')).length === 0, anon.errors.join(' || ') || 'none');
}, np);

for (const [name, s] of [['alice', alice], ['bob', bob], ['mod', mod]]) {
  const pe = s.errors.filter((e) => !/http (40[0-4]|503 POST \/api\/challenges\/[^/]+\/post)/.test(e) && !/status of (40[0-4]|503)/.test(e));
  G.rec(`no unexpected console/page errors for ${name}`, pe.length === 0, s.errors.join(' || ') || 'none');
}
await browser.close();
for (const r of [F, G, H, I]) r.save();
