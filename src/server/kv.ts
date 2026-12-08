/**
 * Narrow key-value interface: the subset of `@devvit/redis` RedisClient the
 * server uses. Signatures mirror node_modules/@devvit/redis/types/redis.d.ts
 * (0.15.4) so the real `redis` object satisfies KV structurally, and
 * memoryStore.ts implements the same semantics for tests and local preview.
 */

export type ZMember = { score: number; member: string };

export type ZRangeOptions = {
  reverse?: boolean;
  by: 'score' | 'lex' | 'rank';
  limit?: { offset: number; count: number };
};

export type SetOptions = {
  nx?: boolean;
  xx?: boolean;
  expiration?: Date;
};

/**
 * Transaction handle returned by `watch`. Commands queued after `multi()`
 * resolve to the handle itself; `exec()` returns one reply per queued command.
 */
export interface KVTx {
  multi(): Promise<void>;
  exec(): Promise<unknown[]>;
  discard(): Promise<void>;
  unwatch(): Promise<unknown>;
  set(key: string, value: string, options?: SetOptions): Promise<unknown>;
  del(...keys: string[]): Promise<unknown>;
  incrBy(key: string, value: number): Promise<unknown>;
  expire(key: string, seconds: number): Promise<unknown>;
  hSet(key: string, fieldValues: { [field: string]: string }): Promise<unknown>;
  hDel(key: string, fields: string[]): Promise<unknown>;
  hIncrBy(key: string, field: string, value: number): Promise<unknown>;
  zAdd(key: string, ...members: ZMember[]): Promise<unknown>;
  zRem(key: string, members: string[]): Promise<unknown>;
}

export interface KV {
  watch(...keys: string[]): Promise<KVTx>;
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, options?: SetOptions): Promise<string>;
  del(...keys: string[]): Promise<void>;
  incrBy(key: string, value: number): Promise<number>;
  mGet(keys: string[]): Promise<(string | null)[]>;
  expire(key: string, seconds: number): Promise<void>;
  hGet(key: string, field: string): Promise<string | undefined>;
  hMGet(key: string, fields: string[]): Promise<(string | null)[]>;
  hSet(key: string, fieldValues: { [field: string]: string }): Promise<number>;
  hSetNX(key: string, field: string, value: string): Promise<number>;
  hGetAll(key: string): Promise<Record<string, string>>;
  hDel(key: string, fields: string[]): Promise<number>;
  hIncrBy(key: string, field: string, value: number): Promise<number>;
  hLen(key: string): Promise<number>;
  zAdd(key: string, ...members: ZMember[]): Promise<number>;
  zCard(key: string): Promise<number>;
  zScore(key: string, member: string): Promise<number | undefined>;
  zRank(key: string, member: string): Promise<number | undefined>;
  zIncrBy(key: string, member: string, value: number): Promise<number>;
  zRange(
    key: string,
    start: number | string,
    stop: number | string,
    options?: ZRangeOptions
  ): Promise<{ member: string; score: number }[]>;
  zRem(key: string, members: string[]): Promise<number>;
}

/** Thrown when the backing store fails; routes map it to 503 `unavailable`. */
export class StoreUnavailableError extends Error {
  constructor(cause: unknown) {
    super('store unavailable', { cause });
    this.name = 'StoreUnavailableError';
  }
}

async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof StoreUnavailableError) throw err;
    throw new StoreUnavailableError(err);
  }
}

function guardTx(tx: KVTx): KVTx {
  return {
    multi: () => guard(() => tx.multi()),
    exec: () => guard(() => tx.exec()),
    discard: () => guard(() => tx.discard()),
    unwatch: () => guard(() => tx.unwatch()),
    set: (k, v, o) => guard(() => tx.set(k, v, o)),
    del: (...k) => guard(() => tx.del(...k)),
    incrBy: (k, v) => guard(() => tx.incrBy(k, v)),
    expire: (k, s) => guard(() => tx.expire(k, s)),
    hSet: (k, fv) => guard(() => tx.hSet(k, fv)),
    hDel: (k, f) => guard(() => tx.hDel(k, f)),
    hIncrBy: (k, f, v) => guard(() => tx.hIncrBy(k, f, v)),
    zAdd: (k, ...m) => guard(() => tx.zAdd(k, ...m)),
    zRem: (k, m) => guard(() => tx.zRem(k, m)),
  };
}

/** Wraps every store call so failures surface as StoreUnavailableError. */
export function guardStore(kv: KV): KV {
  return {
    watch: async (...keys) => guardTx(await guard(() => kv.watch(...keys))),
    get: (k) => guard(() => kv.get(k)),
    set: (k, v, o) => guard(() => kv.set(k, v, o)),
    del: (...k) => guard(() => kv.del(...k)),
    incrBy: (k, v) => guard(() => kv.incrBy(k, v)),
    mGet: (k) => guard(() => kv.mGet(k)),
    expire: (k, s) => guard(() => kv.expire(k, s)),
    hGet: (k, f) => guard(() => kv.hGet(k, f)),
    hMGet: (k, f) => guard(() => kv.hMGet(k, f)),
    hSet: (k, fv) => guard(() => kv.hSet(k, fv)),
    hSetNX: (k, f, v) => guard(() => kv.hSetNX(k, f, v)),
    hGetAll: (k) => guard(() => kv.hGetAll(k)),
    hDel: (k, f) => guard(() => kv.hDel(k, f)),
    hIncrBy: (k, f, v) => guard(() => kv.hIncrBy(k, f, v)),
    hLen: (k) => guard(() => kv.hLen(k)),
    zAdd: (k, ...m) => guard(() => kv.zAdd(k, ...m)),
    zCard: (k) => guard(() => kv.zCard(k)),
    zScore: (k, m) => guard(() => kv.zScore(k, m)),
    zRank: (k, m) => guard(() => kv.zRank(k, m)),
    zIncrBy: (k, m, v) => guard(() => kv.zIncrBy(k, m, v)),
    zRange: (k, a, b, o) => guard(() => kv.zRange(k, a, b, o)),
    zRem: (k, m) => guard(() => kv.zRem(k, m)),
  };
}

export class TxConflictError extends Error {
  constructor() {
    super('transaction conflict');
    this.name = 'TxConflictError';
  }
}

export type TxStep<T> = {
  /** Number of commands queued after multi(); 0 means nothing to write (call tx.unwatch()). */
  queued: number;
  value: T;
};

/**
 * Optimistic read-check-write: WATCH keys, read with the plain store, queue
 * writes on the tx, EXEC. A conflicting EXEC (throw, or fewer replies than
 * queued commands — Devvit returns an empty reply list when a watched key
 * changed) retries the whole body.
 */
export async function transact<T>(
  store: KV,
  keys: string[],
  body: (tx: KVTx) => Promise<TxStep<T>>,
  retries = 6
): Promise<T> {
  for (let attempt = 0; attempt < retries; attempt++) {
    const tx = await store.watch(...keys);
    const step = await body(tx);
    if (step.queued === 0) return step.value;
    let replies: unknown[];
    try {
      replies = await tx.exec();
    } catch (err) {
      if (attempt === retries - 1) throw err instanceof StoreUnavailableError ? err : new StoreUnavailableError(err);
      continue;
    }
    // Array.isArray guards against a null reply on conflict despite the typing.
    if (Array.isArray(replies) && replies.length >= step.queued) return step.value;
  }
  throw new StoreUnavailableError(new TxConflictError());
}
