/**
 * HARNESS FIXTURES — fake data for visual testing of the UI only.
 * Never imported from src/. Names / numbers here are invented test data.
 */
import type {
  ChallengeDetail,
  ChallengeSummary,
  Draft,
  LeaderboardResponse,
} from '../../../src/shared/api.ts';
import type { BlueprintComponent, MachineBlueprint } from '../../../src/shared/blueprint.ts';

const c = (id: string, type: BlueprintComponent['type'], x: number, y: number, rotation = 0, length?: number): BlueprintComponent =>
  length ? { id, type, x, y, rotation, config: { length } } : { id, type, x, y, rotation };

export function referenceMachine(): MachineBlueprint {
  return {
    schemaVersion: 1,
    world: { width: 1200, height: 450 },
    components: [
      c('ball', 'ball', 0.11, 0.2),
      c('shelf', 'ramp', 0.12, 0.29, 0, 200),
      c('crate1', 'crate', 0.06, 0.88),
      c('crate2', 'crate', 0.24, 0.88),
      c('seesaw', 'lever', 0.36, 0.4, -14, 240),
      c('gear1', 'gear', 0.43, 0.68),
      c('shelf2', 'ramp', 0.55, 0.3, 0, 200),
      c('fan1', 'fan', 0.62, 0.78),
      c('belt', 'conveyor', 0.75, 0.88, 0, 260),
      c('magnet1', 'magnet', 0.71, 0.4),
      c('crate3', 'crate', 0.83, 0.88),
      c('basket', 'basket', 0.93, 0.8),
    ],
    inventory: { ramp: 2, bumper: 1, fan: 1, crate: 1 },
    startComponentId: 'ball',
    targetComponentId: 'basket',
  };
}

function simpleMachine(seed: number): MachineBlueprint {
  const comps: BlueprintComponent[] = [c('ball', 'ball', 0.08 + seed * 0.02, 0.15), c('r1', 'ramp', 0.12, 0.26, 12, 180)];
  if (seed % 2 === 0) comps.push(c('g1', 'gear', 0.45, 0.55));
  else comps.push(c('l1', 'lever', 0.42, 0.5, 10, 220));
  comps.push(c('k1', 'crate', 0.62, 0.88), c('b1', 'bumper', 0.3, 0.9), c('basket', 'basket', 0.9, 0.8));
  if (seed % 3 === 0) comps.push(c('f1', 'fan', 0.7, 0.45, 90));
  return {
    schemaVersion: 1,
    world: { width: 1200, height: 450 },
    components: comps,
    inventory: { ramp: 2, conveyor: 1 },
    startComponentId: 'ball',
    targetComponentId: 'basket',
  };
}

const viewer = { isCreator: false, canModerate: true, personalBestMs: null, cleared: false };

export const DAILY: ChallengeDetail = {
  id: 'daily-2026-12-06',
  kind: 'daily',
  title: 'Get the ball into the basket!',
  description: 'Harness fixture: a reference-style machine.',
  difficulty: 'easy',
  creatorName: 'Rube Relay',
  createdAt: Date.UTC(2026, 11, 6),
  featured: false,
  postId: null,
  remixedFrom: null,
  stats: { attempts: 428, clears: 287, players: 301, bestMs: 2410 },
  blueprint: referenceMachine(),
  viewer,
};

export const FEED: ChallengeSummary[] = [
  {
    id: 'c-gravity',
    kind: 'community',
    title: 'Gravity Flip',
    description: 'Harness fixture',
    difficulty: 'medium',
    creatorName: 'fixture_maker_1',
    createdAt: Date.now() - 3_600_000,
    featured: true,
    postId: null,
    remixedFrom: null,
    stats: { attempts: 3200, clears: 1100, players: 1500, bestMs: 3100 },
    blueprint: simpleMachine(1),
  },
  {
    id: 'c-chain',
    kind: 'community',
    title: 'Chain Reaction Chaos',
    description: 'Harness fixture',
    difficulty: 'hard',
    creatorName: 'fixture_maker_2',
    createdAt: Date.now() - 7_200_000,
    featured: false,
    postId: null,
    remixedFrom: null,
    stats: { attempts: 2100, clears: 400, players: 900, bestMs: 5200 },
    blueprint: simpleMachine(2),
  },
  {
    id: 's-drop',
    kind: 'sample',
    title: 'The Big Drop',
    description: 'Harness fixture',
    difficulty: 'easy',
    creatorName: 'Rube Relay',
    createdAt: Date.now() - 9_000_000,
    featured: false,
    postId: null,
    remixedFrom: null,
    stats: { attempts: 0, clears: 0, players: 0, bestMs: null },
    blueprint: simpleMachine(3),
  },
];

export const DRAFTS: Draft[] = [
  {
    id: 'd1',
    title: 'Fixture draft',
    description: '',
    difficulty: 'easy',
    blueprint: simpleMachine(4),
    remixedFrom: null,
    updatedAt: Date.now() - 600_000,
  },
];

export function leaderboard(metric: 'fastest' | 'clears' | 'creators'): LeaderboardResponse {
  const unit = metric === 'fastest' ? 'ms' : metric === 'clears' ? 'clears' : 'plays';
  const base = metric === 'fastest' ? [2410, 2630, 2900, 3120, 3480, 3900] : [42, 37, 30, 22, 15, 9];
  return {
    scope: metric === 'fastest' ? 'daily' : 'all',
    metric,
    dateKey: metric === 'fastest' ? '2026-12-06' : null,
    challengeId: null,
    description:
      metric === 'fastest'
        ? 'Fastest verified clear of today’s machine. Ties go to the earlier submission.'
        : metric === 'clears'
          ? 'Most verified clears across all challenges. Ties go to the earlier first clear.'
          : 'Creators ranked by total plays of their published machines.',
    rows: base.map((value, i) => ({ rank: i + 1, name: `fixture_player_${i + 1}`, value, unit, isViewer: i === 3 })),
    viewerRow: null,
  };
}
