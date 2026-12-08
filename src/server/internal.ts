/**
 * /internal routes called by Devvit (menu actions and triggers). Registered in
 * devvit.json. Framework-only so tests can exercise them.
 */
import type { TriggerResponse, UiResponse } from '@devvit/web/shared';
import { Hono, type Context } from 'hono';
import type { ServerDeps } from './deps.ts';
import { isRecord } from './http.ts';
import { guardStore } from './kv.ts';
import { handlePostDeleted } from './publish.ts';

export const HUB_POST_TITLE = 'Rube Relay — Daily machine challenge';
const HUB_FALLBACK =
  'Rube Relay: build a contraption that gets the ball into the basket, then challenge the community. Open this post on new Reddit or the Reddit app to play.';

async function safeJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return undefined;
  }
}

export function createInternal(rawDeps: ServerDeps): Hono {
  const deps: ServerDeps = { ...rawDeps, store: guardStore(rawDeps.store) };
  const internal = new Hono();

  internal.post('/menu/post-create', async (c) => {
    try {
      const post = await deps.reddit.submitHubPost({ title: HUB_POST_TITLE, textFallback: HUB_FALLBACK });
      const sub = deps.getRequestContext().subredditName;
      return c.json<UiResponse>({ navigateTo: `https://reddit.com/r/${sub}/comments/${post.postId}` }, 200);
    } catch (err) {
      console.error('[rube-relay] hub post creation failed', err);
      return c.json<UiResponse>({ showToast: 'Could not create the Rube Relay post. Please try again.' }, 400);
    }
  });

  internal.post('/triggers/on-app-install', async (c) => {
    try {
      await deps.reddit.submitHubPost({ title: HUB_POST_TITLE, textFallback: HUB_FALLBACK });
      return c.json<TriggerResponse>({}, 200);
    } catch (err) {
      console.error('[rube-relay] install hub post failed', err);
      return c.json<TriggerResponse>({}, 500);
    }
  });

  internal.post('/triggers/on-post-delete', async (c) => {
    const body = await safeJson(c);
    const postId = isRecord(body) && typeof body.postId === 'string' ? body.postId : null;
    if (!postId) return c.json<TriggerResponse>({}, 400);
    try {
      const outcome = await handlePostDeleted(deps, postId);
      console.log(`[rube-relay] post delete handled: ${outcome}`);
      return c.json<TriggerResponse>({}, 200);
    } catch (err) {
      console.error('[rube-relay] post delete cleanup failed', err);
      return c.json<TriggerResponse>({}, 500);
    }
  });

  return internal;
}
