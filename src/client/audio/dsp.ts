/**
 * Pure audio helpers (no DOM / Web Audio), unit-tested in node.
 *
 * - bakeSlice: trims a decoded clip, applies fades, peak-normalises and can
 *   turn the result into a seamless loop by crossfading its tail into its head.
 * - parseAudioSettings: validates persisted settings and migrates the v1
 *   `{ muted, volume }` shape.
 * - musicFor: which soundtrack belongs to which screen.
 * - musicCrossfadeSchedule: when a looping track restarts itself.
 */

export type Channels = Float32Array<ArrayBuffer>[];

export type SliceSpec = {
  /** Start offset in seconds. */
  offset?: number;
  /** Length in seconds (default: to the end). */
  duration?: number;
  fadeIn?: number;
  fadeOut?: number;
  /** Peak-normalise to this dBFS (gain is capped at +18 dB). */
  normalizeDb?: number;
  /** Seconds of tail-into-head equal-power crossfade; makes a seamless loop. */
  loopCrossfade?: number;
};

const MAX_NORMALIZE_GAIN = 10 ** (18 / 20);

function clampInt(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

export function bakeSlice(input: readonly Float32Array[], sampleRate: number, spec: SliceSpec): Channels {
  const len = input[0]?.length ?? 0;
  const start = clampInt((spec.offset ?? 0) * sampleRate, 0, len);
  const end = spec.duration === undefined ? len : clampInt(start + spec.duration * sampleRate, start, len);
  let out: Channels = input.map((ch) => {
    const c = new Float32Array(end - start);
    c.set(ch.subarray(start, end));
    return c;
  });
  const n = end - start;
  if (n === 0) return out;

  if (spec.loopCrossfade && spec.loopCrossfade > 0) {
    const x = clampInt(spec.loopCrossfade * sampleRate, 1, Math.floor(n / 2));
    const m = n - x;
    out = out.map((c) => {
      const loop = new Float32Array(m);
      loop.set(c.subarray(0, m));
      for (let i = 0; i < x; i++) {
        const t = (i + 0.5) / x;
        // Head fades in while the matching tail sample fades out (equal power).
        loop[i] = (c[i] ?? 0) * Math.sin((t * Math.PI) / 2) + (c[m + i] ?? 0) * Math.cos((t * Math.PI) / 2);
      }
      return loop;
    });
  } else {
    const fi = clampInt((spec.fadeIn ?? 0) * sampleRate, 0, n);
    const fo = clampInt((spec.fadeOut ?? 0) * sampleRate, 0, n);
    for (const c of out) {
      for (let i = 0; i < fi; i++) c[i] = (c[i] ?? 0) * (i / fi);
      for (let i = 0; i < fo; i++) {
        const k = n - 1 - i;
        c[k] = (c[k] ?? 0) * (0.5 - 0.5 * Math.cos((Math.PI * i) / fo));
      }
    }
  }

  if (spec.normalizeDb !== undefined) {
    let peak = 0;
    for (const c of out) for (let i = 0; i < c.length; i++) peak = Math.max(peak, Math.abs(c[i] ?? 0));
    if (peak > 1e-6) {
      const g = Math.min(MAX_NORMALIZE_GAIN, 10 ** (spec.normalizeDb / 20) / peak);
      for (const c of out) for (let i = 0; i < c.length; i++) c[i] = (c[i] ?? 0) * g;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Settings

export type AudioSettings = {
  muted: boolean;
  /** 0..1 */
  master: number;
  /** 0..1 */
  music: number;
  /** 0..1 */
  sfx: number;
};

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = { muted: false, master: 0.8, music: 0.55, sfx: 0.9 };

function unit(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1 ? v : null;
}

/** Validates persisted settings; migrates v1 `{ muted, volume }`. */
export function parseAudioSettings(raw: unknown): AudioSettings {
  const s: AudioSettings = { ...DEFAULT_AUDIO_SETTINGS };
  if (typeof raw !== 'object' || raw === null) return s;
  if ('muted' in raw && typeof raw.muted === 'boolean') s.muted = raw.muted;
  const legacy = 'volume' in raw ? unit(raw.volume) : null;
  if (legacy !== null) s.master = legacy;
  const master = 'master' in raw ? unit(raw.master) : null;
  if (master !== null) s.master = master;
  const music = 'music' in raw ? unit(raw.music) : null;
  if (music !== null) s.music = music;
  const sfx = 'sfx' in raw ? unit(raw.sfx) : null;
  if (sfx !== null) s.sfx = sfx;
  return s;
}

// ---------------------------------------------------------------------------
// Music policy

export type MusicTrack = 'main' | 'build' | 'daily';
export const MUSIC_TRACKS: readonly MusicTrack[] = ['main', 'build', 'daily'];

export type MusicContext = {
  tab: 'play' | 'build' | 'daily' | 'leaderboard';
  /** Kind of the challenge loaded on the Play board, if any. */
  challengeKind: 'daily' | 'sample' | 'community' | null;
};

/**
 * Play/Leaderboard use the main theme, except that playing the daily
 * challenge uses the Daily theme. Build (including the verification solve)
 * uses the Build theme. The Daily Event screen uses the Daily theme.
 */
export function musicFor(ctx: MusicContext): MusicTrack {
  if (ctx.tab === 'build') return 'build';
  if (ctx.tab === 'daily') return 'daily';
  if (ctx.tab === 'play' && ctx.challengeKind === 'daily') return 'daily';
  return 'main';
}

/**
 * Seconds into the track at which the next pass starts, crossfading for
 * `crossfade` seconds. Uses `loopAt` when valid, else `duration - crossfade`.
 */
export function musicCrossfadeSchedule(duration: number, crossfade: number, loopAt?: number): number {
  const xf = Math.max(0, crossfade);
  if (!Number.isFinite(duration) || duration <= 0) return Infinity;
  const latest = Math.max(0, duration - xf);
  if (loopAt !== undefined && Number.isFinite(loopAt) && loopAt > 0) return Math.min(loopAt, latest);
  return latest;
}
