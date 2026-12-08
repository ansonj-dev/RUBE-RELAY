/**
 * Daily rotation pool. DAILY_POOL[0] doubles as the offline fallback level.
 */
import { backstop, basketAt, floorCrate, machine, part, solution } from './build.ts';
import type { BuiltInLevel } from './types.ts';

const firstRelay: BuiltInLevel = {
  slug: 'first-relay',
  title: 'Get the ball into the basket!',
  description: 'A fan, a see-saw and a spinning gear send the ball on its way, but it falls short at the end. Bridge the last gap with a ramp.',
  difficulty: 'easy',
  blueprint: machine(
    [
      part('ball', 'ball', 300, 86),
      part('fan', 'fan', 48, 74, 0),
      part('deck', 'ramp', 190, 110, 0, { length: 340 }),
      part('deck-post', 'ramp', 190, 277, 90, { length: 318 }),
      part('lever', 'lever', 410, 160, -12, { length: 220 }),
      part('lever-post', 'ramp', 410, 302, 90, { length: 268 }),
      part('gear', 'gear', 580, 300, 0, { direction: 1 }),
      floorCrate('crate-1', 110),
      floorCrate('crate-2', 760),
      floorCrate('crate-3', 900),
      basketAt(1060),
      ...backstop(1060),
    ],
    { ramp: 2, bumper: 1 }
  ),
  solution: solution([part('p1', 'ramp', 820, 290, 0, { length: 320 })]),
};

const bounceHouse: BuiltInLevel = {
  slug: 'bounce-house',
  title: 'Bounce House',
  description: 'The ball drops into a pit behind a crate wall. Put a bumper where it lands and spring it over.',
  difficulty: 'easy',
  blueprint: machine(
    [
      part('ball', 'ball', 80, 70),
      part('chute', 'ramp', 170, 130, 20, { length: 220 }),
      part('chute-post', 'ramp', 230, 308, 90, { length: 256 }),
      floorCrate('wall-1', 700),
      part('wall-2', 'crate', 700, 331),
      basketAt(900),
      ...backstop(900),
    ],
    { bumper: 1, ramp: 1 }
  ),
  solution: solution([part('p1', 'bumper', 460, 420, 0)]),
};

const wrongWay: BuiltInLevel = {
  slug: 'wrong-way',
  title: 'Wrong Way!',
  description: 'The slide sends the ball left, away from the basket. Catch it on a belt that runs the other way.',
  difficulty: 'easy',
  blueprint: machine(
    [
      part('ball', 'ball', 580, 42),
      part('slide', 'ramp', 520, 90, -20, { length: 220 }),
      part('wall', 'crate', 105, 197),
      part('shelf', 'ramp', 240, 240, 0, { length: 340 }),
      part('shelf-post', 'ramp', 240, 342, 90, { length: 188 }),
      part('delivery', 'ramp', 560, 298, 8, { length: 300 }),
      floorCrate('crate-1', 640),
      basketAt(820),
      ...backstop(820),
    ],
    { conveyor: 1, ramp: 1 }
  ),
  solution: solution([part('p1', 'conveyor', 260, 220, 0)]),
};

const magnetMagic: BuiltInLevel = {
  slug: 'opposites-attract',
  title: 'Opposites Attract',
  description: 'The ball rolls off the shelf and lands just short. Hang a magnet over the basket to pull it in.',
  difficulty: 'medium',
  blueprint: machine(
    [
      part('ball', 'ball', 215, 140),
      part('shelf', 'ramp', 380, 180, 5, { length: 360 }),
      part('shelf-post', 'ramp', 230, 309, 90, { length: 246 }),
      floorCrate('crate-1', 120),
      basketAt(730),
    ],
    { magnet: 1, ramp: 1 }
  ),
  solution: solution([part('p1', 'magnet', 770, 200, 0)]),
};

const spinCycle: BuiltInLevel = {
  slug: 'spin-cycle',
  title: 'Spin Cycle',
  description: 'The slide drops the ball on the wrong side. Catch it on a spinning gear and fling it back. Which way should it spin?',
  difficulty: 'medium',
  blueprint: machine(
    [
      part('ball', 'ball', 700, 48),
      part('slide', 'ramp', 640, 90, -15, { length: 220 }),
      floorCrate('crate-1', 120),
      basketAt(680),
      ...backstop(680),
    ],
    { gear: 1, crate: 1 }
  ),
  solution: solution([part('p1', 'gear', 440, 220, 0)]),
};

const stopRightThere: BuiltInLevel = {
  slug: 'stop-right-there',
  title: 'Stop Right There',
  description: 'The belt and bumper launch the ball clean over the basket. Put a crate in its way so it drops in.',
  difficulty: 'easy',
  blueprint: machine(
    [
      part('ball', 'ball', 60, 50),
      part('chute', 'ramp', 100, 90, 20, { length: 120 }),
      part('belt', 'conveyor', 330, 160, 0, { length: 320, direction: 1 }),
      part('belt-post', 'ramp', 330, 303, 90, { length: 266 }),
      part('spring', 'bumper', 680, 423, 0),
      basketAt(920),
    ],
    { crate: 2, ramp: 1 }
  ),
  solution: solution([part('p1', 'crate', 1000, 130, 0)]),
};

const gauntlet: BuiltInLevel = {
  slug: 'the-gauntlet',
  title: 'The Gauntlet',
  description: 'Two gaps, two parts. Bounce the ball over the wall, then carry it up a slope it cannot climb alone.',
  difficulty: 'hard',
  blueprint: machine(
    [
      part('ball', 'ball', 60, 44),
      part('chute', 'ramp', 110, 90, 25, { length: 160 }),
      floorCrate('wall-1', 520),
      part('wall-2', 'crate', 520, 331),
      part('shelf', 'ramp', 720, 200, -15, { length: 320 }),
      part('shelf-post', 'ramp', 720, 326, 90, { length: 220 }),
      basketAt(1040),
      ...backstop(1040),
    ],
    { bumper: 1, conveyor: 1, ramp: 1 }
  ),
  solution: solution([
    part('p1', 'bumper', 330, 420, 0),
    part('p2', 'conveyor', 740, 170, -15),
  ]),
};

export const DAILY_LEVELS: BuiltInLevel[] = [
  firstRelay,
  bounceHouse,
  wrongWay,
  magnetMagic,
  spinCycle,
  stopRightThere,
  gauntlet,
];
