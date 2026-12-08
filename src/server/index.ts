import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { createServer, getServerPort } from '@devvit/web/server';
import { createApi } from './app.ts';
import { devvitDeps } from './devvit.ts';
import { createInternal } from './internal.ts';

const deps = devvitDeps();
const app = new Hono();

app.route('/api', createApi(deps));
app.route('/internal', createInternal(deps));

serve({
  fetch: app.fetch,
  createServer,
  port: getServerPort(),
});
