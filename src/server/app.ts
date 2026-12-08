/**
 * Rube Relay /api routes (contract: src/shared/api.ts). Framework-only: no
 * @devvit imports, so the same app runs under node tests and local preview.
 * Mount with `app.route('/api', createApi(deps))`.
 */
import { Hono, type Context } from 'hono';
import type {
  BootstrapResponse,
  ChallengeResponse,
  DraftResponse,
  DraftsResponse,
  FeedResponse,
  FeedSort,
  LeaderboardMetric,
  LeaderboardScope,
} from '../shared/api.ts';
import { FEED_SORTS } from '../shared/api.ts';
import { nextResetMs } from '../shared/daily.ts';
import { submitAttempt } from './attempts.ts';
import {
  MAX_FEED_CURSOR,
  canView,
  dailyChallenge,
  ensureSeeded,
  feedPage,
  makeViewer,
  publishedCommunityCount,
  resolveChallenge,
  toDetail,
  todayKey,
  type Challenge,
  type Viewer,
} from './challenges.ts';
import type { ServerDeps } from './deps.ts';
import { deleteDraft, listDrafts, saveDraft } from './drafts.ts';
import { badRequest, errorBody, errorResponse, isRecord, notFound, readJson, unauthorized } from './http.ts';
import { parseChallengeId } from './ids.ts';
import { K } from './keys.ts';
import { guardStore } from './kv.ts';
import { boardFor, readBoard } from './leaderboard.ts';
import { createChallenge, moderate, parseModerateAction, publishPost } from './publish.ts';

type Handler = (c: Context, deps: ServerDeps) => Promise<Response>;

const LB_SCOPES: readonly LeaderboardScope[] = ['daily', 'challenge', 'all'];
const LB_METRICS: readonly LeaderboardMetric[] = ['fastest', 'clears', 'creators'];

function pick<T extends string>(list: readonly T[], raw: string | undefined): T | undefined {
  return list.find((v) => v === raw);
}

/** Reads a validated ChallengePostData pointer from Reddit post data. */
export function postChallengePointer(postData: unknown): string | null {
  if (!isRecord(postData) || postData.app !== 'rube-relay') return null;
  const parsed = parseChallengeId(postData.challengeId);
  return parsed ? parsed.id : null;
}

async function visibleChallenge(deps: ServerDeps, c: Context, viewer: Viewer): Promise<Challenge> {
  const id = c.req.param('id');
  if (!parseChallengeId(id)) throw badRequest('Invalid challenge id.');
  const ch = await resolveChallenge(deps, id ?? '');
  if (!ch || !(await canView(ch, viewer))) throw notFound();
  return ch;
}

export function createApi(rawDeps: ServerDeps): Hono {
  const deps: ServerDeps = { ...rawDeps, store: guardStore(rawDeps.store) };
  const api = new Hono();
  const wrap =
    (fn: Handler) =>
    async (c: Context): Promise<Response> => {
      try {
        return await fn(c, deps);
      } catch (err) {
        return errorResponse(c, err);
      }
    };

  api.get(
    '/bootstrap',
    wrap(async (c, d) => {
      await ensureSeeded(d);
      const viewer = makeViewer(d);
      const now = d.now();
      const dateKey = todayKey(d);
      const daily = dailyChallenge(dateKey);
      let postChallengeId = postChallengePointer(viewer.ctx.postData);
      if (!postChallengeId && viewer.ctx.postId) {
        postChallengeId = (await d.store.hGet(K.post2ch, viewer.ctx.postId)) ?? null;
      }
      const [detail, publishedCount] = await Promise.all([
        toDetail(d, daily, viewer),
        publishedCommunityCount(d.store),
      ]);
      const body: BootstrapResponse = {
        username: viewer.username,
        subredditName: viewer.ctx.subredditName,
        postChallengeId,
        daily: { dateKey, resetsAt: nextResetMs(now), challenge: detail },
        community: { publishedCount, dailyClears: detail.stats.clears },
        serverTime: now,
      };
      return c.json(body);
    })
  );

  api.get(
    '/challenges',
    wrap(async (c, d) => {
      const rawSort = c.req.query('sort');
      const sort: FeedSort | undefined = rawSort === undefined || rawSort === '' ? 'featured' : pick(FEED_SORTS, rawSort);
      if (!sort) throw badRequest('sort must be featured, new or trending.');
      const rawCursor = c.req.query('cursor');
      const cursor = rawCursor === undefined || rawCursor === '' ? 0 : Number(rawCursor);
      if (!Number.isInteger(cursor) || cursor < 0 || cursor > MAX_FEED_CURSOR) throw badRequest('Invalid cursor.');
      const page = await feedPage(d, sort, cursor);
      const body: FeedResponse = { sort, items: page.items, nextCursor: page.nextCursor };
      return c.json(body);
    })
  );

  api.get(
    '/challenges/:id',
    wrap(async (c, d) => {
      const viewer = makeViewer(d);
      const ch = await visibleChallenge(d, c, viewer);
      const body: ChallengeResponse = { challenge: await toDetail(d, ch, viewer) };
      return c.json(body);
    })
  );

  api.post(
    '/challenges',
    wrap(async (c, d) => {
      const viewer = makeViewer(d);
      if (!viewer.userId) throw unauthorized();
      const ch = await createChallenge(d, viewer, await readJson(c));
      const body: ChallengeResponse = { challenge: await toDetail(d, ch, viewer) };
      return c.json(body, 201);
    })
  );

  api.post(
    '/challenges/:id/post',
    wrap(async (c, d) => {
      const viewer = makeViewer(d);
      if (!viewer.userId) throw unauthorized();
      const ch = await visibleChallenge(d, c, viewer);
      return c.json(await publishPost(d, ch, viewer));
    })
  );

  api.post(
    '/challenges/:id/attempts',
    wrap(async (c, d) => {
      const viewer = makeViewer(d);
      const ch = await visibleChallenge(d, c, viewer);
      const outcome = await submitAttempt(d, ch, viewer, await readJson(c));
      if ('cachedBody' in outcome) {
        return c.body(outcome.cachedBody, 200, { 'content-type': 'application/json; charset=UTF-8' });
      }
      return c.json(outcome.response);
    })
  );

  api.post(
    '/challenges/:id/moderate',
    wrap(async (c, d) => {
      const viewer = makeViewer(d);
      if (!viewer.userId) throw unauthorized();
      const action = parseModerateAction(await readJson(c));
      const ch = await visibleChallenge(d, c, viewer);
      await moderate(d, ch, viewer, action);
      const updated = await resolveChallenge(d, ch.id);
      if (!updated) throw notFound();
      const body: ChallengeResponse = { challenge: await toDetail(d, updated, viewer) };
      return c.json(body);
    })
  );

  api.get(
    '/leaderboard',
    wrap(async (c, d) => {
      const viewer = makeViewer(d);
      const scope = pick(LB_SCOPES, c.req.query('scope') ?? 'daily');
      const metric = pick(LB_METRICS, c.req.query('metric') ?? 'fastest');
      if (!scope || !metric) throw badRequest('Unknown leaderboard scope or metric.');
      let challengeId: string | null = null;
      if (scope === 'challenge') {
        const raw = c.req.query('challengeId');
        if (!parseChallengeId(raw)) throw badRequest('challengeId is required for a challenge leaderboard.');
        const ch = await resolveChallenge(d, raw ?? '');
        if (!ch || !(await canView(ch, viewer))) throw notFound();
        challengeId = ch.id;
      }
      const q = boardFor(scope, metric, { dateKey: todayKey(d), challengeId });
      if (!q) throw badRequest('That leaderboard does not exist. Use daily+fastest, challenge+fastest, all+clears or all+creators.');
      return c.json(await readBoard(d, q, viewer.userId));
    })
  );

  api.get(
    '/drafts',
    wrap(async (c, d) => {
      const viewer = makeViewer(d);
      if (!viewer.userId) throw unauthorized();
      const body: DraftsResponse = { drafts: await listDrafts(d, viewer.userId) };
      return c.json(body);
    })
  );

  api.post(
    '/drafts',
    wrap(async (c, d) => {
      const viewer = makeViewer(d);
      if (!viewer.userId) throw unauthorized();
      const body: DraftResponse = { draft: await saveDraft(d, viewer.userId, await readJson(c)) };
      return c.json(body);
    })
  );

  api.delete(
    '/drafts/:id',
    wrap(async (c, d) => {
      const viewer = makeViewer(d);
      if (!viewer.userId) throw unauthorized();
      const body: DraftsResponse = { drafts: await deleteDraft(d, viewer.userId, c.req.param('id') ?? '') };
      return c.json(body);
    })
  );

  api.all('*', (c) => c.json(errorBody('not_found', 'Unknown API route.'), 404));
  return api;
}
