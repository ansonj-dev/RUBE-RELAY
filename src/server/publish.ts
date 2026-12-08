/**
 * Challenge lifecycle: create (verified), publish to a Reddit post, moderate,
 * and purge on post deletion.
 */
import type { ChallengePostData, ModerateRequest, PublishPostResponse } from '../shared/api.ts';
import { inventoryTotal } from '../shared/blueprint.ts';
import type { SimOutcome } from '../shared/sim/types.ts';
import {
  validateBlueprint,
  validateDescription,
  validateDifficulty,
  validateSolution,
  validateTitle,
} from '../shared/validation.ts';
import { resolveChallenge, trendKeys, type Challenge, type Viewer } from './challenges.ts';
import { RedditPortError, type ServerDeps, type SubmittedPost } from './deps.ts';
import { HttpError, badRequest, forbidden, isRecord, notFound, rateLimited, unauthorized, unavailable } from './http.ts';
import { newChallengeId } from './ids.ts';
import { K } from './keys.ts';
import { transact, type KV } from './kv.ts';
import { hitRateLimit } from './attempts.ts';
import { parseChallengeRecord, serializeSolution, type ChallengeRecord } from './records.ts';

export const CREATE_RATE_LIMIT = 5;
export const CREATE_RATE_WINDOW_MS = 3_600_000;
export const POST_DATA_MAX_BYTES = 2000;
const POST_LOCK_MS = 60_000;

function collectErrors(...results: ({ ok: true } | { ok: false; errors: string[] })[]): string[] {
  const out: string[] = [];
  for (const r of results) if (!r.ok) out.push(...r.errors);
  return out;
}

export async function createChallenge(deps: ServerDeps, viewer: Viewer, body: unknown): Promise<Challenge> {
  if (!viewer.userId || !viewer.username) throw unauthorized();
  if (!isRecord(body)) throw badRequest('Challenge must be a JSON object.');
  const title = validateTitle(body.title);
  const description = validateDescription(body.description);
  const difficulty = validateDifficulty(body.difficulty);
  const blueprint = validateBlueprint(body.blueprint);
  const errors = collectErrors(title, description, difficulty, blueprint);
  if (!title.ok || !description.ok || !difficulty.ok || !blueprint.ok) {
    throw badRequest('Please fix the highlighted problems before publishing.', errors);
  }
  if (inventoryTotal(blueprint.value.inventory) === 0) {
    throw badRequest('Give solvers at least one part to place.', ['inventory must not be empty']);
  }
  const solution = validateSolution(body.verification, blueprint.value);
  if (!solution.ok) throw badRequest('Your verification solution is not valid for this machine.', solution.errors);

  let remixedFrom: ChallengeRecord['remixedFrom'] = null;
  if (body.remixedFrom !== undefined && body.remixedFrom !== null) {
    const source = typeof body.remixedFrom === 'string' ? await resolveChallenge(deps, body.remixedFrom) : null;
    if (!source || source.status !== 'published') throw badRequest('The remix source challenge is not available.');
    remixedFrom = { id: source.id, title: source.title, creatorName: source.creatorName };
  }

  const store = deps.store;
  const now = deps.now();
  if (await hitRateLimit(store, 'create', viewer.userId, now, CREATE_RATE_WINDOW_MS, CREATE_RATE_LIMIT)) {
    throw rateLimited(`You can publish up to ${CREATE_RATE_LIMIT} challenges per hour. Try again later.`);
  }

  let outcome: SimOutcome;
  try {
    outcome = deps.verify(blueprint.value, solution.value);
  } catch (err) {
    console.error('[rube-relay] verification failed', err);
    throw unavailable('The physics verifier is unavailable right now. Your machine was not published.');
  }
  if (outcome.result !== 'success') {
    throw badRequest('Solve your own machine before publishing.', [`verification run ended with "${outcome.result}"`]);
  }

  const id = newChallengeId();
  const record: ChallengeRecord = {
    id,
    kind: 'community',
    slug: null,
    title: title.value,
    description: description.value,
    difficulty: difficulty.value,
    creatorId: viewer.userId,
    creatorName: viewer.username,
    createdAt: now,
    updatedAt: now,
    featured: false,
    featuredAt: null,
    status: 'published',
    postId: null,
    postUrl: null,
    remixedFrom,
    blueprint: blueprint.value,
  };
  await store.hSet(K.names, { [viewer.userId]: viewer.username });
  await store.set(K.solution(id), serializeSolution(solution.value));
  await store.set(K.challenge(id), JSON.stringify(record));
  await store.zAdd(K.idxNew, { member: id, score: now });
  await store.incrBy(K.communityCount, 1);
  return {
    id,
    kind: 'community',
    title: record.title,
    description: record.description,
    difficulty: record.difficulty,
    creatorId: record.creatorId,
    creatorName: record.creatorName,
    createdAt: now,
    featured: false,
    status: 'published',
    postId: null,
    postUrl: null,
    remixedFrom,
    blueprint: blueprint.value,
    record,
  };
}

/** Read-check-write on one challenge record. `mutate` returns null to skip writing. */
async function updateRecord(
  store: KV,
  id: string,
  mutate: (rec: ChallengeRecord) => ChallengeRecord | null
): Promise<{ before: ChallengeRecord; after: ChallengeRecord } | null> {
  const key = K.challenge(id);
  return transact(store, [key], async (tx) => {
    const before = parseChallengeRecord(await store.get(key));
    const after = before ? mutate(before) : null;
    if (!before || !after) {
      await tx.unwatch();
      return { queued: 0, value: before ? { before, after: before } : null };
    }
    await tx.multi();
    await tx.set(key, JSON.stringify(after));
    return { queued: 1, value: { before, after } };
  });
}

async function acquireLock(store: KV, name: string, now: number, ttlMs: number): Promise<boolean> {
  if ((await store.hSetNX(K.locks, name, String(now))) === 1) return true;
  const held = Number((await store.hGet(K.locks, name)) ?? '0');
  if (Number.isFinite(held) && now - held < ttlMs) return false;
  await store.hSet(K.locks, { [name]: String(now) });
  return true;
}

export function buildPostData(ch: Challenge): ChallengePostData {
  return { app: 'rube-relay', schemaVersion: 1, challengeId: ch.id, title: ch.title, difficulty: ch.difficulty };
}

export function postDataBytes(data: ChallengePostData): number {
  return new TextEncoder().encode(JSON.stringify(data)).length;
}

export async function publishPost(deps: ServerDeps, ch: Challenge, viewer: Viewer): Promise<PublishPostResponse> {
  if (!viewer.userId) throw unauthorized();
  const isCreator = ch.creatorId !== null && ch.creatorId === viewer.userId;
  if (!isCreator && !(await viewer.isModerator())) {
    throw forbidden('Only the creator or a moderator can post this challenge.');
  }
  if (ch.kind === 'daily' || !ch.record) throw badRequest('The daily challenge is played from the community hub post.');
  if (ch.status !== 'published') throw badRequest('Hidden challenges cannot be posted.');
  if (ch.postId && ch.postUrl) return { postId: ch.postId, url: ch.postUrl };

  const store = deps.store;
  const lockName = `post:${ch.id}`;
  if (!(await acquireLock(store, lockName, deps.now(), POST_LOCK_MS))) {
    throw new HttpError(409, 'bad_request', 'This challenge is already being posted. Try again in a moment.');
  }
  try {
    // Re-read under the lock: another request may have finished posting.
    const fresh = parseChallengeRecord(await store.get(K.challenge(ch.id)));
    if (!fresh || fresh.status !== 'published') throw notFound();
    if (fresh.postId && fresh.postUrl) return { postId: fresh.postId, url: fresh.postUrl };

    const postData = buildPostData(ch);
    if (postDataBytes(postData) >= POST_DATA_MAX_BYTES) throw badRequest('Challenge title is too long for a Reddit post.');
    let post: SubmittedPost;
    try {
      post = await deps.reddit.submitChallengePost({
        title: `Rube Relay: ${ch.title}`,
        postData,
        textFallback: `Rube Relay challenge "${ch.title}" (${ch.difficulty}) by ${ch.creatorName}. Open this post on new Reddit or the Reddit app to play.`,
      });
    } catch (err) {
      console.error('[rube-relay] submitChallengePost failed', err);
      const reason = err instanceof RedditPortError ? ` ${err.message}` : '';
      throw unavailable(`Reddit did not create the post, so nothing was published to the subreddit.${reason}`);
    }
    await store.hSet(K.post2ch, { [post.postId]: ch.id });
    await updateRecord(store, ch.id, (rec) => ({ ...rec, postId: post.postId, postUrl: post.url, updatedAt: deps.now() }));
    return { postId: post.postId, url: post.url };
  } finally {
    await store.hDel(K.locks, [lockName]);
  }
}

async function removeFromIndexes(deps: ServerDeps, id: string): Promise<void> {
  const store = deps.store;
  await store.zRem(K.idxNew, [id]);
  await store.zRem(K.idxFeatured, [id]);
  for (const key of trendKeys(deps.now())) await store.zRem(key, [id]);
}

export function parseModerateAction(body: unknown): ModerateRequest['action'] {
  if (isRecord(body) && (body.action === 'hide' || body.action === 'feature' || body.action === 'unfeature')) {
    return body.action;
  }
  throw badRequest('action must be hide, feature or unfeature.');
}

export async function moderate(
  deps: ServerDeps,
  ch: Challenge,
  viewer: Viewer,
  action: ModerateRequest['action']
): Promise<void> {
  if (!viewer.userId) throw unauthorized();
  if (ch.kind === 'daily' || !ch.record) throw badRequest('The daily challenge cannot be moderated here.');
  const isMod = await viewer.isModerator();
  const isCreator = ch.creatorId !== null && ch.creatorId === viewer.userId;
  if (!isMod && !(action === 'hide' && isCreator)) {
    throw forbidden(action === 'hide' ? 'Only the creator or a moderator can hide this challenge.' : 'Only moderators can feature challenges.');
  }
  const store = deps.store;
  const now = deps.now();
  if (action === 'hide') {
    const res = await updateRecord(store, ch.id, (rec) =>
      rec.status === 'published' ? { ...rec, status: 'hidden', featured: false, featuredAt: null, updatedAt: now } : null
    );
    if (!res) throw notFound();
    await removeFromIndexes(deps, ch.id);
    if (res.before.status === 'published' && res.after.status === 'hidden' && res.before.kind === 'community') {
      await store.incrBy(K.communityCount, -1);
    }
    return;
  }
  if (ch.status !== 'published') throw badRequest('Hidden challenges cannot be featured.');
  const featured = action === 'feature';
  const res = await updateRecord(store, ch.id, (rec) =>
    rec.status === 'published' ? { ...rec, featured, featuredAt: featured ? now : null, updatedAt: now } : null
  );
  if (!res || res.after.status !== 'published') throw notFound();
  if (featured) await store.zAdd(K.idxFeatured, { member: ch.id, score: now });
  else await store.zRem(K.idxFeatured, [ch.id]);
}

/** Post-delete trigger: purge everything user-authored for the linked challenge. */
export async function handlePostDeleted(deps: ServerDeps, postId: string): Promise<'purged' | 'unlinked' | 'unknown'> {
  const store = deps.store;
  const id = await store.hGet(K.post2ch, postId);
  if (!id) return 'unknown';
  await store.hDel(K.post2ch, [postId]);
  const now = deps.now();
  const rec = parseChallengeRecord(await store.get(K.challenge(id)));
  if (!rec) return 'unknown';
  if (rec.kind === 'sample') {
    // Built-in content stays; only the post link is dropped.
    await updateRecord(store, id, (r) => (r.postId === postId ? { ...r, postId: null, postUrl: null, updatedAt: now } : null));
    return 'unlinked';
  }
  const res = await updateRecord(store, id, (r) =>
    r.status === 'deleted'
      ? null
      : {
          ...r,
          status: 'deleted',
          title: '',
          description: '',
          blueprint: null,
          featured: false,
          featuredAt: null,
          postId: null,
          postUrl: null,
          remixedFrom: null,
          updatedAt: now,
        }
  );
  await removeFromIndexes(deps, id);
  await store.del(K.solution(id), K.lbChallenge(id), K.pb(id), K.players(id), K.stats(id));
  if (res && res.before.status === 'published' && res.after.status === 'deleted') {
    await store.incrBy(K.communityCount, -1);
  }
  return 'purged';
}

