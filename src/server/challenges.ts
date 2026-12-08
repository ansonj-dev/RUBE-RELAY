/**
 * Challenge resolution (daily / sample / community), DTO building, viewer
 * state, sample seeding and feed queries.
 */
import type {
  ChallengeDetail,
  ChallengeKind,
  ChallengeStats,
  ChallengeSummary,
  FeedSort,
  ViewerChallengeState,
} from '../shared/api.ts';
import { FEED_PAGE_SIZE } from '../shared/api.ts';
import type { Difficulty, MachineBlueprint } from '../shared/blueprint.ts';
import { DAY_MS, dailyChallengeId, dailyPoolIndex, utcDateKey } from '../shared/daily.ts';
import { DAILY_POOL, SAMPLE_CHALLENGES, type BuiltInLevel } from '../shared/levels/index.ts';
import type { RequestContext, ServerDeps } from './deps.ts';
import { unavailable } from './http.ts';
import { isSlug, parseChallengeId, sampleId } from './ids.ts';
import { K } from './keys.ts';
import type { KV } from './kv.ts';
import { parseChallengeRecord, type ChallengeRecord, type ChallengeStatus } from './records.ts';

export const BUILT_IN_CREATOR = 'Rube Relay';

/** Unified view of any challenge, before it is turned into a DTO. */
export type Challenge = {
  id: string;
  kind: ChallengeKind;
  title: string;
  description: string;
  difficulty: Difficulty;
  creatorId: string | null;
  creatorName: string;
  createdAt: number;
  featured: boolean;
  status: ChallengeStatus;
  postId: string | null;
  postUrl: string | null;
  remixedFrom: ChallengeSummary['remixedFrom'];
  blueprint: MachineBlueprint;
  /** Stored record (community / sample); null for the computed daily. */
  record: ChallengeRecord | null;
};

// ---------------------------------------------------------------------------
// Viewer (verified identity + lazily cached moderator check, per request)

export type Viewer = {
  ctx: RequestContext;
  userId: string | null;
  username: string | null;
  isModerator(): Promise<boolean>;
};

export function makeViewer(deps: ServerDeps): Viewer {
  const ctx = deps.getRequestContext();
  const userId = ctx.userId && ctx.username ? ctx.userId : null;
  const username = userId ? ctx.username : null;
  let mod: Promise<boolean> | null = null;
  return {
    ctx,
    userId,
    username,
    isModerator() {
      if (!username) return Promise.resolve(false);
      mod ??= deps.reddit.isModerator(username).catch((err: unknown) => {
        console.error('[rube-relay] moderator check failed', err);
        return false;
      });
      return mod;
    },
  };
}

export async function canView(ch: Challenge, viewer: Viewer): Promise<boolean> {
  if (ch.status === 'published') return true;
  if (ch.status === 'deleted') return false;
  if (viewer.userId && ch.creatorId === viewer.userId) return true;
  return viewer.isModerator();
}

// ---------------------------------------------------------------------------
// Resolution

export function todayKey(deps: ServerDeps): string {
  return utcDateKey(deps.now());
}

function levelFor(dateKey: string): BuiltInLevel {
  const level = DAILY_POOL[dailyPoolIndex(dateKey, DAILY_POOL.length)];
  if (!level) throw unavailable('No daily challenge is configured yet.');
  return level;
}

export function dailyChallenge(dateKey: string): Challenge {
  const level = levelFor(dateKey);
  return {
    id: dailyChallengeId(dateKey),
    kind: 'daily',
    title: level.title,
    description: level.description,
    difficulty: level.difficulty,
    creatorId: null,
    creatorName: BUILT_IN_CREATOR,
    createdAt: Date.parse(`${dateKey}T00:00:00Z`),
    featured: false,
    status: 'published',
    postId: null,
    postUrl: null,
    remixedFrom: null,
    blueprint: level.blueprint,
    record: null,
  };
}

export function fromRecord(record: ChallengeRecord): Challenge | null {
  if (record.status === 'deleted') return null;
  let blueprint = record.blueprint;
  let title = record.title;
  let description = record.description;
  let difficulty = record.difficulty;
  if (record.kind === 'sample') {
    // Built-in content: the levels module is the source of truth.
    const level = SAMPLE_CHALLENGES.find((l) => l.slug === record.slug);
    if (!level) return null;
    blueprint = level.blueprint;
    title = level.title;
    description = level.description;
    difficulty = level.difficulty;
  }
  if (!blueprint) return null;
  return {
    id: record.id,
    kind: record.kind,
    title,
    description,
    difficulty,
    creatorId: record.creatorId,
    creatorName: record.creatorName,
    createdAt: record.createdAt,
    featured: record.featured,
    status: record.status,
    postId: record.postId,
    postUrl: record.postUrl,
    remixedFrom: record.remixedFrom,
    blueprint,
    record,
  };
}

export async function loadRecord(store: KV, id: string): Promise<ChallengeRecord | null> {
  return parseChallengeRecord(await store.get(K.challenge(id)));
}

/** Resolves any challenge id, or null if unknown / deleted / a future daily. */
export async function resolveChallenge(deps: ServerDeps, rawId: string): Promise<Challenge | null> {
  const parsed = parseChallengeId(rawId);
  if (!parsed) return null;
  if (parsed.kind === 'daily') {
    if (parsed.dateKey > todayKey(deps)) return null;
    return dailyChallenge(parsed.dateKey);
  }
  if (parsed.kind === 'sample') await ensureSeeded(deps);
  const record = await loadRecord(deps.store, parsed.id);
  return record ? fromRecord(record) : null;
}

export async function loadMany(store: KV, ids: string[]): Promise<Challenge[]> {
  if (!ids.length) return [];
  const raws = await store.mGet(ids.map((id) => K.challenge(id)));
  const out: Challenge[] = [];
  for (const raw of raws) {
    const rec = parseChallengeRecord(raw);
    const ch = rec ? fromRecord(rec) : null;
    if (ch) out.push(ch);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Stats + DTOs

function intField(h: Record<string, string>, f: string): number {
  const n = Number(h[f] ?? '0');
  return Number.isInteger(n) && n >= 0 ? n : 0;
}

export async function getStats(store: KV, id: string): Promise<ChallengeStats> {
  const [h, best] = await Promise.all([store.hGetAll(K.stats(id)), store.zRange(K.lbChallenge(id), 0, 0, { by: 'rank' })]);
  const top = best[0];
  return {
    attempts: intField(h, 'attempts'),
    clears: intField(h, 'clears'),
    players: intField(h, 'players'),
    bestMs: top ? Math.floor(top.score) : null,
  };
}

export function toSummary(ch: Challenge, stats: ChallengeStats): ChallengeSummary {
  return {
    id: ch.id,
    kind: ch.kind,
    title: ch.title,
    description: ch.description,
    difficulty: ch.difficulty,
    creatorName: ch.creatorName,
    createdAt: ch.createdAt,
    featured: ch.featured,
    postId: ch.postId,
    remixedFrom: ch.remixedFrom,
    stats,
    blueprint: ch.blueprint,
  };
}

export async function viewerState(deps: ServerDeps, ch: Challenge, viewer: Viewer): Promise<ViewerChallengeState> {
  const canModerate = await viewer.isModerator();
  if (!viewer.userId) return { isCreator: false, canModerate, personalBestMs: null, cleared: false };
  const [pb, cleared] = await Promise.all([
    deps.store.hGet(K.pb(ch.id), viewer.userId),
    deps.store.hGet(K.cleared(viewer.userId), ch.id),
  ]);
  const pbNum = pb === undefined ? NaN : Number(pb);
  return {
    isCreator: ch.creatorId !== null && ch.creatorId === viewer.userId,
    canModerate,
    personalBestMs: Number.isFinite(pbNum) ? pbNum : null,
    cleared: cleared !== undefined,
  };
}

export async function toDetail(deps: ServerDeps, ch: Challenge, viewer: Viewer): Promise<ChallengeDetail> {
  const [stats, viewerInfo] = await Promise.all([getStats(deps.store, ch.id), viewerState(deps, ch, viewer)]);
  return { ...toSummary(ch, stats), viewer: viewerInfo };
}

// ---------------------------------------------------------------------------
// Sample seeding (idempotent; guarded by rr:seed:v1 signature)

function seedSignature(): string {
  return SAMPLE_CHALLENGES.map((l) => l.slug).join(',') || '(none)';
}

export async function ensureSeeded(deps: ServerDeps): Promise<void> {
  const signature = seedSignature();
  if ((await deps.store.get(K.seed)) === signature) return;
  const now = deps.now();
  for (let i = 0; i < SAMPLE_CHALLENGES.length; i++) {
    const level = SAMPLE_CHALLENGES[i];
    if (!level || !isSlug(level.slug)) continue;
    const id = sampleId(level.slug);
    // Earlier entries in SAMPLE_CHALLENGES sort first (newest) in New / Featured.
    const at = now - i;
    const record: ChallengeRecord = {
      id,
      kind: 'sample',
      slug: level.slug,
      title: level.title,
      description: level.description,
      difficulty: level.difficulty,
      creatorId: null,
      creatorName: BUILT_IN_CREATOR,
      createdAt: at,
      updatedAt: at,
      featured: true,
      // Tiny featured score: any moderator pick (scored by wall-clock time)
      // always ranks above built-in samples.
      featuredAt: SAMPLE_CHALLENGES.length - i,
      status: 'published',
      postId: null,
      postUrl: null,
      remixedFrom: null,
      // Blueprint is resolved from the levels module at read time.
      blueprint: null,
    };
    // nx: never overwrite moderator decisions (hide / unfeature) on re-seed.
    await deps.store.set(K.challenge(id), JSON.stringify(record), { nx: true });
    const stored = await loadRecord(deps.store, id);
    if (!stored || stored.status !== 'published') continue;
    if ((await deps.store.zScore(K.idxNew, id)) === undefined) {
      // Index score (not createdAt) keeps samples below every community machine in New.
      await deps.store.zAdd(K.idxNew, { member: id, score: SAMPLE_CHALLENGES.length - i });
    }
    if (stored.featured && (await deps.store.zScore(K.idxFeatured, id)) === undefined) {
      await deps.store.zAdd(K.idxFeatured, { member: id, score: stored.featuredAt ?? stored.createdAt });
    }
  }
  await deps.store.set(K.seed, signature);
}

// ---------------------------------------------------------------------------
// Feeds

/**
 * Trending score = Σ over the last TREND_DAYS UTC day buckets (today included)
 * of (verified attempts × 1 + verified clears × 3). Each bucket is read top-N
 * (bounded), merged, then sorted by score desc with ties going to the newer
 * challenge. Daily challenges are not part of the feed and never scored.
 */
export const TREND_DAYS = 3;
export const TREND_POINTS = { attempt: 1, clear: 3 } as const;
export const TREND_BUCKET_TOP_N = 200;
export const TREND_BUCKET_TTL_S = (TREND_DAYS + 1) * 86_400;

export function trendKeys(now: number): string[] {
  const keys: string[] = [];
  for (let i = 0; i < TREND_DAYS; i++) keys.push(K.trend(utcDateKey(now - i * DAY_MS)));
  return keys;
}

export const MAX_FEED_CURSOR = 1000;

export async function feedPage(
  deps: ServerDeps,
  sort: FeedSort,
  offset: number
): Promise<{ items: ChallengeSummary[]; nextCursor: number | null }> {
  await ensureSeeded(deps);
  const store = deps.store;
  if (sort === 'trending') {
    const buckets = await Promise.all(
      trendKeys(deps.now()).map((key) => store.zRange(key, 0, TREND_BUCKET_TOP_N - 1, { by: 'rank', reverse: true }))
    );
    const scores = new Map<string, number>();
    for (const bucket of buckets) for (const m of bucket) scores.set(m.member, (scores.get(m.member) ?? 0) + m.score);
    const candidates = (await loadMany(store, [...scores.keys()])).filter((c) => c.status === 'published');
    candidates.sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0) || b.createdAt - a.createdAt);
    const page = candidates.slice(offset, offset + FEED_PAGE_SIZE);
    const hasMore = candidates.length > offset + FEED_PAGE_SIZE;
    const items = await Promise.all(page.map(async (c) => toSummary(c, await getStats(store, c.id))));
    return { items, nextCursor: hasMore ? offset + FEED_PAGE_SIZE : null };
  }
  const key = sort === 'featured' ? K.idxFeatured : K.idxNew;
  const [members, total] = await Promise.all([
    store.zRange(key, offset, offset + FEED_PAGE_SIZE - 1, { by: 'rank', reverse: true }),
    store.zCard(key),
  ]);
  const hasMore = total > offset + FEED_PAGE_SIZE;
  const loaded = await loadMany(store, members.map((m) => m.member));
  const visible = loaded.filter((c) => c.status === 'published' && (sort !== 'featured' || c.featured));
  const items = await Promise.all(visible.map(async (c) => toSummary(c, await getStats(store, c.id))));
  return { items, nextCursor: hasMore ? offset + FEED_PAGE_SIZE : null };
}

export async function publishedCommunityCount(store: KV): Promise<number> {
  const n = Number((await store.get(K.communityCount)) ?? '0');
  return Number.isInteger(n) && n > 0 ? n : 0;
}
