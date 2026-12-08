/**
 * Local browser harness (dev only, never bundled or shipped).
 *
 *   npm run preview:local          # vite build, then this file
 *   node --experimental-strip-types tools/local-preview.ts
 *
 * Serves dist/client (game.html at /, splash at /splash.html) and the real
 * /api routes backed by an in-memory store and the real physics engine.
 * Identity comes from the `rr_user` cookie, set with `/?as=<name>`
 * (default local_player; `?as=anon` = logged out; `?as=mod` = moderator), so
 * two browser contexts can test two-player flows. Reddit posting is not
 * available outside a Devvit playtest and fails honestly.
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { runToCompletion } from '../src/shared/sim/engine.ts';
import { createApi } from '../src/server/app.ts';
import { RedditPortError, type RequestContext, type ServerDeps } from '../src/server/deps.ts';
import { MemoryStore } from '../src/server/memoryStore.ts';

const PORT = Number(process.env.PORT ?? 5190);
const SUBREDDIT = 'RubeRelayDev';
const DEFAULT_USER = 'local_player';
const NAME_RE = /^[A-Za-z0-9_-]{1,20}$/;
const NO_POSTS = 'Reddit posts can only be created inside a Devvit playtest.';

/**
 * Optional RR_DATE=YYYY-MM-DD pins the server's UTC day (the clock still ticks
 * within that day) so e2e scripts get a predictable daily challenge.
 */
const DAY_MS = 86_400_000;
const CLOCK_OFFSET_MS = (() => {
  const pinned = process.env.RR_DATE;
  if (!pinned) return 0;
  const target = Date.parse(`${pinned}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(pinned) || Number.isNaN(target)) throw new Error('RR_DATE must be YYYY-MM-DD');
  return Math.floor(Date.now() / DAY_MS) * DAY_MS - target;
})();

const als = new AsyncLocalStorage<RequestContext>();
const loggedOut: RequestContext = { userId: null, username: null, subredditName: SUBREDDIT, postId: null, postData: undefined };

function contextFor(name: string): RequestContext {
  if (name === 'anon') return loggedOut;
  return { userId: `t2_local_${name.toLowerCase()}`, username: name, subredditName: SUBREDDIT, postId: null, postData: undefined };
}

function cookieUser(header: string | undefined): string {
  for (const part of (header ?? '').split(';')) {
    const [k, v] = part.trim().split('=');
    if (k === 'rr_user' && v && NAME_RE.test(decodeURIComponent(v))) return decodeURIComponent(v);
  }
  return DEFAULT_USER;
}

const deps: ServerDeps = {
  store: new MemoryStore(),
  getRequestContext: () => als.getStore() ?? loggedOut,
  now: () => Date.now() - CLOCK_OFFSET_MS,
  verify: (blueprint, solution) => runToCompletion(blueprint, solution),
  reddit: {
    async submitChallengePost() {
      throw new RedditPortError(NO_POSTS);
    },
    async submitHubPost() {
      throw new RedditPortError(NO_POSTS);
    },
    async isModerator(username) {
      return username === 'mod';
    },
  },
};

const app = new Hono();

app.use('*', async (c, next) => {
  const as = c.req.query('as');
  if (as !== undefined && NAME_RE.test(as)) {
    c.header('set-cookie', `rr_user=${encodeURIComponent(as)}; Path=/; SameSite=Lax`);
    const url = new URL(c.req.url);
    url.searchParams.delete('as');
    return c.redirect(url.pathname + url.search, 302);
  }
  return als.run(contextFor(cookieUser(c.req.header('cookie'))), next);
});

app.route('/api', createApi(deps));
app.get('/', serveStatic({ root: './dist/client', path: 'game.html' }));
app.use('*', serveStatic({ root: './dist/client' }));
app.notFound((c) => c.text('Not found. Run `npm run build` first if dist/client is empty.', 404));

serve({ fetch: app.fetch, port: PORT }, (info) => {
  console.log(`Rube Relay local preview: http://localhost:${info.port}/`);
  console.log(`  identity: /?as=<name> (default ${DEFAULT_USER}), /?as=mod for moderator, /?as=anon for logged out`);
});
