/**
 * Dev-only harness: mounts the real Phaser board with a demo machine that
 * contains every part type. Query params: ?w=<container width px>, ?mode=build.
 * Exposes window.rr for scripted screenshots (see capture.mjs).
 */
import type { RunState, BoardController } from '../../../src/client/board/contract.ts';
import { createBoard } from '../../../src/client/board/index.ts';
import { demoBlueprint, demoSolution } from './demo.ts';
import { levelBySlug } from './levels.ts';

const params = new URLSearchParams(location.search);
const stage = document.getElementById('stage');
const log = document.getElementById('log');
const width = Number(params.get('w') ?? '1200');
if (stage) {
  stage.style.width = `${width}px`;
  if (params.get('h')) stage.style.height = `${Number(params.get('h'))}px`;
}

const lines: string[] = [];
function note(s: string): void {
  lines.push(s);
  if (lines.length > 14) lines.shift();
  if (log) log.textContent = lines.join('\n');
}

let board: BoardController | null = null;
let ready = false;
let runState: RunState = 'editing';
let lastOutcome = '';

if (stage) {
  const b = createBoard(stage);
  board = b;
  b.on('ready', () => {
    ready = true;
    note('ready');
  });
  b.on('status', ({ message }) => note(`status: ${message}`));
  b.on('placementRejected', ({ reason }) => note(`rejected: ${reason}`));
  b.on('runStateChanged', ({ state }) => {
    runState = state;
  });
  b.on('runFinished', ({ outcome }) => {
    lastOutcome = outcome.result;
    note(`finished: ${outcome.result} in ${outcome.elapsedMs}ms`);
  });
  const mode = params.get('mode') === 'build' ? 'build' : 'play';
  const level = levelBySlug(params.get('level') ?? '');
  if (level) {
    // ?level=<slug>: a built-in level; &sol=1 also places its known solution.
    b.load({ blueprint: level.blueprint, mode: 'play', solution: params.get('sol') === '1' ? level.solution : null });
  } else {
    // Loaded before 'ready' on purpose: the board must not lose early calls.
    const bp = demoBlueprint();
    if (mode === 'build') bp.components.push(...demoSolution().parts);
    b.load({ blueprint: bp, mode, solution: mode === 'play' ? demoSolution() : null });
  }
}

declare global {
  interface Window {
    rr: {
      board: BoardController | null;
      isReady: () => boolean;
      runState: () => RunState;
      outcome: () => string;
      log: () => string[];
      /** World units → client (CSS px) coordinates of the board canvas. */
      worldToClient: (x: number, y: number) => { x: number; y: number } | null;
      /** Load a built-in level in play mode (optionally with its solution). */
      loadLevel: (slug: string, withSolution: boolean) => boolean;
    };
  }
}

window.rr = {
  board,
  isReady: () => ready,
  runState: () => runState,
  outcome: () => lastOutcome,
  log: () => [...lines],
  worldToClient: (x, y) => {
    const canvas = stage?.querySelector('canvas');
    if (!canvas) return null;
    const r = canvas.getBoundingClientRect();
    // The camera fits the 1200×450 world, centred (see Board.applySize).
    const s = Math.min(r.width / 1200, r.height / 450);
    return { x: r.left + r.width / 2 + (x - 600) * s, y: r.top + r.height / 2 + (y - 225) * s };
  },
  loadLevel: (slug, withSolution) => {
    const level = levelBySlug(slug);
    if (!board || !level) return false;
    board.load({ blueprint: level.blueprint, mode: 'play', solution: withSolution ? level.solution : null });
    return true;
  },
};
