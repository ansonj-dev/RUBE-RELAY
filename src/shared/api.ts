/**
 * RUBE RELAY — client/server API contract (FROZEN, owned by lead).
 * All routes are under /api. Errors use HTTP status + ApiError body.
 *
 *  GET  /api/bootstrap                         -> BootstrapResponse
 *  GET  /api/challenges?sort=&cursor=          -> FeedResponse
 *  GET  /api/challenges/:id                    -> ChallengeResponse
 *  POST /api/challenges          CreateChallengeRequest -> ChallengeResponse
 *  POST /api/challenges/:id/post               -> PublishPostResponse
 *  POST /api/challenges/:id/attempts  AttemptRequest    -> AttemptResponse
 *  POST /api/challenges/:id/moderate  ModerateRequest   -> ChallengeResponse
 *  GET  /api/leaderboard?scope=&metric=&challengeId= -> LeaderboardResponse
 *  GET  /api/drafts                            -> DraftsResponse
 *  POST /api/drafts               SaveDraftRequest      -> DraftResponse
 *  DELETE /api/drafts/:id                      -> DraftsResponse
 */
import type { Difficulty, MachineBlueprint, Solution } from './blueprint.ts';
import type { SimResult } from './sim/types.ts';

export type ChallengeStats = {
  /** Verified attempt submissions (all outcomes). */
  attempts: number;
  /** Verified successful clears. */
  clears: number;
  /** Distinct players who submitted at least one attempt. */
  players: number;
  /** Fastest verified clear in ms, or null. */
  bestMs: number | null;
};

export type ChallengeKind = 'daily' | 'sample' | 'community';

export type ChallengeSummary = {
  id: string;
  kind: ChallengeKind;
  title: string;
  description: string;
  difficulty: Difficulty;
  /** Public display handle from verified Reddit context, or "Rube Relay" for built-in levels. */
  creatorName: string;
  createdAt: number;
  featured: boolean;
  postId: string | null;
  remixedFrom: { id: string; title: string; creatorName: string } | null;
  stats: ChallengeStats;
  blueprint: MachineBlueprint;
};

export type ViewerChallengeState = {
  isCreator: boolean;
  canModerate: boolean;
  personalBestMs: number | null;
  cleared: boolean;
};

export type ChallengeDetail = ChallengeSummary & { viewer: ViewerChallengeState };

export type ChallengeResponse = { challenge: ChallengeDetail };

export type DailyInfo = {
  /** UTC date key YYYY-MM-DD. */
  dateKey: string;
  /** Epoch ms of the next 00:00 UTC reset. */
  resetsAt: number;
  challenge: ChallengeDetail;
};

export type BootstrapResponse = {
  username: string | null;
  subredditName: string;
  /** Challenge referenced by the current Reddit post's postData, if any. */
  postChallengeId: string | null;
  daily: DailyInfo;
  community: {
    /** Published community challenges in this subreddit installation. */
    publishedCount: number;
    /** Verified clears of today's daily challenge. */
    dailyClears: number;
  };
  serverTime: number;
};

export type FeedSort = 'featured' | 'new' | 'trending';
export const FEED_SORTS: readonly FeedSort[] = ['featured', 'new', 'trending'];
export const FEED_PAGE_SIZE = 10;

export type FeedResponse = {
  sort: FeedSort;
  items: ChallengeSummary[];
  nextCursor: number | null;
};

export type CreateChallengeRequest = {
  title: string;
  description: string;
  difficulty: Difficulty;
  blueprint: MachineBlueprint;
  /** Creator's own solution; the server re-simulates it and rejects unsolved machines. */
  verification: Solution;
  remixedFrom?: string | null;
};

export type PublishPostResponse = { postId: string; url: string };

export type AttemptRequest = {
  solution: Solution;
  /** Client-side simulation result (informational; the server re-simulates). */
  clientResult: SimResult;
  clientElapsedMs: number;
};

export type AttemptResponse = {
  /** Server re-simulation result. This is authoritative. */
  result: SimResult;
  elapsedMs: number | null;
  /** True when server result differs from clientResult. */
  mismatch: boolean;
  stats: ChallengeStats;
  personalBestMs: number | null;
  newPersonalBest: boolean;
  /** 1-based rank on this challenge's fastest board, if cleared. */
  rank: number | null;
};

export type ModerateRequest = { action: 'hide' | 'feature' | 'unfeature' };

export type LeaderboardScope = 'daily' | 'challenge' | 'all';
export type LeaderboardMetric = 'fastest' | 'clears' | 'creators';

export type LeaderboardRow = {
  rank: number;
  name: string;
  value: number;
  unit: 'ms' | 'clears' | 'plays';
  isViewer: boolean;
};

export type LeaderboardResponse = {
  scope: LeaderboardScope;
  metric: LeaderboardMetric;
  dateKey: string | null;
  challengeId: string | null;
  /** Human-readable definition of the metric and tie-break. */
  description: string;
  rows: LeaderboardRow[];
  viewerRow: LeaderboardRow | null;
};

export type Draft = {
  id: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  blueprint: MachineBlueprint;
  remixedFrom: string | null;
  updatedAt: number;
};

export type SaveDraftRequest = {
  id?: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  blueprint: MachineBlueprint;
  remixedFrom?: string | null;
};

export type DraftResponse = { draft: Draft };
export type DraftsResponse = { drafts: Draft[] };

export type ApiErrorCode =
  | 'bad_request'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'rate_limited'
  | 'unavailable'
  | 'server_error';

export type ApiError = { error: { code: ApiErrorCode; message: string; details?: string[] } };

/** Compact pointer stored in Reddit post data (must stay well below 2 KB). */
export type ChallengePostData = {
  app: 'rube-relay';
  schemaVersion: 1;
  challengeId: string;
  title: string;
  difficulty: Difficulty;
};
