import type { BoardEventMap, BoardEventName, BoardListener } from './contract.ts';

type ListenerSet = { [K in BoardEventName]: Set<BoardListener<K>> };

/** Typed event emitter for BoardEventMap. Listener errors never break the board. */
export class BoardEmitter {
  private readonly sets: ListenerSet = {
    ready: new Set(),
    selectionChanged: new Set(),
    partsChanged: new Set(),
    runStateChanged: new Set(),
    runFinished: new Set(),
    simEvent: new Set(),
    placementRejected: new Set(),
    historyChanged: new Set(),
    status: new Set(),
    armedChanged: new Set(),
    ballMotion: new Set(),
  };

  on<K extends BoardEventName>(event: K, listener: BoardListener<K>): () => void {
    const set: Set<BoardListener<K>> = this.sets[event];
    set.add(listener);
    return () => {
      set.delete(listener);
    };
  }

  emit<K extends BoardEventName>(event: K, payload: BoardEventMap[K]): void {
    const set: Set<BoardListener<K>> = this.sets[event];
    for (const fn of [...set]) {
      try {
        fn(payload);
      } catch (err) {
        console.error(`[board] ${event} listener failed`, err);
      }
    }
  }

  clear(): void {
    for (const set of Object.values(this.sets)) set.clear();
  }
}
