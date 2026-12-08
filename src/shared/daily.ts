/**
 * Daily challenge keying. Policy: one challenge per UTC calendar day,
 * resetting at 00:00 UTC. The pool index is days-since-epoch modulo pool size,
 * so the same date always yields the same challenge on every client and server.
 */

export const DAY_MS = 86_400_000;

export function utcDateKey(nowMs: number): string {
  const d = new Date(nowMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDateKey(s: string): boolean {
  return DATE_KEY_RE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

export function dayNumber(dateKey: string): number {
  return Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / DAY_MS);
}

export function nextResetMs(nowMs: number): number {
  return (Math.floor(nowMs / DAY_MS) + 1) * DAY_MS;
}

export function dailyPoolIndex(dateKey: string, poolSize: number): number {
  if (poolSize <= 0) return 0;
  const n = dayNumber(dateKey);
  return ((n % poolSize) + poolSize) % poolSize;
}

export function dailyChallengeId(dateKey: string): string {
  return `daily-${dateKey}`;
}
