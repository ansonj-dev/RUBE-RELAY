/**
 * AudioManager — the single audio system for Rube Relay (Phaser's own audio
 * is disabled with `audio: { noAudio: true }` in the board).
 *
 * Graph:  sfx cues ─► sfxBus ─┐
 *         music ─► musicDuck ─► musicBus ─► master ─► destination
 *
 * Effects: decoded and baked (trim / fade / normalise / seamless loop, see
 *   dsp.ts) as soon as the app starts, with an OfflineAudioContext, so the
 *   first cue after the user's first tap plays instantly. Cues listed as
 *   unavailable in the manifest use the procedural placeholders in synth.ts.
 * Music: streamed with <audio> elements routed through Web Audio (no 40 MB
 *   PCM decode per track). Exactly one track is "current"; switching
 *   crossfades, and a track restarts itself with a crossfade before its end.
 *
 * Rules: nothing plays before the first user gesture; settings persist;
 * cues have cooldowns and voice caps; loops never stack; audio pauses while
 * the page is hidden and everything is released on dispose().
 */
import {
  bakeSlice,
  musicCrossfadeSchedule,
  parseAudioSettings,
  type AudioSettings,
  type MusicTrack,
  type SliceSpec,
} from './dsp.ts';
import { synthLoop, synthOneShot } from './synth.ts';

export type { AudioSettings, MusicTrack } from './dsp.ts';

export const SOUND_IDS = [
  'ui_click',
  'part_pickup',
  'part_place',
  'part_remove',
  'run_start',
  'ball_roll_loop',
  'wood_impact',
  'metal_impact',
  'bumper_boing',
  'fan_activate',
  'gear_activate',
  'fan_loop',
  'gear_loop',
  'conveyor_loop',
  'magnet_hum_loop',
  'target_success',
  'run_fail',
  'challenge_publish',
] as const;
export type SoundId = (typeof SOUND_IDS)[number];
export type LoopId = 'ball_roll_loop' | 'fan_loop' | 'gear_loop' | 'conveyor_loop' | 'magnet_hum_loop';

const STORAGE_KEY = 'rr:audio';

/** Minimum ms between two plays of the same cue (or same cue + key). */
const COOLDOWN_MS: Partial<Record<SoundId, number>> = {
  ui_click: 40,
  part_pickup: 60,
  part_place: 90,
  part_remove: 90,
  wood_impact: 70,
  metal_impact: 70,
  bumper_boing: 150,
  fan_activate: 900,
  gear_activate: 450,
  run_start: 400,
  target_success: 800,
  run_fail: 800,
  challenge_publish: 800,
};

/** Concurrent voices per cue; extra triggers are dropped (never stacked). */
const MAX_VOICES: Partial<Record<SoundId, number>> = {
  run_start: 1,
  target_success: 1,
  run_fail: 1,
  challenge_publish: 1,
  part_place: 2,
  part_remove: 2,
  bumper_boing: 2,
  fan_activate: 2,
  gear_activate: 2,
};

/** Cues that belong to a run and are faded out when it ends or resets. */
const RUN_CUES: readonly SoundId[] = ['run_start', 'fan_activate', 'gear_activate', 'bumper_boing'];

const BASE_GAIN: Record<SoundId, number> = {
  ui_click: 0.35,
  part_pickup: 0.5,
  part_place: 0.75,
  part_remove: 0.55,
  run_start: 0.55,
  ball_roll_loop: 0.4,
  wood_impact: 0.8,
  metal_impact: 0.6,
  bumper_boing: 0.75,
  fan_activate: 0.5,
  gear_activate: 0.45,
  fan_loop: 0.3,
  gear_loop: 0.3,
  conveyor_loop: 0.3,
  magnet_hum_loop: 0.25,
  target_success: 0.85,
  run_fail: 0.65,
  challenge_publish: 0.9,
};

const MUSIC_BASE_GAIN = 0.6;
const MUSIC_SWITCH_S = 1.2;
const MUSIC_FIRST_FADE_S = 1.8;
const DUCK_LEVEL = 0.3;

function isSoundId(v: unknown): v is SoundId {
  return typeof v === 'string' && (SOUND_IDS as readonly string[]).includes(v);
}
function isMusicTrack(v: unknown): v is MusicTrack {
  return v === 'main' || v === 'build' || v === 'daily';
}
const FILE_RE = /^[a-z0-9_-]+(\/[a-z0-9_.-]+)?\.(mp3|ogg|m4a|wav)$/i;

function num(o: object, k: string): number | undefined {
  const v: unknown = k in o ? Reflect.get(o, k) : undefined;
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 600 ? v : undefined;
}

type CueDef = { file: string; slice: SliceSpec; rate: number };
type MusicDef = { file: string; loopAt: number | undefined; crossfade: number };

type LoopHandle = {
  gain: GainNode;
  src: AudioBufferSourceNode | null;
  stop: () => void;
  /** ttl timer (touchLoop). */
  timer: number | null;
  /** Pending source release after the fade-out; cleared when revived. */
  stopTimer: number | null;
};

type Voice = {
  track: MusicTrack;
  el: HTMLAudioElement;
  node: MediaElementAudioSourceNode | null;
  gain: GainNode | null;
  /** Fallback level when no Web Audio graph is attached. */
  level: number;
  looped: boolean;
  releaseTimer: number | null;
  rafFade: number | null;
  onTime: () => void;
};

export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicDuck: GainNode | null = null;
  private cues = new Map<SoundId, CueDef>();
  private buffers = new Map<SoundId, AudioBuffer>();
  private musicDefs = new Map<MusicTrack, MusicDef>();
  private lastPlayed = new Map<string, number>();
  private voices = new Map<SoundId, Set<{ src: AudioBufferSourceNode; gain: GainNode }>>();
  private loops = new Map<LoopId, LoopHandle>();
  private stopping = new Map<LoopId, LoopHandle>();
  private rollIdleTimer: number | null = null;
  private manifestReady: Promise<void>;
  private unlocked = false;
  private disposed = false;
  private hidden = false;
  private listeners = new Set<(s: AudioSettings) => void>();
  private readonly baseUrl: string;
  private settings: AudioSettings;
  private desiredTrack: MusicTrack | null = null;
  private current: Voice | null = null;
  private outgoing: Voice[] = [];
  private duckTimer: number | null = null;
  private readonly onVisibility = () => this.handleVisibility();
  private readonly onGesture = () => this.unlock();

  constructor(baseUrl = 'assets/audio/') {
    this.baseUrl = baseUrl;
    this.settings = parseAudioSettings(readStored());
    // pointerdown/keydown/touchend all count as activation; keep listening so a
    // blocked music start can retry on the next gesture.
    window.addEventListener('pointerdown', this.onGesture, true);
    window.addEventListener('keydown', this.onGesture, true);
    window.addEventListener('touchend', this.onGesture, true);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.manifestReady = this.loadManifest();
  }

  // ------------------------------------------------------------------ settings
  get muted(): boolean {
    return this.settings.muted;
  }
  /** Master volume (kept for the v1 API). */
  get volume(): number {
    return this.settings.master;
  }
  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  onChange(fn: (s: AudioSettings) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private persist(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      /* storage unavailable */
    }
    for (const fn of this.listeners) fn(this.getSettings());
  }

  setMuted(m: boolean): void {
    this.settings = { ...this.settings, muted: m };
    if (m) this.stopAllLoops();
    this.applyGains();
    this.syncMusicPlayback();
    this.persist();
  }
  /** Master volume. */
  setVolume(v: number): void {
    this.settings = { ...this.settings, master: clamp01(v) };
    this.applyGains();
    this.persist();
  }
  setMusicVolume(v: number): void {
    this.settings = { ...this.settings, music: clamp01(v) };
    this.applyGains();
    this.syncMusicPlayback();
    this.persist();
  }
  setSfxVolume(v: number): void {
    this.settings = { ...this.settings, sfx: clamp01(v) };
    this.applyGains();
    this.persist();
  }

  private applyGains(): void {
    const ctx = this.ctx;
    if (!ctx) {
      for (const v of this.allVoices()) this.applyFallbackVolume(v);
      return;
    }
    const t = ctx.currentTime;
    this.master?.gain.setTargetAtTime(this.settings.muted ? 0 : this.settings.master, t, 0.03);
    this.sfxBus?.gain.setTargetAtTime(this.settings.sfx, t, 0.03);
    this.musicBus?.gain.setTargetAtTime(this.settings.music * MUSIC_BASE_GAIN, t, 0.05);
    for (const v of this.allVoices()) if (!v.gain) this.applyFallbackVolume(v);
  }

  // ------------------------------------------------------------------ loading
  private async loadManifest(): Promise<void> {
    let data: unknown;
    try {
      const res = await fetch(`${this.baseUrl}manifest.json`);
      if (!res.ok) return;
      data = await res.json();
    } catch {
      return; // procedural only
    }
    if (typeof data !== 'object' || data === null) return;
    const sounds: unknown = 'sounds' in data ? data.sounds : null;
    if (Array.isArray(sounds)) {
      for (const e of sounds) {
        if (typeof e !== 'object' || e === null) continue;
        const id: unknown = 'id' in e ? e.id : null;
        const file: unknown = 'file' in e ? e.file : null;
        const available: unknown = 'available' in e ? e.available : false;
        if (!isSoundId(id) || typeof file !== 'string' || !FILE_RE.test(file) || available !== true) continue;
        const slice: SliceSpec = {};
        const offset = num(e, 'offset');
        const duration = num(e, 'duration');
        const fadeIn = num(e, 'fadeIn');
        const fadeOut = num(e, 'fadeOut');
        const loopCrossfade = num(e, 'loopCrossfade');
        const nd: unknown = 'normalizeDb' in e ? e.normalizeDb : undefined;
        if (offset !== undefined) slice.offset = offset;
        if (duration !== undefined) slice.duration = duration;
        if (fadeIn !== undefined) slice.fadeIn = fadeIn;
        if (fadeOut !== undefined) slice.fadeOut = fadeOut;
        if (loopCrossfade !== undefined) slice.loopCrossfade = loopCrossfade;
        if (typeof nd === 'number' && nd <= 0 && nd >= -40) slice.normalizeDb = nd;
        const rate = num(e, 'rate');
        this.cues.set(id, { file, slice, rate: rate !== undefined && rate >= 0.5 && rate <= 2 ? rate : 1 });
      }
    }
    const music: unknown = 'music' in data ? data.music : null;
    if (Array.isArray(music)) {
      for (const e of music) {
        if (typeof e !== 'object' || e === null) continue;
        const id: unknown = 'id' in e ? e.id : null;
        const file: unknown = 'file' in e ? e.file : null;
        const available: unknown = 'available' in e ? e.available : false;
        if (!isMusicTrack(id) || typeof file !== 'string' || !FILE_RE.test(file) || available !== true) continue;
        this.musicDefs.set(id, { file, loopAt: num(e, 'loopAt'), crossfade: Math.min(8, num(e, 'crossfade') ?? 2) });
      }
    }
    await this.preloadEffects();
    // Start buffering the requested soundtrack before the first tap.
    if (this.desiredTrack && !this.current) this.ensurePreloaded(this.desiredTrack);
  }

  /** Fetch + decode + bake every available effect once; shared files are fetched once. */
  private async preloadEffects(): Promise<void> {
    const byFile = new Map<string, SoundId[]>();
    for (const [id, def] of this.cues) byFile.set(def.file, [...(byFile.get(def.file) ?? []), id]);
    await Promise.all(
      [...byFile].map(async ([file, ids]) => {
        try {
          const res = await fetch(`${this.baseUrl}${file}`);
          if (!res.ok) return;
          const decoded = await decode(await res.arrayBuffer(), this.ctx);
          if (!decoded || this.disposed) return;
          const channels = Array.from({ length: decoded.numberOfChannels }, (_, c) => decoded.getChannelData(c));
          for (const id of ids) {
            const def = this.cues.get(id);
            if (!def) continue;
            const baked = bakeSlice(channels, decoded.sampleRate, def.slice);
            const len = baked[0]?.length ?? 0;
            if (len === 0) continue;
            const buf = new AudioBuffer({ length: len, numberOfChannels: baked.length, sampleRate: decoded.sampleRate });
            baked.forEach((ch, i) => buf.copyToChannel(ch, i));
            this.buffers.set(id, buf);
          }
        } catch {
          /* keep procedural fallback for these cues */
        }
      })
    );
  }

  /** Resolves once the manifest and all effects have been processed. */
  whenLoaded(): Promise<void> {
    return this.manifestReady;
  }

  /** True when a recorded (not procedural) version of the cue is loaded. */
  has(id: SoundId): boolean {
    return this.buffers.has(id);
  }

  // ------------------------------------------------------------------ unlock / lifecycle
  /** Called on every user gesture; the first one creates the audio graph. */
  unlock(): void {
    if (this.disposed) return;
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended' && !this.hidden) void this.ctx.resume().catch(() => undefined);
      this.syncMusicPlayback();
      return;
    }
    this.unlocked = true;
    try {
      const ctx = new AudioContext();
      const master = ctx.createGain();
      const sfx = ctx.createGain();
      const musicBus = ctx.createGain();
      const duck = ctx.createGain();
      master.gain.value = this.settings.muted ? 0 : this.settings.master;
      sfx.gain.value = this.settings.sfx;
      musicBus.gain.value = this.settings.music * MUSIC_BASE_GAIN;
      duck.gain.value = 1;
      sfx.connect(master);
      duck.connect(musicBus).connect(master);
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
      this.sfxBus = sfx;
      this.musicBus = musicBus;
      this.musicDuck = duck;
      void ctx.resume().catch(() => undefined);
    } catch {
      this.ctx = null;
    }
    // Route any pre-created music element through the graph, then start it.
    for (const v of this.allVoices()) this.attachGraph(v);
    this.syncMusicPlayback();
  }

  private handleVisibility(): void {
    this.hidden = document.visibilityState === 'hidden';
    if (this.hidden) {
      this.stopAllLoops();
      for (const v of this.allVoices()) v.el.pause();
      void this.ctx?.suspend().catch(() => undefined);
    } else {
      if (this.ctx && this.unlocked) void this.ctx.resume().catch(() => undefined);
      this.syncMusicPlayback();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.stopAllLoops();
    this.flushStopping();
    this.stopRunCues(0);
    for (const v of this.allVoices()) this.releaseVoice(v);
    this.current = null;
    this.outgoing = [];
    this.disposed = true;
    window.removeEventListener('pointerdown', this.onGesture, true);
    window.removeEventListener('keydown', this.onGesture, true);
    window.removeEventListener('touchend', this.onGesture, true);
    document.removeEventListener('visibilitychange', this.onVisibility);
    if (this.duckTimer !== null) window.clearTimeout(this.duckTimer);
    if (this.rollIdleTimer !== null) window.clearTimeout(this.rollIdleTimer);
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }

  private ready(): { ctx: AudioContext; out: GainNode } | null {
    if (!this.unlocked || this.settings.muted || this.disposed || this.hidden || !this.ctx || !this.sfxBus) return null;
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    return { ctx: this.ctx, out: this.sfxBus };
  }

  // ------------------------------------------------------------------ effects
  /**
   * Plays a one-shot cue. `key` scopes the cooldown (e.g. per fan) so two
   * different fans can each sound, while one fan cannot retrigger rapidly.
   */
  play(id: SoundId, intensity = 1, key?: string): void {
    const r = this.ready();
    if (!r) return;
    const now = performance.now();
    const ck = key ? `${id}:${key}` : id;
    if (now - (this.lastPlayed.get(ck) ?? -Infinity) < (COOLDOWN_MS[id] ?? 30)) return;
    const active = this.voices.get(id);
    if (active && active.size >= (MAX_VOICES[id] ?? 4)) return;
    this.lastPlayed.set(ck, now);
    const level = BASE_GAIN[id] * Math.max(0.15, Math.min(1, intensity));
    const g = r.ctx.createGain();
    g.gain.value = level;
    g.connect(r.out);
    const buf = this.buffers.get(id);
    if (!buf) {
      synthOneShot(r.ctx, g, id);
      window.setTimeout(() => g.disconnect(), 1500);
      return;
    }
    const src = r.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = this.cues.get(id)?.rate ?? 1;
    src.connect(g);
    const voice = { src, gain: g };
    const set = active ?? new Set();
    set.add(voice);
    this.voices.set(id, set);
    src.onended = () => {
      set.delete(voice);
      g.disconnect();
    };
    src.start();
  }

  /** Fades out run-scoped cues (chain reaction, activations, bumpers). */
  stopRunCues(fadeS = 0.25): void {
    const ctx = this.ctx;
    for (const id of RUN_CUES) {
      const set = this.voices.get(id);
      if (!set) continue;
      for (const v of set) {
        try {
          if (ctx && fadeS > 0) {
            v.gain.gain.setTargetAtTime(0, ctx.currentTime, fadeS / 3);
            v.src.stop(ctx.currentTime + fadeS);
          } else {
            v.src.stop();
          }
        } catch {
          /* already stopped */
        }
      }
      set.clear();
    }
  }

  /**
   * Starts (or keeps alive) a loop. With `ttlMs` the loop stops automatically
   * unless touched again within that time.
   */
  touchLoop(id: LoopId, ttlMs?: number): void {
    const handle = this.ensureLoop(id);
    if (!handle) return;
    if (handle.timer !== null) window.clearTimeout(handle.timer);
    handle.timer = ttlMs !== undefined ? window.setTimeout(() => this.stopLoop(id), ttlMs) : null;
  }

  private ensureLoop(id: LoopId, initialLevel = 1): LoopHandle | null {
    const existing = this.loops.get(id);
    if (existing) return existing;
    const r = this.ready();
    if (!r) return null;
    // A loop that is still fading out is revived, so a loop id never has two sources.
    const fading = this.stopping.get(id);
    if (fading && fading.stopTimer !== null) {
      window.clearTimeout(fading.stopTimer);
      fading.stopTimer = null;
      this.stopping.delete(id);
      fading.gain.gain.setTargetAtTime(BASE_GAIN[id] * initialLevel, r.ctx.currentTime, 0.06);
      this.loops.set(id, fading);
      return fading;
    }
    const g = r.ctx.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(BASE_GAIN[id] * initialLevel, r.ctx.currentTime, 0.08);
    g.connect(r.out);
    const buf = this.buffers.get(id);
    let src: AudioBufferSourceNode | null = null;
    let stopSrc: () => void;
    if (buf) {
      const s = r.ctx.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.connect(g);
      s.start();
      src = s;
      stopSrc = () => s.stop();
    } else {
      stopSrc = synthLoop(r.ctx, g, id);
    }
    const ctx = r.ctx;
    const handle: LoopHandle = {
      gain: g,
      src,
      timer: null,
      stopTimer: null,
      stop: () => {
        g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
        this.stopping.set(id, handle);
        handle.stopTimer = window.setTimeout(() => {
          handle.stopTimer = null;
          if (this.stopping.get(id) === handle) this.stopping.delete(id);
          try {
            stopSrc();
          } catch {
            /* already stopped */
          }
          g.disconnect();
        }, 250);
      },
    };
    this.loops.set(id, handle);
    return handle;
  }

  /** Immediately releases loops that are still fading (reset / dispose). */
  private flushStopping(): void {
    for (const [, h] of this.stopping) {
      if (h.stopTimer !== null) window.clearTimeout(h.stopTimer);
      h.stopTimer = null;
      try {
        if (h.src) h.src.stop();
      } catch {
        /* already stopped */
      }
      h.gain.disconnect();
    }
    this.stopping.clear();
  }

  /**
   * Continuous rolling sound. Level and pitch follow ball speed while it is in
   * rolling contact; the loop is released after 350 ms without rolling.
   */
  setRolling(speed: number, rolling: boolean): void {
    const level = rolling ? Math.max(0, Math.min(1, (speed - 25) / 520)) : 0;
    if (level > 0.02) {
      if (this.rollIdleTimer !== null) {
        window.clearTimeout(this.rollIdleTimer);
        this.rollIdleTimer = null;
      }
      const h = this.ensureLoop('ball_roll_loop', 0);
      if (!h || !this.ctx) return;
      const t = this.ctx.currentTime;
      h.gain.gain.setTargetAtTime(BASE_GAIN.ball_roll_loop * Math.pow(level, 0.7), t, 0.07);
      h.src?.playbackRate.setTargetAtTime(0.85 + 0.4 * level, t, 0.1);
      return;
    }
    const h = this.loops.get('ball_roll_loop');
    if (!h) return;
    if (this.ctx) h.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
    if (this.rollIdleTimer === null) {
      this.rollIdleTimer = window.setTimeout(() => {
        this.rollIdleTimer = null;
        this.stopLoop('ball_roll_loop');
      }, 350);
    }
  }

  stopLoop(id: LoopId): void {
    const handle = this.loops.get(id);
    if (!handle) return;
    if (handle.timer !== null) window.clearTimeout(handle.timer);
    this.loops.delete(id);
    handle.stop();
  }

  stopAllLoops(): void {
    if (this.rollIdleTimer !== null) {
      window.clearTimeout(this.rollIdleTimer);
      this.rollIdleTimer = null;
    }
    for (const id of Array.from(this.loops.keys())) this.stopLoop(id);
  }

  // ------------------------------------------------------------------ music
  /**
   * Requests a soundtrack. Only one track is ever current: switching
   * crossfades, re-requesting the current track does nothing, and an
   * outgoing voice of the requested track is revived instead of duplicated.
   * `null` fades the music out.
   */
  setMusic(track: MusicTrack | null): void {
    if (this.disposed) return;
    const resolved = track && !this.musicDefs.has(track) && this.musicDefs.has('main') ? 'main' : track;
    if (resolved === this.desiredTrack) return;
    this.desiredTrack = resolved;
    if (this.musicDefs.size === 0) {
      // Manifest still loading: loadManifest() preloads desiredTrack.
      return;
    }
    this.syncMusicPlayback();
  }

  get musicTrack(): MusicTrack | null {
    return this.desiredTrack;
  }

  /** Briefly lowers the music under a result cue. */
  duckMusic(ms = 1600): void {
    const ctx = this.ctx;
    const duck = this.musicDuck;
    if (!ctx || !duck) return;
    duck.gain.cancelScheduledValues(ctx.currentTime);
    duck.gain.setTargetAtTime(DUCK_LEVEL, ctx.currentTime, 0.06);
    if (this.duckTimer !== null) window.clearTimeout(this.duckTimer);
    this.duckTimer = window.setTimeout(() => {
      this.duckTimer = null;
      if (this.ctx && this.musicDuck) this.musicDuck.gain.setTargetAtTime(1, this.ctx.currentTime, 0.4);
    }, ms);
  }

  private musicAudible(): boolean {
    return this.unlocked && !this.disposed && !this.hidden && !this.settings.muted && this.settings.music > 0;
  }

  private allVoices(): Voice[] {
    return this.current ? [this.current, ...this.outgoing] : [...this.outgoing];
  }

  /** Reconciles the playing voices with desiredTrack and settings. */
  private syncMusicPlayback(): void {
    if (this.disposed) return;
    const want = this.desiredTrack && this.musicDefs.has(this.desiredTrack) ? this.desiredTrack : null;
    if (!this.musicAudible()) {
      // Paused but remembered, so unmuting / returning resumes in place.
      for (const v of this.allVoices()) v.el.pause();
      if (want && (!this.current || this.current.track !== want)) {
        if (this.current) this.releaseVoice(this.current);
        this.current = this.createVoice(want);
      }
      return;
    }
    if (this.current && this.current.track === want) {
      if (this.current.el.paused) this.playVoice(this.current, this.levelOf(this.current) > 0.01 ? 0.4 : MUSIC_FIRST_FADE_S);
      return;
    }
    const firstStart = !this.current && this.outgoing.length === 0;
    if (this.current) this.fadeOutVoice(this.current, MUSIC_SWITCH_S);
    this.current = null;
    if (!want) return;
    const revived = this.outgoing.find((v) => v.track === want && !v.looped);
    if (revived) {
      this.outgoing = this.outgoing.filter((v) => v !== revived);
      if (revived.releaseTimer !== null) window.clearTimeout(revived.releaseTimer);
      revived.releaseTimer = null;
      this.current = revived;
      this.playVoice(revived, MUSIC_SWITCH_S);
      return;
    }
    this.current = this.createVoice(want);
    this.playVoice(this.current, firstStart ? MUSIC_FIRST_FADE_S : MUSIC_SWITCH_S);
    // Never more than two outgoing voices (rapid tab switching).
    while (this.outgoing.length > 2) {
      const old = this.outgoing.shift();
      if (old) this.releaseVoice(old);
    }
  }

  private ensurePreloaded(track: MusicTrack): void {
    if (this.current || !this.musicDefs.has(track)) return;
    this.current = this.createVoice(track);
    if (this.musicAudible()) this.playVoice(this.current, MUSIC_FIRST_FADE_S);
  }

  private createVoice(track: MusicTrack): Voice {
    const def = this.musicDefs.get(track);
    const el = new Audio();
    el.preload = 'auto';
    el.loop = true; // safety net if timeupdate is throttled; normal looping crossfades.
    el.src = `${this.baseUrl}${def?.file ?? ''}`;
    const voice: Voice = {
      track,
      el,
      node: null,
      gain: null,
      level: 0,
      looped: false,
      releaseTimer: null,
      rafFade: null,
      onTime: () => this.checkLoop(voice),
    };
    el.addEventListener('timeupdate', voice.onTime);
    this.attachGraph(voice);
    return voice;
  }

  private attachGraph(v: Voice): void {
    if (v.node || !this.ctx || !this.musicDuck) return;
    try {
      v.node = this.ctx.createMediaElementSource(v.el);
      v.gain = this.ctx.createGain();
      v.gain.gain.value = v.level;
      v.node.connect(v.gain).connect(this.musicDuck);
      v.el.volume = 1;
    } catch {
      v.node = null;
      v.gain = null;
      this.applyFallbackVolume(v);
    }
  }

  private levelOf(v: Voice): number {
    return v.gain ? v.gain.gain.value : v.level;
  }

  private applyFallbackVolume(v: Voice): void {
    if (v.gain) return;
    const s = this.settings;
    v.el.volume = clamp01(v.level * (s.muted ? 0 : s.master) * s.music * MUSIC_BASE_GAIN);
  }

  private fadeVoice(v: Voice, to: number, seconds: number): void {
    if (v.gain && this.ctx) {
      const g = v.gain.gain;
      const t = this.ctx.currentTime;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(to, t + Math.max(0.01, seconds));
      v.level = to;
      return;
    }
    if (v.rafFade !== null) window.cancelAnimationFrame(v.rafFade);
    const from = v.level;
    const t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / (seconds * 1000));
      v.level = from + (to - from) * k;
      this.applyFallbackVolume(v);
      v.rafFade = k < 1 ? window.requestAnimationFrame(step) : null;
    };
    step();
  }

  private playVoice(v: Voice, fadeS: number): void {
    const p = v.el.play();
    this.fadeVoice(v, 1, fadeS);
    // Autoplay can still refuse (e.g. iOS before the gesture completes);
    // the next gesture calls unlock() → syncMusicPlayback() to retry.
    void p.catch(() => undefined);
  }

  private fadeOutVoice(v: Voice, seconds: number): void {
    this.fadeVoice(v, 0, seconds);
    this.outgoing.push(v);
    if (v.releaseTimer !== null) window.clearTimeout(v.releaseTimer);
    v.releaseTimer = window.setTimeout(() => {
      this.outgoing = this.outgoing.filter((o) => o !== v);
      this.releaseVoice(v);
    }, seconds * 1000 + 150);
  }

  private releaseVoice(v: Voice): void {
    if (v.releaseTimer !== null) window.clearTimeout(v.releaseTimer);
    if (v.rafFade !== null) window.cancelAnimationFrame(v.rafFade);
    v.el.removeEventListener('timeupdate', v.onTime);
    v.el.pause();
    try {
      v.node?.disconnect();
      v.gain?.disconnect();
    } catch {
      /* ignore */
    }
    v.el.removeAttribute('src');
    v.el.load();
  }

  /** Gapless self-loop: start a fresh pass early and crossfade into it. */
  private checkLoop(v: Voice): void {
    if (v !== this.current || v.looped || !this.musicAudible()) return;
    const def = this.musicDefs.get(v.track);
    if (!def) return;
    const at = musicCrossfadeSchedule(v.el.duration, def.crossfade, def.loopAt);
    if (v.el.currentTime < at) return;
    v.looped = true;
    const next = this.createVoice(v.track);
    this.current = next;
    this.fadeOutVoice(v, def.crossfade);
    this.playVoice(next, def.crossfade);
  }
}

function readStored(): unknown {
  try {
    const s = window.localStorage.getItem(STORAGE_KEY);
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}

function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}

/** Decode with the live context if present, otherwise an OfflineAudioContext (no gesture needed). */
async function decode(data: ArrayBuffer, live: AudioContext | null): Promise<AudioBuffer | null> {
  try {
    if (live) return await live.decodeAudioData(data);
    const off = new OfflineAudioContext(2, 1, 44100);
    return await off.decodeAudioData(data);
  } catch {
    return null;
  }
}
