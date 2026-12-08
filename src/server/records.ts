/**
 * Stored record shapes and defensive parsers for JSON read back from Redis.
 * Stored data is re-validated on read (blueprints with the shared validator).
 */
import type { Draft } from '../shared/api.ts';
import type { Difficulty, MachineBlueprint, Solution } from '../shared/blueprint.ts';
import { validateBlueprint, validateDifficulty } from '../shared/validation.ts';
import { isRecord } from './http.ts';

export type ChallengeStatus = 'published' | 'hidden' | 'deleted';
export type StoredKind = 'sample' | 'community';

export type ChallengeRecord = {
  id: string;
  kind: StoredKind;
  /** Built-in sample slug, or null for community challenges. */
  slug: string | null;
  title: string;
  description: string;
  difficulty: Difficulty;
  /** Verified Reddit user id of the creator; null for built-in samples. */
  creatorId: string | null;
  creatorName: string;
  createdAt: number;
  updatedAt: number;
  featured: boolean;
  featuredAt: number | null;
  status: ChallengeStatus;
  postId: string | null;
  postUrl: string | null;
  remixedFrom: { id: string; title: string; creatorName: string } | null;
  /** Null once the challenge is deleted (user content is purged). */
  blueprint: MachineBlueprint | null;
};

const str = (v: unknown): v is string => typeof v === 'string';
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const strOrNull = (v: unknown): v is string | null => v === null || typeof v === 'string';

function safeParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function parseStatus(v: unknown): ChallengeStatus | null {
  return v === 'published' || v === 'hidden' || v === 'deleted' ? v : null;
}

function parseRemix(v: unknown): ChallengeRecord['remixedFrom'] | undefined {
  if (v === null) return null;
  if (isRecord(v) && str(v.id) && str(v.title) && str(v.creatorName)) {
    return { id: v.id, title: v.title, creatorName: v.creatorName };
  }
  return undefined;
}

export function parseChallengeRecord(raw: string | null | undefined): ChallengeRecord | null {
  if (!raw) return null;
  const v = safeParse(raw);
  if (!isRecord(v)) return null;
  const status = parseStatus(v.status);
  const difficulty = validateDifficulty(v.difficulty);
  const remixedFrom = parseRemix(v.remixedFrom);
  const kind = v.kind === 'sample' || v.kind === 'community' ? v.kind : null;
  if (
    !str(v.id) ||
    !kind ||
    !strOrNull(v.slug) ||
    !str(v.title) ||
    !str(v.description) ||
    !difficulty.ok ||
    !strOrNull(v.creatorId) ||
    !str(v.creatorName) ||
    !num(v.createdAt) ||
    !num(v.updatedAt) ||
    typeof v.featured !== 'boolean' ||
    !(v.featuredAt === null || num(v.featuredAt)) ||
    !status ||
    !strOrNull(v.postId) ||
    !strOrNull(v.postUrl) ||
    remixedFrom === undefined
  ) {
    return null;
  }
  let blueprint: MachineBlueprint | null = null;
  if (v.blueprint !== null) {
    const bp = validateBlueprint(v.blueprint);
    if (!bp.ok) return null;
    blueprint = bp.value;
  }
  return {
    id: v.id,
    kind,
    slug: v.slug,
    title: v.title,
    description: v.description,
    difficulty: difficulty.value,
    creatorId: v.creatorId,
    creatorName: v.creatorName,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
    featured: v.featured,
    featuredAt: v.featuredAt,
    status,
    postId: v.postId,
    postUrl: v.postUrl,
    remixedFrom,
    blueprint,
  };
}

export function parseDraft(raw: string | null | undefined): Draft | null {
  if (!raw) return null;
  const v = safeParse(raw);
  if (!isRecord(v)) return null;
  const difficulty = validateDifficulty(v.difficulty);
  const bp = validateBlueprint(v.blueprint);
  if (
    !str(v.id) ||
    !str(v.title) ||
    !str(v.description) ||
    !difficulty.ok ||
    !bp.ok ||
    !strOrNull(v.remixedFrom) ||
    !num(v.updatedAt)
  ) {
    return null;
  }
  return {
    id: v.id,
    title: v.title,
    description: v.description,
    difficulty: difficulty.value,
    blueprint: bp.value,
    remixedFrom: v.remixedFrom,
    updatedAt: v.updatedAt,
  };
}

export function serializeSolution(s: Solution): string {
  return JSON.stringify(s);
}
