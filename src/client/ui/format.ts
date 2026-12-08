import type { ChallengeStats, ChallengeSummary } from '../../shared/api.ts';

export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(2)}s`;
}

/** Compact count: 950, 1.2k, 12k, 1.3M. Always derived from a real number. */
export function formatCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 10_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  if (n < 1_000_000) return `${Math.round(n / 1000)}k`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${formatCount(n)} ${n === 1 ? one : many}`;
}

/** Clear-rate percentage, or null when there are no attempts. */
export function clearRate(stats: ChallengeStats): number | null {
  if (stats.attempts <= 0) return null;
  return Math.round((stats.clears / stats.attempts) * 100);
}

export function creatorLabel(c: Pick<ChallengeSummary, 'kind' | 'creatorName'>): string {
  return c.kind === 'community' ? `u/${c.creatorName}` : c.creatorName;
}

export function userLabel(name: string): string {
  return name.startsWith('u/') ? name : `u/${name}`;
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hh = Math.floor(total / 3600);
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function formatDateKey(dateKey: string): string {
  const d = new Date(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateKey;
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function difficultyLabel(d: string): string {
  return d.charAt(0).toUpperCase() + d.slice(1);
}
