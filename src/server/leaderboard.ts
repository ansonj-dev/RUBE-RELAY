/**
 * Leaderboards.
 *
 * fastest (per challenge, and per day for the daily challenge):
 *   zset member=userId, score = elapsedMs + submittedAt / 1e13. Ascending.
 *   The fractional part (≈0.18 for current epochs) never reaches 1, so
 *   floor(score) is the time and equal times rank the earlier submission first.
 *   Updated only when the player sets a new personal best.
 * clears (all time): distinct challenges a player has verified-cleared.
 * creators (all time): +1 each time a different player first-clears one of
 *   the creator's community challenges (self-clears never count).
 *   Count boards: score = count + (1 - reachedAt / 1e13), read descending, so
 *   floor(score) is the count and equal counts rank whoever reached it first.
 */
import type { LeaderboardMetric, LeaderboardResponse, LeaderboardRow, LeaderboardScope } from '../shared/api.ts';
import type { ServerDeps } from './deps.ts';
import { K } from './keys.ts';
import type { KV } from './kv.ts';

export const TOP_ROWS = 10;
const TIME_SCALE = 1e13;

export function fastestScore(elapsedMs: number, submittedAt: number): number {
  return elapsedMs + submittedAt / TIME_SCALE;
}

export function countScore(count: number, reachedAt: number): number {
  return count + (1 - reachedAt / TIME_SCALE);
}

/** Atomically bumps a backing counter and writes the derived board score. */
export async function bumpCountBoard(
  store: KV,
  counterKey: string,
  boardKey: string,
  member: string,
  now: number
): Promise<void> {
  const count = await store.hIncrBy(counterKey, member, 1);
  await store.zAdd(boardKey, { member, score: countScore(count, now) });
}

export const DESCRIPTIONS: Record<'daily' | 'challenge' | 'clears' | 'creators', string> = {
  daily:
    "Fastest verified clear of today's daily challenge (UTC day). Lower time ranks higher; equal times rank the earlier submission first.",
  challenge:
    'Fastest verified clear of this challenge. Lower time ranks higher; equal times rank the earlier submission first.',
  clears:
    'Distinct challenges cleared, verified by server re-simulation. Higher ranks higher; equal counts rank whoever reached that count first.',
  creators:
    'Plays earned as a creator: +1 each time a different player first clears one of your community challenges (self-clears never count). Higher ranks higher; equal counts rank whoever reached that count first.',
};

type BoardQuery = {
  scope: LeaderboardScope;
  metric: LeaderboardMetric;
  key: string;
  ascending: boolean;
  unit: LeaderboardRow['unit'];
  description: string;
  dateKey: string | null;
  challengeId: string | null;
};

export function boardFor(
  scope: LeaderboardScope,
  metric: LeaderboardMetric,
  opts: { dateKey: string; challengeId: string | null }
): BoardQuery | null {
  if (scope === 'daily' && metric === 'fastest') {
    return {
      scope,
      metric,
      key: K.lbDaily(opts.dateKey),
      ascending: true,
      unit: 'ms',
      description: DESCRIPTIONS.daily,
      dateKey: opts.dateKey,
      challengeId: null,
    };
  }
  if (scope === 'challenge' && metric === 'fastest' && opts.challengeId) {
    return {
      scope,
      metric,
      key: K.lbChallenge(opts.challengeId),
      ascending: true,
      unit: 'ms',
      description: DESCRIPTIONS.challenge,
      dateKey: null,
      challengeId: opts.challengeId,
    };
  }
  if (scope === 'all' && metric === 'clears') {
    return { scope, metric, key: K.lbClears, ascending: false, unit: 'clears', description: DESCRIPTIONS.clears, dateKey: null, challengeId: null };
  }
  if (scope === 'all' && metric === 'creators') {
    return { scope, metric, key: K.lbCreators, ascending: false, unit: 'plays', description: DESCRIPTIONS.creators, dateKey: null, challengeId: null };
  }
  return null;
}

/** 1-based rank of `member` in a board, or null if absent. */
export async function rankOf(store: KV, key: string, member: string, ascending: boolean): Promise<number | null> {
  const r = await store.zRank(key, member);
  if (r === undefined) return null;
  if (ascending) return r + 1;
  const total = await store.zCard(key);
  return total - r;
}

export async function readBoard(deps: ServerDeps, q: BoardQuery, viewerId: string | null): Promise<LeaderboardResponse> {
  const store = deps.store;
  const top = await store.zRange(q.key, 0, TOP_ROWS - 1, { by: 'rank', reverse: !q.ascending });
  const names = top.length ? await store.hMGet(K.names, top.map((m) => m.member)) : [];
  const rows: LeaderboardRow[] = top.map((m, i) => ({
    rank: i + 1,
    name: names[i] ?? 'unknown player',
    value: Math.floor(m.score),
    unit: q.unit,
    isViewer: viewerId !== null && m.member === viewerId,
  }));
  let viewerRow: LeaderboardRow | null = null;
  if (viewerId && !rows.some((r) => r.isViewer)) {
    const [rank, score, name] = await Promise.all([
      rankOf(store, q.key, viewerId, q.ascending),
      store.zScore(q.key, viewerId),
      store.hGet(K.names, viewerId),
    ]);
    if (rank !== null && score !== undefined) {
      viewerRow = { rank, name: name ?? 'you', value: Math.floor(score), unit: q.unit, isViewer: true };
    }
  }
  return {
    scope: q.scope,
    metric: q.metric,
    dateKey: q.dateKey,
    challengeId: q.challengeId,
    description: q.description,
    rows,
    viewerRow,
  };
}
