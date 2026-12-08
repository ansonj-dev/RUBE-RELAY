/** Per-user drafts: hash rr:drafts:<userId>, capped at LIMITS.maxDrafts. */
import type { Draft } from '../shared/api.ts';
import { LIMITS } from '../shared/blueprint.ts';
import { sanitizeText, validateBlueprint, validateDescription, validateDifficulty, validateTitle } from '../shared/validation.ts';
import type { ServerDeps } from './deps.ts';
import { badRequest, isRecord, notFound } from './http.ts';
import { isDraftId, newDraftId, parseChallengeId } from './ids.ts';
import { K } from './keys.ts';
import { transact } from './kv.ts';
import { parseDraft } from './records.ts';

export const UNTITLED_DRAFT = 'Untitled machine';

export async function listDrafts(deps: ServerDeps, userId: string): Promise<Draft[]> {
  const all = await deps.store.hGetAll(K.drafts(userId));
  const drafts: Draft[] = [];
  for (const raw of Object.values(all)) {
    const d = parseDraft(raw);
    if (d) drafts.push(d);
  }
  return drafts.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveDraft(deps: ServerDeps, userId: string, body: unknown): Promise<Draft> {
  if (!isRecord(body)) throw badRequest('Draft must be a JSON object.');
  const rawTitle = typeof body.title === 'string' ? sanitizeText(body.title) : body.title;
  const title = rawTitle === undefined || rawTitle === null || rawTitle === '' ? { ok: true as const, value: UNTITLED_DRAFT } : validateTitle(rawTitle);
  const description = validateDescription(body.description);
  const difficulty = validateDifficulty(body.difficulty ?? 'easy');
  const blueprint = validateBlueprint(body.blueprint);
  if (!title.ok || !description.ok || !difficulty.ok || !blueprint.ok) {
    const errors = [title, description, difficulty, blueprint].flatMap((r) => (r.ok ? [] : r.errors));
    throw badRequest('This draft could not be saved.', errors);
  }
  let remixedFrom: string | null = null;
  if (body.remixedFrom !== undefined && body.remixedFrom !== null) {
    const parsed = parseChallengeId(body.remixedFrom);
    if (!parsed) throw badRequest('remixedFrom is not a valid challenge id.');
    remixedFrom = parsed.id;
  }
  if (body.id !== undefined && !isDraftId(body.id)) throw badRequest('Invalid draft id.');
  const requestedId = body.id === undefined ? null : body.id;

  const key = K.drafts(userId);
  const store = deps.store;
  return transact(store, [key], async (tx) => {
    const existingCount = await store.hLen(key);
    if (requestedId !== null && (await store.hGet(key, requestedId)) === undefined) {
      await tx.unwatch();
      throw notFound('That draft no longer exists.');
    }
    if (requestedId === null && existingCount >= LIMITS.maxDrafts) {
      await tx.unwatch();
      throw badRequest(`You can keep up to ${LIMITS.maxDrafts} drafts. Delete one to save another.`);
    }
    const draft: Draft = {
      id: requestedId ?? newDraftId(),
      title: title.value,
      description: description.value,
      difficulty: difficulty.value,
      blueprint: blueprint.value,
      remixedFrom,
      updatedAt: deps.now(),
    };
    await tx.multi();
    await tx.hSet(key, { [draft.id]: JSON.stringify(draft) });
    return { queued: 1, value: draft };
  });
}

export async function deleteDraft(deps: ServerDeps, userId: string, id: string): Promise<Draft[]> {
  if (!isDraftId(id)) throw badRequest('Invalid draft id.');
  await deps.store.hDel(K.drafts(userId), [id]);
  return listDrafts(deps, userId);
}
