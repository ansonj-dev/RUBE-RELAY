/** HARNESS ONLY: in-memory fake implementing the frozen Api type with fixture data. */
import type { Api } from '../../../src/client/api/client.ts';
import { ApiRequestError } from '../../../src/client/api/client.ts';
import type { ChallengeDetail, ChallengeSummary, Draft } from '../../../src/shared/api.ts';
import { DAILY, DRAFTS, FEED, leaderboard } from './fixtures.ts';

const wait = <T>(v: T, ms = 180): Promise<T> => new Promise((r) => setTimeout(() => r(v), ms));

export function createFakeApi(opts: { empty: boolean; failBoot: boolean }): Api {
  const feed: ChallengeSummary[] = opts.empty ? [] : FEED.map((f) => ({ ...f }));
  let drafts: Draft[] = DRAFTS.map((d) => ({ ...d }));
  const detail = (s: ChallengeSummary): ChallengeDetail => ({
    ...s,
    viewer: { isCreator: false, canModerate: true, personalBestMs: null, cleared: false },
  });
  const find = (id: string): ChallengeDetail | null => {
    if (id === DAILY.id) return DAILY;
    const s = feed.find((f) => f.id === id);
    return s ? detail(s) : null;
  };
  return {
    bootstrap: () =>
      opts.failBoot
        ? new Promise((_, rej) => setTimeout(() => rej(new ApiRequestError('network', 0, 'Harness: simulated offline.')), 200))
        : wait({
            username: 'fixture_viewer',
            subredditName: 'RubeRelayHarness',
            postChallengeId: null,
            daily: { dateKey: '2026-12-06', resetsAt: Date.now() + 5 * 3_600_000 + 1_234_000, challenge: DAILY },
            community: { publishedCount: opts.empty ? 0 : 128, dailyClears: 287 },
            serverTime: Date.now(),
          }),
    feed: (sort, cursor = 0) => {
      const items = [...feed];
      if (sort === 'new') items.sort((a, b) => b.createdAt - a.createdAt);
      if (sort === 'trending') items.sort((a, b) => b.stats.attempts - a.stats.attempts);
      if (sort === 'featured') items.sort((a, b) => Number(b.featured) - Number(a.featured));
      return wait({ sort, items: items.slice(cursor, cursor + 10), nextCursor: null }, 350);
    },
    challenge: (id) => {
      const c = find(id);
      return c ? wait({ challenge: c }) : Promise.reject(new ApiRequestError('not_found', 404, 'Challenge not found.'));
    },
    createChallenge: (body) =>
      wait({
        challenge: {
          ...DAILY,
          id: `c-new-${Date.now()}`,
          kind: 'community',
          title: body.title,
          description: body.description,
          difficulty: body.difficulty,
          creatorName: 'fixture_viewer',
          blueprint: body.blueprint,
          stats: { attempts: 0, clears: 0, players: 0, bestMs: null },
          viewer: { isCreator: true, canModerate: true, personalBestMs: null, cleared: true },
        },
      }),
    publishPost: () => Promise.reject(new ApiRequestError('unavailable', 503, 'Creating Reddit posts is only available inside Reddit (harness).')),
    submitAttempt: (_id, body) =>
      wait(
        {
          result: body.clientResult,
          elapsedMs: body.clientResult === 'success' ? body.clientElapsedMs : null,
          mismatch: false,
          stats: { attempts: 429, clears: body.clientResult === 'success' ? 288 : 287, players: 302, bestMs: 2410 },
          personalBestMs: body.clientResult === 'success' ? body.clientElapsedMs : null,
          newPersonalBest: body.clientResult === 'success',
          rank: body.clientResult === 'success' ? 14 : null,
        },
        600
      ),
    moderate: (id, body) => {
      const c = find(id);
      if (!c) return Promise.reject(new ApiRequestError('not_found', 404, 'Challenge not found.'));
      return wait({ challenge: { ...c, featured: body.action === 'feature' } });
    },
    leaderboard: (_scope, metric) => wait(opts.empty ? { ...leaderboard(metric), rows: [] } : leaderboard(metric), 300),
    drafts: () => wait({ drafts }),
    saveDraft: (body) => {
      const d: Draft = {
        id: body.id ?? `d-${Date.now()}`,
        title: body.title,
        description: body.description,
        difficulty: body.difficulty,
        blueprint: body.blueprint,
        remixedFrom: body.remixedFrom ?? null,
        updatedAt: Date.now(),
      };
      drafts = [d, ...drafts.filter((x) => x.id !== d.id)];
      return wait({ draft: d });
    },
    deleteDraft: (id) => {
      drafts = drafts.filter((d) => d.id !== id);
      return wait({ drafts });
    },
  };
}
