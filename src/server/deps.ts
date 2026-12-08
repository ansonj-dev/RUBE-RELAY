import type { ChallengePostData } from '../shared/api.ts';
import type { MachineBlueprint, Solution } from '../shared/blueprint.ts';
import type { SimOutcome } from '../shared/sim/types.ts';
import type { KV } from './kv.ts';

/** Verified identity for the current request (from Devvit context, never the client). */
export type RequestContext = {
  userId: string | null;
  username: string | null;
  subredditName: string;
  postId: string | null;
  postData: unknown;
};

export type SubmitChallengePostInput = {
  title: string;
  postData: ChallengePostData;
  /** Plain-text / Markdown shown where the interactive post can't render. */
  textFallback: string;
};

export type SubmittedPost = { postId: string; url: string };

/** A RedditPort failure whose message is safe to show to players. */
export class RedditPortError extends Error {
  constructor(userMessage: string) {
    super(userMessage);
    this.name = 'RedditPortError';
  }
}

export interface RedditPort {
  submitChallengePost(input: SubmitChallengePostInput): Promise<SubmittedPost>;
  /** Hub post (no challenge pointer) for the menu action and app install. */
  submitHubPost(input: { title: string; textFallback: string }): Promise<SubmittedPost>;
  /** True when `username` moderates the current subreddit. */
  isModerator(username: string): Promise<boolean>;
}

export type ServerDeps = {
  store: KV;
  getRequestContext(): RequestContext;
  reddit: RedditPort;
  /** Authoritative re-simulation (production: runToCompletion from shared/sim/engine.ts). */
  verify(blueprint: MachineBlueprint, solution: Solution): SimOutcome;
  now(): number;
};
