/**
 * Attempt submission: validate → rate limit → de-duplicate → re-simulate →
 * record. The server simulation result is authoritative.
 */
import type { AttemptResponse } from '../shared/api.ts';
import type { Solution } from '../shared/blueprint.ts';
import type { SimOutcome, SimResult } from '../shared/sim/types.ts';
import { validateSolution } from '../shared/validation.ts';
import { TREND_BUCKET_TTL_S, TREND_POINTS, getStats, todayKey, type Challenge, type Viewer } from './challenges.ts';
import type { ServerDeps } from './deps.ts';
import { badRequest, isRecord, rateLimited, unavailable } from './http.ts';
import { K } from './keys.ts';
import { transact, type KV } from './kv.ts';
import { bumpCountBoard, fastestScore, rankOf } from './leaderboard.ts';
import { dailyChallengeId } from '../shared/daily.ts';

export const ATTEMPT_RATE_LIMIT = 30;
export const ATTEMPT_RATE_WINDOW_MS = 60_000;
export const DEDUPE_WINDOW_MS = 30_000;
const DEDUPE_TTL_S = 120;
const DEDUPE_PRUNE_AT = 40;

const SIM_RESULTS: readonly SimResult[] = ['success', 'ball_lost', 'timeout', 'stuck'];

function isSimResult(v: unknown): v is SimResult {
  return typeof v === 'string' && (SIM_RESULTS as readonly string[]).includes(v);
}

export type ParsedAttempt = { solution: Solution; clientResult: SimResult; clientElapsedMs: number };

export function parseAttemptBody(body: unknown, ch: Challenge): ParsedAttempt {
  if (!isRecord(body)) throw badRequest('Attempt must be a JSON object.');
  const sol = validateSolution(body.solution, ch.blueprint);
  if (!sol.ok) throw badRequest('That machine is not a valid solution for this challenge.', sol.errors);
  if (!isSimResult(body.clientResult)) throw badRequest('clientResult must be a known simulation result.');
  const ms = body.clientElapsedMs;
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0 || ms > 3_600_000) {
    throw badRequest('clientElapsedMs must be a non-negative number.');
  }
  return { solution: sol.value, clientResult: body.clientResult, clientElapsedMs: ms };
}

/** Canonical JSON of a solution (parts sorted by id, fixed key order). */
export function canonicalSolution(s: Solution): string {
  const parts = [...s.parts]
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((p) => ({ id: p.id, type: p.type, x: p.x, y: p.y, rotation: p.rotation, config: p.config ?? null }));
  return JSON.stringify(parts);
}

/** cyrb53: fast 53-bit string hash; used only for duplicate detection. */
export function hashString(str: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export async function hitRateLimit(
  store: KV,
  scope: string,
  userId: string,
  now: number,
  windowMs: number,
  limit: number
): Promise<boolean> {
  const bucket = Math.floor(now / windowMs);
  const key = K.rateLimit(scope, userId, bucket);
  const count = await store.incrBy(key, 1);
  if (count === 1) await store.expire(key, Math.ceil((windowMs * 2) / 1000));
  return count > limit;
}

function runVerify(deps: ServerDeps, ch: Challenge, solution: Solution): SimOutcome {
  try {
    return deps.verify(ch.blueprint, solution);
  } catch (err) {
    console.error('[rube-relay] verification failed', err);
    throw unavailable('The physics verifier is unavailable right now, so this run was not recorded.');
  }
}

type DedupeClaim =
  | { kind: 'claimed'; field: string }
  | { kind: 'cached'; body: string }
  | { kind: 'pending' };

async function claimDedupe(store: KV, userId: string, field: string, now: number): Promise<DedupeClaim> {
  const key = K.dedupe(userId);
  const claim = `${now}|`;
  if ((await store.hSetNX(key, field, claim)) === 0) {
    const existing = (await store.hGet(key, field)) ?? '';
    const sep = existing.indexOf('|');
    const at = Number(existing.slice(0, sep));
    if (sep > 0 && Number.isFinite(at) && now - at < DEDUPE_WINDOW_MS) {
      const body = existing.slice(sep + 1);
      return body ? { kind: 'cached', body } : { kind: 'pending' };
    }
    await store.hSet(key, { [field]: claim });
  }
  await store.expire(key, DEDUPE_TTL_S);
  if ((await store.hLen(key)) > DEDUPE_PRUNE_AT) await pruneDedupe(store, key, now);
  return { kind: 'claimed', field };
}

async function pruneDedupe(store: KV, key: string, now: number): Promise<void> {
  const all = await store.hGetAll(key);
  const stale = Object.entries(all)
    .filter(([, v]) => !(now - Number(v.slice(0, v.indexOf('|'))) < DEDUPE_WINDOW_MS))
    .map(([f]) => f);
  if (stale.length) await store.hDel(key, stale);
}

export type AttemptOutcome = { response: AttemptResponse } | { cachedBody: string };

/** Updates personal best + fastest boards atomically. Returns true on a new PB. */
async function updatePersonalBest(
  store: KV,
  ch: Challenge,
  userId: string,
  elapsedMs: number,
  now: number,
  dailyBoardKey: string | null
): Promise<boolean> {
  const pbKey = K.pb(ch.id);
  return transact(store, [pbKey], async (tx) => {
    const prev = await store.hGet(pbKey, userId);
    const prevMs = prev === undefined ? Infinity : Number(prev);
    if (Number.isFinite(prevMs) && prevMs <= elapsedMs) {
      await tx.unwatch();
      return { queued: 0, value: false };
    }
    const score = fastestScore(elapsedMs, now);
    await tx.multi();
    await tx.hSet(pbKey, { [userId]: String(elapsedMs) });
    await tx.zAdd(K.lbChallenge(ch.id), { member: userId, score });
    let queued = 2;
    if (dailyBoardKey) {
      await tx.zAdd(dailyBoardKey, { member: userId, score });
      queued++;
    }
    return { queued, value: true };
  });
}

export async function submitAttempt(
  deps: ServerDeps,
  ch: Challenge,
  viewer: Viewer,
  body: unknown
): Promise<AttemptOutcome> {
  const store = deps.store;
  const attempt = parseAttemptBody(body, ch);
  const now = deps.now();

  const base = (outcome: SimOutcome) => ({
    result: outcome.result,
    elapsedMs: outcome.result === 'success' ? outcome.elapsedMs : null,
    mismatch: outcome.result !== attempt.clientResult,
  });

  // Logged out: verify, but never record.
  if (!viewer.userId || !viewer.username) {
    const outcome = runVerify(deps, ch, attempt.solution);
    return {
      response: {
        ...base(outcome),
        stats: await getStats(store, ch.id),
        personalBestMs: null,
        newPersonalBest: false,
        rank: null,
      },
    };
  }
  const userId = viewer.userId;

  if (await hitRateLimit(store, 'att', userId, now, ATTEMPT_RATE_WINDOW_MS, ATTEMPT_RATE_LIMIT)) {
    throw rateLimited('You are sending runs too quickly. Wait a minute and try again.');
  }

  const field = `${ch.id}:${hashString(canonicalSolution(attempt.solution))}`;
  const claim = await claimDedupe(store, userId, field, now);
  if (claim.kind === 'cached') return { cachedBody: claim.body };

  let outcome: SimOutcome;
  try {
    outcome = runVerify(deps, ch, attempt.solution);
  } catch (err) {
    if (claim.kind === 'claimed') await store.hDel(K.dedupe(userId), [field]);
    throw err;
  }

  if (claim.kind === 'pending') {
    // Identical submission still being recorded: answer honestly, record nothing.
    const pb = await store.hGet(K.pb(ch.id), userId);
    return {
      response: {
        ...base(outcome),
        stats: await getStats(store, ch.id),
        personalBestMs: pb === undefined ? null : Number(pb),
        newPersonalBest: false,
        rank: null,
      },
    };
  }

  // --- record ---------------------------------------------------------------
  const success = outcome.result === 'success';
  const statsKey = K.stats(ch.id);
  await store.hSet(K.names, { [userId]: viewer.username });
  await store.hIncrBy(statsKey, 'attempts', 1);
  if ((await store.hSetNX(K.players(ch.id), userId, '1')) === 1) await store.hIncrBy(statsKey, 'players', 1);

  if (ch.kind !== 'daily') {
    const trendKey = K.trend(todayKey(deps));
    await store.zIncrBy(trendKey, ch.id, TREND_POINTS.attempt + (success ? TREND_POINTS.clear : 0));
    await store.expire(trendKey, TREND_BUCKET_TTL_S);
  }

  let newPersonalBest = false;
  let rank: number | null = null;
  if (success) {
    await store.hIncrBy(statsKey, 'clears', 1);
    const firstClear = (await store.hSetNX(K.cleared(userId), ch.id, '1')) === 1;
    if (firstClear) {
      await bumpCountBoard(store, K.clearCount, K.lbClears, userId, now);
      if (ch.kind === 'community' && ch.creatorId && ch.creatorId !== userId) {
        await bumpCountBoard(store, K.creatorCount, K.lbCreators, ch.creatorId, now);
      }
    }
    const isToday = ch.kind === 'daily' && ch.id === dailyChallengeId(todayKey(deps));
    const dailyKey = isToday ? K.lbDaily(todayKey(deps)) : null;
    newPersonalBest = await updatePersonalBest(store, ch, userId, outcome.elapsedMs, now, dailyKey);
    rank = await rankOf(store, K.lbChallenge(ch.id), userId, true);
  }

  const [stats, pb] = await Promise.all([getStats(store, ch.id), store.hGet(K.pb(ch.id), userId)]);
  const response: AttemptResponse = {
    ...base(outcome),
    stats,
    personalBestMs: pb === undefined ? null : Number(pb),
    newPersonalBest,
    rank,
  };
  await store.hSet(K.dedupe(userId), { [field]: `${now}|${JSON.stringify(response)}` });
  return { response };
}
