/**
 * In-memory KV with Redis semantics for the commands in kv.ts. Used by unit
 * tests and tools/local-preview.ts. Never used in production.
 *
 * - Sorted sets order by score ascending, ties by member (byte-wise), like Redis.
 * - Keys carry an expiry (ms, from the injected clock) and a version that
 *   bumps on every write so WATCH/EXEC can detect conflicts.
 * - A conflicting EXEC returns an empty reply list and applies nothing.
 */
import type { KV, KVTx, SetOptions, ZMember, ZRangeOptions } from './kv.ts';

type Value =
  | { kind: 'string'; value: string }
  | { kind: 'hash'; value: Map<string, string> }
  | { kind: 'zset'; value: Map<string, number> };

type Entry = { data: Value; expiresAt: number | null };

export type MemoryStoreOptions = { now?: () => number };

function compareMembers(a: { member: string; score: number }, b: { member: string; score: number }): number {
  if (a.score !== b.score) return a.score - b.score;
  return a.member < b.member ? -1 : a.member > b.member ? 1 : 0;
}

function parseScoreBound(v: number | string): { value: number; exclusive: boolean } {
  if (typeof v === 'number') return { value: v, exclusive: false };
  const exclusive = v.startsWith('(');
  const raw = exclusive ? v.slice(1) : v;
  if (raw === '-inf') return { value: -Infinity, exclusive };
  if (raw === '+inf' || raw === 'inf') return { value: Infinity, exclusive };
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error('ERR min or max is not a float');
  return { value: n, exclusive };
}

function toInt(v: number | string): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isInteger(n)) throw new Error('ERR value is not an integer or out of range');
  return n;
}

export class MemoryStore implements KV {
  readonly #data = new Map<string, Entry>();
  readonly #versions = new Map<string, number>();
  readonly #now: () => number;
  /** When set, every call throws (simulates a Redis outage in tests). */
  failing = false;

  constructor(options: MemoryStoreOptions = {}) {
    this.#now = options.now ?? (() => Date.now());
  }

  // -------------------------------------------------------------------------
  // internals
  #check(): void {
    if (this.failing) throw new Error('simulated redis outage');
  }

  #entry(key: string): Entry | undefined {
    const e = this.#data.get(key);
    if (!e) return undefined;
    if (e.expiresAt !== null && e.expiresAt <= this.#now()) {
      this.#data.delete(key);
      this.#bump(key);
      return undefined;
    }
    return e;
  }

  #bump(key: string): void {
    this.#versions.set(key, (this.#versions.get(key) ?? 0) + 1);
  }

  version(key: string): number {
    this.#entry(key);
    return this.#versions.get(key) ?? 0;
  }

  #str(key: string): string | undefined {
    const e = this.#entry(key);
    if (!e) return undefined;
    if (e.data.kind !== 'string') throw new Error('WRONGTYPE');
    return e.data.value;
  }

  #hash(key: string, create: boolean): Map<string, string> | undefined {
    const e = this.#entry(key);
    if (e) {
      if (e.data.kind !== 'hash') throw new Error('WRONGTYPE');
      return e.data.value;
    }
    if (!create) return undefined;
    const value = new Map<string, string>();
    this.#data.set(key, { data: { kind: 'hash', value }, expiresAt: null });
    return value;
  }

  #zset(key: string, create: boolean): Map<string, number> | undefined {
    const e = this.#entry(key);
    if (e) {
      if (e.data.kind !== 'zset') throw new Error('WRONGTYPE');
      return e.data.value;
    }
    if (!create) return undefined;
    const value = new Map<string, number>();
    this.#data.set(key, { data: { kind: 'zset', value }, expiresAt: null });
    return value;
  }

  #dropIfEmpty(key: string): void {
    const e = this.#data.get(key);
    if (e && e.data.kind !== 'string' && e.data.value.size === 0) this.#data.delete(key);
  }

  #sorted(key: string): { member: string; score: number }[] {
    const z = this.#zset(key, false);
    if (!z) return [];
    return [...z.entries()].map(([member, score]) => ({ member, score })).sort(compareMembers);
  }

  // -------------------------------------------------------------------------
  // synchronous command implementations (shared by direct calls and EXEC)
  #set(key: string, value: string, options?: SetOptions): string {
    const exists = this.#entry(key) !== undefined;
    if (options?.nx && exists) return '';
    if (options?.xx && !exists) return '';
    let expiresAt: number | null = null;
    if (options?.expiration) {
      // Devvit converts the Date to whole seconds from now (minimum 1).
      const secs = Math.max(1, Math.floor((options.expiration.getTime() - this.#now()) / 1000));
      expiresAt = this.#now() + secs * 1000;
    }
    this.#data.set(key, { data: { kind: 'string', value }, expiresAt });
    this.#bump(key);
    return 'OK';
  }

  #del(keys: string[]): void {
    for (const k of keys) {
      if (this.#entry(k)) {
        this.#data.delete(k);
        this.#bump(k);
      }
    }
  }

  #incrBy(key: string, by: number): number {
    const cur = this.#str(key);
    const n = cur === undefined ? 0 : toInt(cur);
    const next = n + toInt(by);
    const e = this.#data.get(key);
    const expiresAt = e ? e.expiresAt : null;
    this.#data.set(key, { data: { kind: 'string', value: String(next) }, expiresAt });
    this.#bump(key);
    return next;
  }

  #expire(key: string, seconds: number): void {
    const e = this.#entry(key);
    if (!e) return;
    e.expiresAt = this.#now() + seconds * 1000;
    this.#bump(key);
  }

  #hSet(key: string, fv: { [field: string]: string }): number {
    const h = this.#hash(key, true);
    if (!h) return 0;
    let added = 0;
    for (const [f, v] of Object.entries(fv)) {
      if (!h.has(f)) added++;
      h.set(f, v);
    }
    this.#bump(key);
    return added;
  }

  #hDel(key: string, fields: string[]): number {
    const h = this.#hash(key, false);
    if (!h) return 0;
    let removed = 0;
    for (const f of fields) if (h.delete(f)) removed++;
    if (removed) this.#bump(key);
    this.#dropIfEmpty(key);
    return removed;
  }

  #hIncrBy(key: string, field: string, by: number): number {
    const h = this.#hash(key, true);
    if (!h) return 0;
    const cur = h.get(field);
    const next = (cur === undefined ? 0 : toInt(cur)) + toInt(by);
    h.set(field, String(next));
    this.#bump(key);
    return next;
  }

  #zAdd(key: string, members: ZMember[]): number {
    const z = this.#zset(key, true);
    if (!z) return 0;
    let added = 0;
    for (const m of members) {
      if (!Number.isFinite(m.score)) throw new Error('ERR score is not a valid float');
      if (!z.has(m.member)) added++;
      z.set(m.member, m.score);
    }
    this.#bump(key);
    this.#dropIfEmpty(key);
    return added;
  }

  #zRem(key: string, members: string[]): number {
    const z = this.#zset(key, false);
    if (!z) return 0;
    let removed = 0;
    for (const m of members) if (z.delete(m)) removed++;
    if (removed) this.#bump(key);
    this.#dropIfEmpty(key);
    return removed;
  }

  // -------------------------------------------------------------------------
  // KV
  async watch(...keys: string[]): Promise<KVTx> {
    this.#check();
    return new MemoryTx(this, keys);
  }

  async get(key: string): Promise<string | undefined> {
    this.#check();
    return this.#str(key);
  }

  async set(key: string, value: string, options?: SetOptions): Promise<string> {
    this.#check();
    return this.#set(key, value, options);
  }

  async del(...keys: string[]): Promise<void> {
    this.#check();
    this.#del(keys);
  }

  async incrBy(key: string, value: number): Promise<number> {
    this.#check();
    return this.#incrBy(key, value);
  }

  async mGet(keys: string[]): Promise<(string | null)[]> {
    this.#check();
    return keys.map((k) => {
      const e = this.#entry(k);
      return e && e.data.kind === 'string' ? e.data.value : null;
    });
  }

  async expire(key: string, seconds: number): Promise<void> {
    this.#check();
    this.#expire(key, seconds);
  }

  async hGet(key: string, field: string): Promise<string | undefined> {
    this.#check();
    return this.#hash(key, false)?.get(field);
  }

  async hMGet(key: string, fields: string[]): Promise<(string | null)[]> {
    this.#check();
    const h = this.#hash(key, false);
    return fields.map((f) => h?.get(f) ?? null);
  }

  async hSet(key: string, fieldValues: { [field: string]: string }): Promise<number> {
    this.#check();
    return this.#hSet(key, fieldValues);
  }

  async hSetNX(key: string, field: string, value: string): Promise<number> {
    this.#check();
    const h = this.#hash(key, true);
    if (!h || h.has(field)) return 0;
    h.set(field, value);
    this.#bump(key);
    return 1;
  }

  async hGetAll(key: string): Promise<Record<string, string>> {
    this.#check();
    const h = this.#hash(key, false);
    return h ? Object.fromEntries(h) : {};
  }

  async hDel(key: string, fields: string[]): Promise<number> {
    this.#check();
    return this.#hDel(key, fields);
  }

  async hIncrBy(key: string, field: string, value: number): Promise<number> {
    this.#check();
    return this.#hIncrBy(key, field, value);
  }

  async hLen(key: string): Promise<number> {
    this.#check();
    return this.#hash(key, false)?.size ?? 0;
  }

  async zAdd(key: string, ...members: ZMember[]): Promise<number> {
    this.#check();
    return this.#zAdd(key, members);
  }

  async zCard(key: string): Promise<number> {
    this.#check();
    return this.#zset(key, false)?.size ?? 0;
  }

  async zScore(key: string, member: string): Promise<number | undefined> {
    this.#check();
    return this.#zset(key, false)?.get(member);
  }

  async zRank(key: string, member: string): Promise<number | undefined> {
    this.#check();
    const idx = this.#sorted(key).findIndex((m) => m.member === member);
    return idx < 0 ? undefined : idx;
  }

  async zIncrBy(key: string, member: string, value: number): Promise<number> {
    this.#check();
    const z = this.#zset(key, true);
    if (!z) return 0;
    const next = (z.get(member) ?? 0) + value;
    z.set(member, next);
    this.#bump(key);
    return next;
  }

  async zRange(
    key: string,
    start: number | string,
    stop: number | string,
    options?: ZRangeOptions
  ): Promise<{ member: string; score: number }[]> {
    this.#check();
    const sorted = this.#sorted(key);
    const by = options?.by ?? 'rank';
    if (by === 'lex') throw new Error('memoryStore: zRange by lex is not supported');
    if (by === 'rank') {
      if (options?.limit) throw new Error(`zRange parsing error: 'limit' only allowed when 'options.by' is 'lex' or 'score'`);
      const list = options?.reverse ? [...sorted].reverse() : sorted;
      const len = list.length;
      let a = toInt(start);
      let b = toInt(stop);
      if (a < 0) a = Math.max(0, len + a);
      if (b < 0) b = len + b;
      if (b >= len) b = len - 1;
      if (a > b) return [];
      return list.slice(a, b + 1);
    }
    // by score: with reverse, Redis expects (max, min) order of arguments.
    const lo = parseScoreBound(options?.reverse ? stop : start);
    const hi = parseScoreBound(options?.reverse ? start : stop);
    let list = sorted.filter(
      (m) =>
        (lo.exclusive ? m.score > lo.value : m.score >= lo.value) &&
        (hi.exclusive ? m.score < hi.value : m.score <= hi.value)
    );
    if (options?.reverse) list = list.reverse();
    if (options?.limit) list = list.slice(options.limit.offset, options.limit.offset + options.limit.count);
    return list;
  }

  async zRem(key: string, members: string[]): Promise<number> {
    this.#check();
    return this.#zRem(key, members);
  }

  // -------------------------------------------------------------------------
  // transaction support (called by MemoryTx)
  /** @internal */
  applyQueued(ops: QueuedOp[], watched: Map<string, number>): unknown[] {
    this.#check();
    for (const [k, v] of watched) if (this.version(k) !== v) return [];
    const out: unknown[] = [];
    for (const op of ops) out.push(this.#apply(op));
    return out;
  }

  #apply(op: QueuedOp): unknown {
    switch (op.cmd) {
      case 'set':
        return this.#set(op.key, op.value, op.options);
      case 'del':
        this.#del(op.keys);
        return op.keys.length;
      case 'incrBy':
        return this.#incrBy(op.key, op.value);
      case 'expire':
        this.#expire(op.key, op.seconds);
        return 1;
      case 'hSet':
        return this.#hSet(op.key, op.fieldValues);
      case 'hDel':
        return this.#hDel(op.key, op.fields);
      case 'hIncrBy':
        return this.#hIncrBy(op.key, op.field, op.value);
      case 'zAdd':
        return this.#zAdd(op.key, op.members);
      case 'zRem':
        return this.#zRem(op.key, op.members);
    }
  }
}

type QueuedOp =
  | { cmd: 'set'; key: string; value: string; options: SetOptions | undefined }
  | { cmd: 'del'; keys: string[] }
  | { cmd: 'incrBy'; key: string; value: number }
  | { cmd: 'expire'; key: string; seconds: number }
  | { cmd: 'hSet'; key: string; fieldValues: { [field: string]: string } }
  | { cmd: 'hDel'; key: string; fields: string[] }
  | { cmd: 'hIncrBy'; key: string; field: string; value: number }
  | { cmd: 'zAdd'; key: string; members: ZMember[] }
  | { cmd: 'zRem'; key: string; members: string[] };

class MemoryTx implements KVTx {
  readonly #store: MemoryStore;
  readonly #watched = new Map<string, number>();
  #ops: QueuedOp[] = [];
  #inMulti = false;

  constructor(store: MemoryStore, keys: string[]) {
    this.#store = store;
    for (const k of keys) this.#watched.set(k, store.version(k));
  }

  #queue(op: QueuedOp): Promise<this> {
    if (!this.#inMulti) return Promise.reject(new Error('memoryStore: command outside MULTI'));
    this.#ops.push(op);
    return Promise.resolve(this);
  }

  async multi(): Promise<void> {
    this.#inMulti = true;
  }

  async exec(): Promise<unknown[]> {
    if (!this.#inMulti) throw new Error('ERR EXEC without MULTI');
    const out = this.#store.applyQueued(this.#ops, this.#watched);
    this.#ops = [];
    this.#inMulti = false;
    this.#watched.clear();
    return out;
  }

  async discard(): Promise<void> {
    this.#ops = [];
    this.#inMulti = false;
    this.#watched.clear();
  }

  async unwatch(): Promise<this> {
    this.#watched.clear();
    return this;
  }

  set(key: string, value: string, options?: SetOptions): Promise<this> {
    return this.#queue({ cmd: 'set', key, value, options });
  }
  del(...keys: string[]): Promise<this> {
    return this.#queue({ cmd: 'del', keys });
  }
  incrBy(key: string, value: number): Promise<this> {
    return this.#queue({ cmd: 'incrBy', key, value });
  }
  expire(key: string, seconds: number): Promise<this> {
    return this.#queue({ cmd: 'expire', key, seconds });
  }
  hSet(key: string, fieldValues: { [field: string]: string }): Promise<this> {
    return this.#queue({ cmd: 'hSet', key, fieldValues: { ...fieldValues } });
  }
  hDel(key: string, fields: string[]): Promise<this> {
    return this.#queue({ cmd: 'hDel', key, fields: [...fields] });
  }
  hIncrBy(key: string, field: string, value: number): Promise<this> {
    return this.#queue({ cmd: 'hIncrBy', key, field, value });
  }
  zAdd(key: string, ...members: ZMember[]): Promise<this> {
    return this.#queue({ cmd: 'zAdd', key, members: members.map((m) => ({ ...m })) });
  }
  zRem(key: string, members: string[]): Promise<this> {
    return this.#queue({ cmd: 'zRem', key, members: [...members] });
  }
}
