/**
 * UI visual harness (dev only, not shipped). Query params:
 *   ?fake=1        force the fake board even if the real one works
 *   ?result=fail   scripted fake-board outcome (success | ball_lost | timeout | stuck)
 *   ?empty=1       empty feed / leaderboard states
 *   ?offline=1     bootstrap fails (offline practice fallback)
 */
import '../../../src/client/styles/tokens.css';
import { createBoard as realCreateBoard } from '../../../src/client/board/index.ts';
import type { CreateBoard } from '../../../src/client/board/contract.ts';
import type { SimResult } from '../../../src/shared/sim/types.ts';
import { startApp } from '../../../src/client/ui/app.ts';
import { createFakeApi } from './fake-api.ts';
import { createFakeBoard } from './fake-board.ts';

const params = new URLSearchParams(window.location.search);
const resultParam = params.get('result');
const outcome: SimResult =
  resultParam === 'ball_lost' || resultParam === 'timeout' || resultParam === 'stuck' || resultParam === 'fail'
    ? resultParam === 'fail'
      ? 'ball_lost'
      : resultParam
    : 'success';

const createBoard: CreateBoard = (host) => {
  if (params.get('fake') !== '1') {
    try {
      return realCreateBoard(host);
    } catch (err) {
      console.warn('[harness] real board unavailable, using fake board:', err);
    }
  }
  return createFakeBoard(host, outcome);
};

const root = document.getElementById('app');
if (root) {
  startApp({
    root,
    api: createFakeApi({ empty: params.get('empty') === '1', failBoot: params.get('offline') === '1' }),
    createBoard,
  });
}
