import { isDateKey } from '../shared/daily.ts';

const COMMUNITY_RE = /^c-[a-z0-9]{8,24}$/;
const SAMPLE_RE = /^sample-[a-z0-9-]{1,48}$/;
const DAILY_RE = /^daily-(\d{4}-\d{2}-\d{2})$/;
const DRAFT_RE = /^d-[a-z0-9]{8,24}$/;
const SLUG_RE = /^[a-z0-9-]{1,48}$/;

export type ParsedChallengeId =
  | { kind: 'daily'; id: string; dateKey: string }
  | { kind: 'sample'; id: string; slug: string }
  | { kind: 'community'; id: string };

export function parseChallengeId(raw: unknown): ParsedChallengeId | null {
  if (typeof raw !== 'string' || raw.length > 64) return null;
  const daily = DAILY_RE.exec(raw);
  if (daily && daily[1] && isDateKey(daily[1])) return { kind: 'daily', id: raw, dateKey: daily[1] };
  if (SAMPLE_RE.test(raw)) return { kind: 'sample', id: raw, slug: raw.slice('sample-'.length) };
  if (COMMUNITY_RE.test(raw)) return { kind: 'community', id: raw };
  return null;
}

export function isDraftId(raw: unknown): raw is string {
  return typeof raw === 'string' && DRAFT_RE.test(raw);
}

export function isSlug(raw: string): boolean {
  return SLUG_RE.test(raw);
}

export function sampleId(slug: string): string {
  return `sample-${slug}`;
}

function randomToken(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
}

export function newChallengeId(): string {
  return `c-${randomToken()}`;
}

export function newDraftId(): string {
  return `d-${randomToken()}`;
}
