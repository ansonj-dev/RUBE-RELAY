/** Built-in level lookup for the board harness (?level=<slug>[&sol=1]). Dev only. */
import { DAILY_POOL, SAMPLE_CHALLENGES, type BuiltInLevel } from '../../../src/shared/levels/index.ts';

export function levelBySlug(slug: string): BuiltInLevel | undefined {
  return [...DAILY_POOL, ...SAMPLE_CHALLENGES].find((l) => l.slug === slug);
}

export function levelSlugs(): string[] {
  return [...DAILY_POOL, ...SAMPLE_CHALLENGES].map((l) => l.slug);
}
