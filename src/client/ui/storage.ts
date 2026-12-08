/** localStorage wrappers that never throw (storage may be blocked in webviews). */

export function readJson(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    return parsed;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable or full: ignore */
  }
}

export function removeKey(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export const KEYS = {
  solution: (challengeId: string) => `rr:solution:${challengeId}`,
  editor: 'rr:editor',
  settings: 'rr:settings',
  tutorialDone: 'rr:tutorial-done',
  rotateHintDismissed: 'rr:rotate-hint-dismissed',
  audio: 'rr:audio',
} as const;
