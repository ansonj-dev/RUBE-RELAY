/**
 * Built-in levels: the daily rotation pool, sample community challenges and
 * onboarding copy. Every level ships with a known solution that the tests in
 * ./levels.test.ts verify against the real engine.
 */
import { DAILY_LEVELS } from './daily.ts';
import { SAMPLE_LEVELS } from './samples.ts';
import type { BuiltInLevel } from './types.ts';

export type { BuiltInLevel } from './types.ts';

/** One level per day, picked by `dailyPoolIndex`. DAILY_POOL[0] is also the offline fallback. */
export const DAILY_POOL: BuiltInLevel[] = DAILY_LEVELS;

/** Sample community challenges, labelled as samples in the UI. */
export const SAMPLE_CHALLENGES: BuiltInLevel[] = SAMPLE_LEVELS;

export const ONBOARDING_STEPS: readonly string[] = [
  'Pick a part from your tray',
  'Place it on the board',
  'Press Run and watch',
  'Land the ball in the basket',
];
