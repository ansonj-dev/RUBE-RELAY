/**
 * Redis key layout. Every key is known up front (no SCAN). See README.md.
 * Keys are internal and never returned to clients.
 */
export const K = {
  /** string: ChallengeRecord JSON (community + sample challenges). */
  challenge: (id: string) => `rr:ch:${id}`,
  /** string: creator's verification Solution JSON. Never sent to clients. */
  solution: (id: string) => `rr:sol:${id}`,
  /** zset member=challengeId score=createdAt. */
  idxNew: 'rr:idx:new',
  /** zset member=challengeId score=featuredAt. */
  idxFeatured: 'rr:idx:featured',
  /** zset member=challengeId score=activity points earned on that UTC day. */
  trend: (dateKey: string) => `rr:trend:${dateKey}`,
  /** hash attempts / clears / players. */
  stats: (id: string) => `rr:stats:${id}`,
  /** hash userId -> '1' (first attempt marker). */
  players: (id: string) => `rr:players:${id}`,
  /** hash userId -> username (latest verified handle). */
  names: 'rr:names',
  /** hash userId -> personal best ms. */
  pb: (id: string) => `rr:pb:${id}`,
  /** hash challengeId -> '1'. */
  cleared: (userId: string) => `rr:cleared:${userId}`,
  /** zset fastest clears for a challenge, member=userId. */
  lbChallenge: (id: string) => `rr:lb:ch:${id}:fastest`,
  /** zset fastest clears of a day's daily challenge, member=userId. */
  lbDaily: (dateKey: string) => `rr:lb:daily:${dateKey}:fastest`,
  /** zset distinct challenges cleared, member=userId. */
  lbClears: 'rr:lb:clears',
  /** zset distinct first clears by other players of a creator's challenges, member=creatorId. */
  lbCreators: 'rr:lb:creators',
  /** hash userId -> integer count backing lbClears. */
  clearCount: 'rr:count:clears',
  /** hash creatorId -> integer count backing lbCreators. */
  creatorCount: 'rr:count:creators',
  /** string integer: visible published community challenges. */
  communityCount: 'rr:count:community',
  /** hash draftId -> Draft JSON. */
  drafts: (userId: string) => `rr:drafts:${userId}`,
  /** hash postId -> challengeId. */
  post2ch: 'rr:post2ch',
  /** string: seed signature of SAMPLE_CHALLENGES. */
  seed: 'rr:seed:v1',
  /** string counter with expiry. */
  rateLimit: (scope: string, userId: string, bucket: number) => `rr:rl:${scope}:${userId}:${bucket}`,
  /** hash `<challengeId>:<solutionHash>` -> `<at>|<cached response JSON>`. */
  dedupe: (userId: string) => `rr:dup:${userId}`,
  /** hash lockName -> acquiredAt. */
  locks: 'rr:locks',
} as const;
