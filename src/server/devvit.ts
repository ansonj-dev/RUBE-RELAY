/**
 * Production bindings: real Devvit redis / reddit / context → ServerDeps.
 * Only this file and index.ts import @devvit/web/server.
 */
import { context, reddit, redis } from '@devvit/web/server';
import { runToCompletion } from '../shared/sim/engine.ts';
import type { RedditPort, RequestContext, ServerDeps } from './deps.ts';

function requestContext(): RequestContext {
  return {
    userId: context.userId ?? null,
    username: context.username ?? null,
    subredditName: context.subredditName,
    postId: context.postId ?? null,
    postData: context.postData,
  };
}

const redditPort: RedditPort = {
  async submitChallengePost(input) {
    const post = await reddit.submitCustomPost({
      title: input.title,
      entry: 'default',
      postData: input.postData,
      textFallback: { text: input.textFallback },
    });
    return { postId: post.id, url: post.url };
  },
  async submitHubPost(input) {
    const post = await reddit.submitCustomPost({
      title: input.title,
      entry: 'default',
      textFallback: { text: input.textFallback },
    });
    return { postId: post.id, url: post.url };
  },
  async isModerator(username) {
    // getModerators({ username }) filters the mod list to that user (see
    // @devvit/reddit RedditClient.getModerators docs).
    const mods = await reddit.getModerators({ subredditName: context.subredditName, username }).all();
    const lower = username.toLowerCase();
    return mods.some((m) => m.username.toLowerCase() === lower);
  },
};

export function devvitDeps(): ServerDeps {
  return {
    store: redis,
    getRequestContext: requestContext,
    reddit: redditPort,
    verify: (blueprint, solution) => runToCompletion(blueprint, solution),
    now: () => Date.now(),
  };
}
