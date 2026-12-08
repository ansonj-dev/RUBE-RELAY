import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { Hono } from 'hono';
import type {
  AttemptResponse,
  BootstrapResponse,
  ChallengePostData,
  ChallengeResponse,
  DraftResponse,
  DraftsResponse,
  FeedResponse,
  LeaderboardResponse,
  PublishPostResponse,
} from '../shared/api.ts';
import { LIMITS, blankBlueprint, type BlueprintComponent, type MachineBlueprint, type Solution } from '../shared/blueprint.ts';
import { DAY_MS, dailyChallengeId, utcDateKey } from '../shared/daily.ts';
import { DAILY_POOL, SAMPLE_CHALLENGES } from '../shared/levels/index.ts';
import type { SimOutcome } from '../shared/sim/types.ts';
import { createApi } from './app.ts';
import type { RequestContext, ServerDeps, SubmitChallengePostInput } from './deps.ts';
import { createInternal } from './internal.ts';
import { K } from './keys.ts';
import { MemoryStore } from './memoryStore.ts';

// ---------------------------------------------------------------------------
// Harness

type User = { id: string; name: string } | null;
const ALICE: User = { id: 't2_alice', name: 'alice' };
const BOB: User = { id: 't2_bob', name: 'bob' };
const CAROL: User = { id: 't2_carol', name: 'carol' };
const MOD: User = { id: 't2_mod', name: 'mod' };

type Harness = {
  app: Hono;
  store: MemoryStore;
  posts: SubmitChallengePostInput[];
  setNow(ms: number): void;
  advance(ms: number): void;
  now(): number;
  as(user: User, extra?: Partial<RequestContext>): void;
  /** Force the next verify() results (FIFO) instead of the marker rule. */
  queueOutcome(o: SimOutcome): void;
  verifyCalls(): number;
  redditDown: boolean;
  engineDown: boolean;
};

const START = Date.UTC(2026, 5, 10, 12, 0, 0);

/**
 * Fake verifier: a solution containing a part whose id starts with "win"
 * succeeds; elapsedMs = 1000 + round(x * 1000) of that part. Otherwise ball_lost.
 */
function markerVerify(_bp: MachineBlueprint, solution: Solution): SimOutcome {
  const win = solution.parts.find((p) => p.id.startsWith('win'));
  if (!win) return { result: 'ball_lost', elapsedMs: 4000, steps: 480 };
  const elapsedMs = 1000 + Math.round(win.x * 1000);
  return { result: 'success', elapsedMs, steps: Math.round((elapsedMs / 1000) * 120) };
}

function makeHarness(): Harness {
  let now = START;
  const store = new MemoryStore({ now: () => now });
  const posts: SubmitChallengePostInput[] = [];
  const queued: SimOutcome[] = [];
  let calls = 0;
  let ctx: RequestContext = { userId: null, username: null, subredditName: 'RubeRelayTest', postId: null, postData: undefined };
  let postSeq = 0;
  const h: Harness = {
    app: new Hono(),
    store,
    posts,
    setNow: (ms) => (now = ms),
    advance: (ms) => (now += ms),
    now: () => now,
    as(user, extra = {}) {
      ctx = {
        userId: user ? user.id : null,
        username: user ? user.name : null,
        subredditName: 'RubeRelayTest',
        postId: null,
        postData: undefined,
        ...extra,
      };
    },
    queueOutcome: (o) => queued.push(o),
    verifyCalls: () => calls,
    redditDown: false,
    engineDown: false,
  };
  const deps: ServerDeps = {
    store,
    getRequestContext: () => ctx,
    now: () => now,
    verify: (bp, sol) => {
      calls++;
      if (h.engineDown) throw new Error('engine not implemented');
      return queued.shift() ?? markerVerify(bp, sol);
    },
    reddit: {
      async submitChallengePost(input) {
        if (h.redditDown) throw new Error('reddit api down');
        posts.push(input);
        postSeq++;
        return { postId: `t3_post${postSeq}`, url: `https://www.reddit.com/r/RubeRelayTest/comments/post${postSeq}/` };
      },
      async submitHubPost() {
        postSeq++;
        return { postId: `t3_hub${postSeq}`, url: `https://www.reddit.com/r/RubeRelayTest/comments/hub${postSeq}/` };
      },
      async isModerator(username) {
        return username === 'mod';
      },
    },
  };
  h.app.route('/api', createApi(deps));
  h.app.route('/internal', createInternal(deps));
  return h;
}

let h: Harness;
beforeEach(async () => {
  h = makeHarness();
  // First request seeds the built-in samples (at START, older than test content).
  await h.app.request('/api/bootstrap');
});

async function req(method: string, path: string, body?: unknown): Promise<Response> {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
    init.headers = { 'content-type': 'application/json' };
  }
  return h.app.request(path, init);
}

function json<T>(res: Response): Promise<T> {
  return res.json();
}

async function ok<T>(res: Response, status = 200): Promise<T> {
  if (res.status !== status) assert.fail(`expected ${status}, got ${res.status}: ${await res.text()}`);
  return json<T>(res);
}

function part(id: string, type: BlueprintComponent['type'], x: number, y: number): BlueprintComponent {
  return { id, type, x, y, rotation: 0 };
}

/** Winning solution with a given simulated time (fake verifier). */
function winSolution(x = 0.5): Solution {
  return { parts: [part('win-1', 'ramp', x, 0.5)] };
}

function loseSolution(): Solution {
  return { parts: [part('p-1', 'ramp', 0.5, 0.5)] };
}

async function createChallenge(user: User, title = 'Bounce house', extra: Record<string, unknown> = {}): Promise<string> {
  h.as(user);
  const res = await req('POST', '/api/challenges', {
    title,
    description: 'Get it in',
    difficulty: 'easy',
    blueprint: blankBlueprint(),
    verification: winSolution(),
    ...extra,
  });
  const body = await ok<ChallengeResponse>(res, 201);
  return body.challenge.id;
}

async function attempt(id: string, solution: Solution, clientResult = 'success'): Promise<Response> {
  return req('POST', `/api/challenges/${id}/attempts`, { solution, clientResult, clientElapsedMs: 1234 });
}

// ---------------------------------------------------------------------------

describe('bootstrap', () => {
  test('returns the contract shape and a stable daily', async () => {
    h.as(ALICE);
    const a = await ok<BootstrapResponse>(await req('GET', '/api/bootstrap'));
    const b = await ok<BootstrapResponse>(await req('GET', '/api/bootstrap'));
    const dateKey = utcDateKey(START);
    assert.equal(a.username, 'alice');
    assert.equal(a.subredditName, 'RubeRelayTest');
    assert.equal(a.postChallengeId, null);
    assert.equal(a.daily.dateKey, dateKey);
    assert.equal(a.daily.resetsAt, Date.UTC(2026, 5, 11));
    assert.equal(a.daily.challenge.id, dailyChallengeId(dateKey));
    assert.equal(a.daily.challenge.kind, 'daily');
    assert.equal(a.daily.challenge.creatorName, 'Rube Relay');
    assert.deepEqual(a.daily.challenge.stats, { attempts: 0, clears: 0, players: 0, bestMs: null });
    assert.deepEqual(a.daily.challenge.viewer, { isCreator: false, canModerate: false, personalBestMs: null, cleared: false });
    assert.deepEqual(a.community, { publishedCount: 0, dailyClears: 0 });
    assert.equal(a.serverTime, START);
    assert.deepEqual(a.daily.challenge, b.daily.challenge);
  });

  test('logged out viewer gets a null username', async () => {
    h.as(null);
    const a = await ok<BootstrapResponse>(await req('GET', '/api/bootstrap'));
    assert.equal(a.username, null);
  });

  test('reads postChallengeId only from valid rube-relay post data', async () => {
    const id = await createChallenge(ALICE);
    const good: ChallengePostData = { app: 'rube-relay', schemaVersion: 1, challengeId: id, title: 't', difficulty: 'easy' };
    h.as(BOB, { postData: good });
    assert.equal((await ok<BootstrapResponse>(await req('GET', '/api/bootstrap'))).postChallengeId, id);
    h.as(BOB, { postData: { app: 'other', challengeId: id } });
    assert.equal((await ok<BootstrapResponse>(await req('GET', '/api/bootstrap'))).postChallengeId, null);
    h.as(BOB, { postData: { app: 'rube-relay', challengeId: '../../etc' } });
    assert.equal((await ok<BootstrapResponse>(await req('GET', '/api/bootstrap'))).postChallengeId, null);
  });

  test('the daily rotates at 00:00 UTC and past dailies resolve, future ones do not', async () => {
    h.as(ALICE);
    const today = utcDateKey(START);
    const tomorrow = utcDateKey(START + DAY_MS);
    const yesterday = utcDateKey(START - DAY_MS);
    assert.equal((await req('GET', `/api/challenges/daily-${yesterday}`)).status, 200);
    assert.equal((await req('GET', `/api/challenges/daily-${today}`)).status, 200);
    assert.equal((await req('GET', `/api/challenges/daily-${tomorrow}`)).status, 404);
    h.setNow(Date.UTC(2026, 5, 11, 0, 0, 1));
    const b = await ok<BootstrapResponse>(await req('GET', '/api/bootstrap'));
    assert.equal(b.daily.dateKey, tomorrow);
  });

  test('storage outage returns 503 unavailable without internals', async () => {
    h.store.failing = true;
    const res = await req('GET', '/api/bootstrap');
    assert.equal(res.status, 503);
    const body = await json<{ error: { code: string; message: string } }>(res);
    assert.equal(body.error.code, 'unavailable');
    assert.doesNotMatch(body.error.message, /rr:|t2_|Error/);
  });
});

describe('sample seeding', () => {
  test('seeds once and features the samples with zero stats', async () => {
    h.as(ALICE);
    await req('GET', '/api/bootstrap');
    const flag = await h.store.get(K.seed);
    assert.ok(flag);
    const v1 = h.store.version(K.seed);
    await req('GET', '/api/bootstrap');
    await req('GET', '/api/challenges?sort=featured');
    assert.equal(h.store.version(K.seed), v1, 'seed flag written only once');
    const feed = await ok<FeedResponse>(await req('GET', '/api/challenges?sort=featured'));
    assert.equal(feed.items.length, Math.min(SAMPLE_CHALLENGES.length, 10));
    for (const item of feed.items) {
      assert.equal(item.kind, 'sample');
      assert.equal(item.creatorName, 'Rube Relay');
      assert.equal(item.featured, true);
      assert.deepEqual(item.stats, { attempts: 0, clears: 0, players: 0, bestMs: null });
    }
    assert.equal(await h.store.zCard(K.idxFeatured), SAMPLE_CHALLENGES.length);
  });
});

describe('create → feed → detail', () => {
  test('a published challenge appears in New with creator attribution', async () => {
    const id = await createChallenge(ALICE, 'Bounce house');
    h.as(BOB);
    const feed = await ok<FeedResponse>(await req('GET', '/api/challenges?sort=new'));
    assert.equal(feed.items[0]?.id, id);
    assert.equal(feed.items[0]?.creatorName, 'alice');
    assert.equal(feed.items[0]?.kind, 'community');
    const detail = await ok<ChallengeResponse>(await req('GET', `/api/challenges/${id}`));
    assert.equal(detail.challenge.title, 'Bounce house');
    assert.equal(detail.challenge.viewer.isCreator, false);
    assert.equal(JSON.stringify(detail).includes('win-1'), false, 'verification solution is never returned');
    h.as(ALICE);
    const mine = await ok<ChallengeResponse>(await req('GET', `/api/challenges/${id}`));
    assert.equal(mine.challenge.viewer.isCreator, true);
    const boot = await ok<BootstrapResponse>(await req('GET', '/api/bootstrap'));
    assert.equal(boot.community.publishedCount, 1);
  });

  test('pagination returns FEED_PAGE_SIZE items and a cursor', async () => {
    for (let i = 0; i < 12; i++) {
      h.advance(1000);
      h.as({ id: `t2_u${i}`, name: `u${i}` });
      await createChallenge({ id: `t2_u${i}`, name: `u${i}` }, `Machine ${i}`);
    }
    const p1 = await ok<FeedResponse>(await req('GET', '/api/challenges?sort=new'));
    assert.equal(p1.items.length, 10);
    assert.equal(p1.items[0]?.title, 'Machine 11');
    assert.equal(p1.nextCursor, 10);
    const p2 = await ok<FeedResponse>(await req('GET', '/api/challenges?sort=new&cursor=10'));
    assert.deepEqual(p2.items.slice(0, 2).map((i) => i.title), ['Machine 1', 'Machine 0']);
    assert.equal(p2.items.length, 2 + Math.min(SAMPLE_CHALLENGES.length, 8));
    assert.equal(p2.nextCursor, SAMPLE_CHALLENGES.length > 8 ? 20 : null);
  });

  test('trending ranks by attempts (+1) and clears (+3) over 3 UTC days, ties newer first', async () => {
    const a = await createChallenge(ALICE, 'Alpha one');
    h.advance(1000);
    const b = await createChallenge(BOB, 'Bravo two');
    h.advance(1000);
    const c = await createChallenge(CAROL, 'Charlie three');
    h.as(MOD);
    await ok<AttemptResponse>(await attempt(a, winSolution(0.4))); // a: 4
    await ok<AttemptResponse>(await attempt(b, loseSolution(), 'ball_lost')); // b: 1
    h.as(CAROL);
    await ok<AttemptResponse>(await attempt(b, loseSolution(), 'ball_lost')); // b: 2
    await ok<AttemptResponse>(await attempt(a, loseSolution(), 'ball_lost')); // a: 5
    let feed = await ok<FeedResponse>(await req('GET', '/api/challenges?sort=trending'));
    assert.deepEqual(feed.items.map((i) => i.id), [a, b]);
    // c ties b at 2 points → newer (c) first.
    h.as(BOB);
    await ok<AttemptResponse>(await attempt(c, loseSolution(), 'ball_lost'));
    h.as(ALICE);
    await ok<AttemptResponse>(await attempt(c, loseSolution(), 'ball_lost'));
    feed = await ok<FeedResponse>(await req('GET', '/api/challenges?sort=trending'));
    assert.deepEqual(feed.items.map((i) => i.id), [a, c, b]);
    // Three days later the old buckets have rolled out of the window.
    h.advance(3 * DAY_MS);
    feed = await ok<FeedResponse>(await req('GET', '/api/challenges?sort=trending'));
    assert.deepEqual(feed.items, []);
  });

  test('featuring is moderator-only and drives the featured feed', async () => {
    const id = await createChallenge(ALICE);
    h.as(ALICE);
    let res = await req('POST', `/api/challenges/${id}/moderate`, { action: 'feature' });
    assert.equal(res.status, 403);
    h.as(MOD);
    res = await req('POST', `/api/challenges/${id}/moderate`, { action: 'feature' });
    const body = await ok<ChallengeResponse>(res);
    assert.equal(body.challenge.featured, true);
    assert.equal(body.challenge.viewer.canModerate, true);
    let feed = await ok<FeedResponse>(await req('GET', '/api/challenges?sort=featured'));
    assert.equal(feed.items[0]?.id, id);
    await ok<ChallengeResponse>(await req('POST', `/api/challenges/${id}/moderate`, { action: 'unfeature' }));
    feed = await ok<FeedResponse>(await req('GET', '/api/challenges?sort=featured'));
    assert.equal(feed.items.some((i) => i.id === id), false);
  });

  test('hide: creator may hide, others get 403; hidden is gone for everyone but creator + mods', async () => {
    const id = await createChallenge(ALICE);
    h.as(BOB);
    assert.equal((await req('POST', `/api/challenges/${id}/moderate`, { action: 'hide' })).status, 403);
    h.as(ALICE);
    await ok<ChallengeResponse>(await req('POST', `/api/challenges/${id}/moderate`, { action: 'hide' }));
    assert.equal((await req('GET', `/api/challenges/${id}`)).status, 200);
    h.as(MOD);
    assert.equal((await req('GET', `/api/challenges/${id}`)).status, 200);
    h.as(BOB);
    assert.equal((await req('GET', `/api/challenges/${id}`)).status, 404);
    const feed = await ok<FeedResponse>(await req('GET', '/api/challenges?sort=new'));
    assert.equal(feed.items.some((i) => i.id === id), false);
    const boot = await ok<BootstrapResponse>(await req('GET', '/api/bootstrap'));
    assert.equal(boot.community.publishedCount, 0);
  });

  test('remix records the source attribution', async () => {
    const src = await createChallenge(ALICE, 'Original');
    const id = await createChallenge(BOB, 'Remixed', { remixedFrom: src });
    const detail = await ok<ChallengeResponse>(await req('GET', `/api/challenges/${id}`));
    assert.deepEqual(detail.challenge.remixedFrom, { id: src, title: 'Original', creatorName: 'alice' });
    h.as(BOB);
    const bad = await req('POST', '/api/challenges', {
      title: 'Nope',
      difficulty: 'easy',
      blueprint: blankBlueprint(),
      verification: winSolution(),
      remixedFrom: 'c-doesnotexist1',
    });
    assert.equal(bad.status, 400);
  });
});

describe('publishing rules', () => {
  test('requires login', async () => {
    h.as(null);
    const res = await req('POST', '/api/challenges', { title: 'x' });
    assert.equal(res.status, 401);
  });

  test('rejects an unsolved machine', async () => {
    h.as(ALICE);
    const res = await req('POST', '/api/challenges', {
      title: 'Unsolved',
      difficulty: 'easy',
      blueprint: blankBlueprint(),
      verification: loseSolution(),
    });
    assert.equal(res.status, 400);
    const body = await json<{ error: { message: string } }>(res);
    assert.match(body.error.message, /Solve your own machine/);
    const feed = await ok<FeedResponse>(await req('GET', '/api/challenges?sort=new'));
    assert.equal(feed.items.some((i) => i.kind === 'community'), false);
  });

  test('rejects empty inventory, bad titles and invalid blueprints with details', async () => {
    h.as(ALICE);
    const noInv = { ...blankBlueprint(), inventory: {} };
    let res = await req('POST', '/api/challenges', { title: 'Empty inv', difficulty: 'easy', blueprint: noInv, verification: { parts: [] } });
    assert.equal(res.status, 400);
    res = await req('POST', '/api/challenges', { title: 'x', difficulty: 'easy', blueprint: blankBlueprint(), verification: winSolution() });
    assert.equal(res.status, 400);
    res = await req('POST', '/api/challenges', { title: 'Good title', difficulty: 'insane', blueprint: { components: 5 }, verification: winSolution() });
    assert.equal(res.status, 400);
    const body = await json<{ error: { code: string; details?: string[] } }>(res);
    assert.equal(body.error.code, 'bad_request');
    assert.ok((body.error.details ?? []).length >= 2);
  });

  test('rate limits creation to 5 per hour', async () => {
    for (let i = 0; i < 5; i++) await createChallenge(ALICE, `Machine ${i}`);
    h.as(ALICE);
    const res = await req('POST', '/api/challenges', {
      title: 'Sixth',
      difficulty: 'easy',
      blueprint: blankBlueprint(),
      verification: winSolution(),
    });
    assert.equal(res.status, 429);
    h.advance(3_600_000);
    await createChallenge(ALICE, 'Next hour');
  });
});

describe('attempts', () => {
  test('stats math, players counted once, PB and rank', async () => {
    const id = await createChallenge(ALICE);
    h.as(BOB);
    let r = await ok<AttemptResponse>(await attempt(id, loseSolution(), 'ball_lost'));
    assert.equal(r.result, 'ball_lost');
    assert.equal(r.elapsedMs, null);
    assert.equal(r.mismatch, false);
    assert.deepEqual(r.stats, { attempts: 1, clears: 0, players: 1, bestMs: null });
    r = await ok<AttemptResponse>(await attempt(id, winSolution(0.6)));
    assert.equal(r.result, 'success');
    assert.equal(r.elapsedMs, 1600);
    assert.equal(r.newPersonalBest, true);
    assert.equal(r.personalBestMs, 1600);
    assert.equal(r.rank, 1);
    assert.deepEqual(r.stats, { attempts: 2, clears: 1, players: 1, bestMs: 1600 });
    // Slower clear: not a PB.
    r = await ok<AttemptResponse>(await attempt(id, winSolution(0.7)));
    assert.equal(r.newPersonalBest, false);
    assert.equal(r.personalBestMs, 1600);
    // Client claims success but the server says otherwise.
    r = await ok<AttemptResponse>(await attempt(id, { parts: [part('p-2', 'ramp', 0.45, 0.5)] }, 'success'));
    assert.equal(r.result, 'ball_lost');
    assert.equal(r.mismatch, true);
    h.as(CAROL);
    r = await ok<AttemptResponse>(await attempt(id, winSolution(0.4)));
    assert.equal(r.rank, 1);
    assert.deepEqual(r.stats, { attempts: 5, clears: 3, players: 2, bestMs: 1400 });
    const detail = await ok<ChallengeResponse>(await req('GET', `/api/challenges/${id}`));
    assert.equal(detail.challenge.viewer.cleared, true);
    assert.equal(detail.challenge.viewer.personalBestMs, 1400);
  });

  test('identical submission within 30s is returned from cache without recording', async () => {
    const id = await createChallenge(ALICE);
    h.as(BOB);
    const first = await ok<AttemptResponse>(await attempt(id, winSolution()));
    const calls = h.verifyCalls();
    h.advance(10_000);
    const dup = await ok<AttemptResponse>(await attempt(id, winSolution()));
    assert.deepEqual(dup, first);
    assert.equal(h.verifyCalls(), calls, 'cached response skips re-simulation');
    h.advance(25_000);
    const again = await ok<AttemptResponse>(await attempt(id, winSolution()));
    assert.equal(again.stats.attempts, 2);
  });

  test('logged-out attempts are verified but not recorded', async () => {
    const id = await createChallenge(ALICE);
    h.as(null);
    const r = await ok<AttemptResponse>(await attempt(id, winSolution()));
    assert.equal(r.result, 'success');
    assert.equal(r.personalBestMs, null);
    assert.equal(r.rank, null);
    assert.deepEqual(r.stats, { attempts: 0, clears: 0, players: 0, bestMs: null });
  });

  test('rate limits to 30 attempts per minute per user', async () => {
    const id = await createChallenge(ALICE);
    h.as(BOB);
    for (let i = 0; i < 30; i++) {
      const sol = { parts: [part(`p-${i}`, 'ramp', 0.3 + i * 0.01, 0.5)] };
      assert.equal((await attempt(id, sol, 'ball_lost')).status, 200);
    }
    const res = await attempt(id, loseSolution(), 'ball_lost');
    assert.equal(res.status, 429);
    h.advance(60_000);
    assert.equal((await attempt(id, loseSolution(), 'ball_lost')).status, 200);
  });

  test('invalid solutions are rejected with details', async () => {
    const id = await createChallenge(ALICE);
    h.as(BOB);
    let res = await attempt(id, { parts: [part('x', 'basket', 0.5, 0.5)] });
    assert.equal(res.status, 400);
    const body = await json<{ error: { details?: string[] } }>(res);
    assert.ok(body.error.details?.length);
    res = await attempt(id, { parts: [part('a', 'fan', 0.5, 0.5), part('b', 'fan', 0.3, 0.5)] });
    assert.equal(res.status, 400, 'inventory has only one fan');
    res = await req('POST', `/api/challenges/${id}/attempts`, { solution: winSolution(), clientResult: 'win', clientElapsedMs: 1 });
    assert.equal(res.status, 400);
  });

  test('the server result is authoritative over the client', async () => {
    const id = await createChallenge(ALICE);
    h.as(BOB);
    h.queueOutcome({ result: 'success', elapsedMs: 900, steps: 108 });
    await ok<AttemptResponse>(await attempt(id, loseSolution(), 'ball_lost'));
    const detail = await ok<ChallengeResponse>(await req('GET', `/api/challenges/${id}`));
    assert.equal(detail.challenge.stats.bestMs, 900);
  });

  test('engine failure is a 503 and records nothing', async () => {
    const id = await createChallenge(ALICE);
    h.as(BOB);
    h.engineDown = true;
    const res = await attempt(id, winSolution());
    assert.equal(res.status, 503);
    h.engineDown = false;
    const r = await ok<AttemptResponse>(await attempt(id, winSolution()));
    assert.equal(r.stats.attempts, 1, 'failed run was not recorded and is not treated as a duplicate');
    h.engineDown = true;
    h.as(CAROL);
    const create = await req('POST', '/api/challenges', { title: 'Engine off', difficulty: 'easy', blueprint: blankBlueprint(), verification: winSolution() });
    assert.equal(create.status, 503);
  });
});

describe('leaderboards', () => {
  test('daily fastest board: equal times rank the earlier submission first', async () => {
    const dateKey = utcDateKey(START);
    const id = dailyChallengeId(dateKey);
    const daily = await ok<ChallengeResponse>(await req('GET', `/api/challenges/${id}`));
    const solution = DAILY_POOL.find((l) => JSON.stringify(l.blueprint) === JSON.stringify(daily.challenge.blueprint))?.solution;
    assert.ok(solution);
    h.as(BOB);
    h.queueOutcome({ result: 'success', elapsedMs: 2000, steps: 240 });
    await ok<AttemptResponse>(await attempt(id, solution));
    h.advance(1000);
    h.as(CAROL);
    h.queueOutcome({ result: 'success', elapsedMs: 2000, steps: 240 });
    await ok<AttemptResponse>(await attempt(id, solution));
    h.advance(1000);
    h.as(ALICE);
    h.queueOutcome({ result: 'success', elapsedMs: 1500, steps: 180 });
    await ok<AttemptResponse>(await attempt(id, solution));
    const lb = await ok<LeaderboardResponse>(await req('GET', '/api/leaderboard?scope=daily&metric=fastest'));
    assert.deepEqual(
      lb.rows.map((r) => [r.rank, r.name, r.value, r.unit, r.isViewer]),
      [
        [1, 'alice', 1500, 'ms', true],
        [2, 'bob', 2000, 'ms', false],
        [3, 'carol', 2000, 'ms', false],
      ]
    );
    assert.equal(lb.dateKey, dateKey);
    assert.match(lb.description, /earlier submission first/);
    assert.equal(lb.viewerRow, null);
    const boot = await ok<BootstrapResponse>(await req('GET', '/api/bootstrap'));
    assert.equal(boot.community.dailyClears, 3);
  });

  test('challenge board requires a challengeId; invalid combos are 400', async () => {
    const id = await createChallenge(ALICE);
    h.as(BOB);
    await ok<AttemptResponse>(await attempt(id, winSolution(0.3)));
    const lb = await ok<LeaderboardResponse>(await req('GET', `/api/leaderboard?scope=challenge&metric=fastest&challengeId=${id}`));
    assert.equal(lb.rows[0]?.name, 'bob');
    assert.equal(lb.rows[0]?.value, 1300);
    assert.equal((await req('GET', '/api/leaderboard?scope=challenge&metric=fastest')).status, 400);
    assert.equal((await req('GET', '/api/leaderboard?scope=daily&metric=clears')).status, 400);
    assert.equal((await req('GET', '/api/leaderboard?scope=weekly&metric=fastest')).status, 400);
  });

  test('clears board counts distinct first clears; creators board excludes self-clears', async () => {
    const a1 = await createChallenge(ALICE, 'Alice one');
    const a2 = await createChallenge(ALICE, 'Alice two');
    h.as(ALICE);
    await ok<AttemptResponse>(await attempt(a1, winSolution())); // self-clear: no creator credit
    h.as(BOB);
    await ok<AttemptResponse>(await attempt(a1, winSolution(0.3)));
    await ok<AttemptResponse>(await attempt(a1, winSolution(0.2))); // repeat clear: no extra credit
    await ok<AttemptResponse>(await attempt(a2, winSolution()));
    const clears = await ok<LeaderboardResponse>(await req('GET', '/api/leaderboard?scope=all&metric=clears'));
    assert.deepEqual(
      clears.rows.map((r) => [r.name, r.value, r.unit]),
      [
        ['bob', 2, 'clears'],
        ['alice', 1, 'clears'],
      ]
    );
    const creators = await ok<LeaderboardResponse>(await req('GET', '/api/leaderboard?scope=all&metric=creators'));
    assert.deepEqual(creators.rows.map((r) => [r.name, r.value, r.unit]), [['alice', 2, 'plays']]);
  });

  test('viewerRow appears when the viewer is ranked outside the top 10', async () => {
    const id = await createChallenge(ALICE);
    for (let i = 0; i < 11; i++) {
      h.as({ id: `t2_p${i}`, name: `p${i}` });
      await ok<AttemptResponse>(await attempt(id, winSolution(0.1 + i * 0.01)));
    }
    const lb = await ok<LeaderboardResponse>(await req('GET', `/api/leaderboard?scope=challenge&metric=fastest&challengeId=${id}`));
    assert.equal(lb.rows.length, 10);
    assert.deepEqual(lb.viewerRow, { rank: 11, name: 'p10', value: 1200, unit: 'ms', isViewer: true });
  });
});

describe('reddit posts', () => {
  test('creator posts with compact post data; repeat returns the same post', async () => {
    const id = await createChallenge(ALICE, 'Bounce house');
    h.as(ALICE);
    const res = await ok<PublishPostResponse>(await req('POST', `/api/challenges/${id}/post`));
    assert.equal(res.postId, 't3_post1');
    assert.equal(h.posts.length, 1);
    const input = h.posts[0];
    assert.ok(input);
    assert.equal(input.title, 'Rube Relay: Bounce house');
    assert.deepEqual(input.postData, { app: 'rube-relay', schemaVersion: 1, challengeId: id, title: 'Bounce house', difficulty: 'easy' });
    assert.ok(new TextEncoder().encode(JSON.stringify(input.postData)).length < 2000);
    assert.equal(JSON.stringify(input.postData).includes('components'), false);
    assert.equal(await h.store.hGet(K.post2ch, 't3_post1'), id);
    const again = await ok<PublishPostResponse>(await req('POST', `/api/challenges/${id}/post`));
    assert.deepEqual(again, res);
    assert.equal(h.posts.length, 1);
    const detail = await ok<ChallengeResponse>(await req('GET', `/api/challenges/${id}`));
    assert.equal(detail.challenge.postId, 't3_post1');
  });

  test('only creator or moderator may post; reddit failure is an honest 503', async () => {
    const id = await createChallenge(ALICE);
    h.as(BOB);
    assert.equal((await req('POST', `/api/challenges/${id}/post`)).status, 403);
    h.as(MOD);
    h.redditDown = true;
    const res = await req('POST', `/api/challenges/${id}/post`);
    assert.equal(res.status, 503);
    const detail = await ok<ChallengeResponse>(await req('GET', `/api/challenges/${id}`));
    assert.equal(detail.challenge.postId, null);
    h.redditDown = false;
    await ok<PublishPostResponse>(await req('POST', `/api/challenges/${id}/post`));
  });

  test('post delete trigger purges the challenge and its indexes', async () => {
    const id = await createChallenge(ALICE);
    h.as(BOB);
    await ok<AttemptResponse>(await attempt(id, winSolution()));
    h.as(ALICE);
    const post = await ok<PublishPostResponse>(await req('POST', `/api/challenges/${id}/post`));
    const res = await req('POST', '/internal/triggers/on-post-delete', { type: 'PostDelete', postId: post.postId });
    assert.equal(res.status, 200);
    assert.equal(await h.store.zScore(K.idxNew, id), undefined);
    assert.equal(await h.store.zScore(K.trend(utcDateKey(START)), id), undefined);
    assert.equal(await h.store.get(K.solution(id)), undefined);
    assert.equal(await h.store.hGet(K.post2ch, post.postId), undefined);
    const raw = (await h.store.get(K.challenge(id))) ?? '';
    assert.equal(raw.includes('components'), false);
    assert.equal(raw.includes('Bounce'), false);
    assert.equal((await req('GET', `/api/challenges/${id}`)).status, 404);
    const boot = await ok<BootstrapResponse>(await req('GET', '/api/bootstrap'));
    assert.equal(boot.community.publishedCount, 0);
  });

  test('menu action creates a hub post and navigates to it', async () => {
    const res = await req('POST', '/internal/menu/post-create', {});
    const body = await ok<{ navigateTo: string }>(res);
    assert.match(body.navigateTo, /^https:\/\/reddit\.com\/r\/RubeRelayTest\/comments\/t3_hub1$/);
  });
});

describe('input hardening', () => {
  test('malformed payloads and ids are 400 ApiErrors', async () => {
    const id = await createChallenge(ALICE);
    h.as(BOB);
    let res = await req('POST', `/api/challenges/${id}/attempts`, '{not json');
    assert.equal(res.status, 400);
    const body = await json<{ error: { code: string } }>(res);
    assert.equal(body.error.code, 'bad_request');
    res = await req('POST', `/api/challenges/${id}/attempts`, 'x'.repeat(40_000));
    assert.equal(res.status, 400);
    assert.equal((await req('GET', '/api/challenges/..%2Fsecret')).status, 400);
    assert.equal((await req('GET', '/api/challenges/c-unknownunknown')).status, 404);
    assert.equal((await req('GET', '/api/challenges?sort=hot')).status, 400);
    assert.equal((await req('GET', '/api/challenges?sort=new&cursor=-1')).status, 400);
    assert.equal((await req('POST', `/api/challenges/${id}/moderate`, { action: 'delete' })).status, 400);
    assert.equal((await req('GET', '/api/nope')).status, 404);
  });
});

describe('drafts', () => {
  test('save, update, list (newest first), delete, and the cap', async () => {
    h.as(null);
    assert.equal((await req('GET', '/api/drafts')).status, 401);
    h.as(ALICE);
    const first = await ok<DraftResponse>(await req('POST', '/api/drafts', { title: '', difficulty: 'easy', blueprint: blankBlueprint() }));
    assert.equal(first.draft.title, 'Untitled machine');
    h.advance(1000);
    const updated = await ok<DraftResponse>(
      await req('POST', '/api/drafts', { id: first.draft.id, title: 'Renamed', difficulty: 'hard', blueprint: blankBlueprint() })
    );
    assert.equal(updated.draft.id, first.draft.id);
    assert.equal(updated.draft.title, 'Renamed');
    for (let i = 1; i < LIMITS.maxDrafts; i++) {
      h.advance(1000);
      await ok<DraftResponse>(await req('POST', '/api/drafts', { title: `Draft ${i}`, difficulty: 'easy', blueprint: blankBlueprint() }));
    }
    const list = await ok<DraftsResponse>(await req('GET', '/api/drafts'));
    assert.equal(list.drafts.length, LIMITS.maxDrafts);
    assert.equal(list.drafts[0]?.title, `Draft ${LIMITS.maxDrafts - 1}`);
    const over = await req('POST', '/api/drafts', { title: 'One too many', difficulty: 'easy', blueprint: blankBlueprint() });
    assert.equal(over.status, 400);
    const after = await ok<DraftsResponse>(await req('DELETE', `/api/drafts/${first.draft.id}`));
    assert.equal(after.drafts.length, LIMITS.maxDrafts - 1);
    h.as(BOB);
    assert.equal((await ok<DraftsResponse>(await req('GET', '/api/drafts'))).drafts.length, 0);
  });
});
