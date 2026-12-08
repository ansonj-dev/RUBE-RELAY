/**
 * Sample community challenges (shown with a "Sample" badge).
 */
import { backstop, basketAt, floorCrate, machine, part, solution } from './build.ts';
import type { BuiltInLevel } from './types.ts';

const gravityFlip: BuiltInLevel = {
  slug: 'gravity-flip',
  title: 'Gravity Flip',
  description: 'The ball rolls down to the bottom of the board. Make it float up and over the rim of the raised basket.',
  difficulty: 'medium',
  blueprint: machine(
    [
      part('ball', 'ball', 50, 304),
      part('lane', 'ramp', 200, 345, 6, { length: 360 }),
      floorCrate('lane-crate', 330),
      floorCrate('tower', 620),
      part('basket', 'basket', 620, 326, 0),
      part('wall', 'ramp', 683, 293, 90, { length: 286 }),
    ],
    { fan: 2, ramp: 1 }
  ),
  solution: solution([part('p1', 'fan', 420, 400, -90), part('p2', 'fan', 480, 400, -90)]),
};

const chainReaction: BuiltInLevel = {
  slug: 'chain-reaction-chaos',
  title: 'Chain Reaction Chaos',
  description: 'Tip the ball onto the belt, then give it a push at the end of the line. Every link has to land.',
  difficulty: 'hard',
  blueprint: machine(
    [
      part('ball', 'ball', 60, 52),
      part('top-shelf', 'ramp', 130, 90, 10, { length: 200 }),
      part('belt', 'conveyor', 560, 300, 0, { length: 300, direction: 1 }),
      part('belt-post', 'ramp', 560, 373, 90, { length: 126 }),
      floorCrate('crate-1', 150),
      basketAt(960),
      ...backstop(960),
    ],
    { lever: 1, fan: 1, bumper: 1, ramp: 1 }
  ),
  solution: solution([part('p1', 'lever', 320, 210, 0, { length: 220 }), part('p2', 'fan', 680, 350, -30)]),
};

const bigDrop: BuiltInLevel = {
  slug: 'the-big-drop',
  title: 'The Big Drop',
  description: 'A long fall from the top ledge. One well-placed ramp turns the drop into a delivery.',
  difficulty: 'easy',
  blueprint: machine(
    [
      part('ball', 'ball', 90, 40),
      part('ledge', 'ramp', 110, 74, 15, { length: 120 }),
      floorCrate('crate-1', 420),
      basketAt(620),
      ...backstop(620),
    ],
    { ramp: 3 }
  ),
  solution: solution([part('p1', 'ramp', 350, 240, 15, { length: 320 })]),
};

// ---------------------------------------------------------------------------
// Second batch: two easy, two medium and four hard challenges. Appended after
// the original three so existing `sample-<slug>` records keep their order.
// ---------------------------------------------------------------------------

const bankShot: BuiltInLevel = {
  slug: 'bank-shot',
  title: 'Bank Shot',
  description: 'The ball drops straight down the chute and a crate wall blocks the way. Bounce it over the wall at an angle.',
  difficulty: 'easy',
  blueprint: machine(
    [
      part('ball', 'ball', 200, 40),
      part('chute-l', 'ramp', 168, 80, 90, { length: 140 }),
      part('chute-r', 'ramp', 232, 80, 90, { length: 140 }),
      floorCrate('wall-1', 500),
      part('wall-2', 'crate', 500, 331),
      basketAt(800),
      ...backstop(800),
    ],
    { bumper: 1, ramp: 1 }
  ),
  solution: solution([part('p1', 'bumper', 190, 380, 30)]),
};

const seesawExpress: BuiltInLevel = {
  slug: 'seesaw-express',
  title: 'Seesaw Express',
  description: 'The ball drops into empty space, and the basket hides behind a crate wall on the far side. It takes three moves in a row to get it home.',
  difficulty: 'hard',
  blueprint: machine(
    [
      part('ball', 'ball', 540, 50),
      part('shelf', 'ramp', 560, 85, 15, { length: 200 }),
      floorCrate('wall-1', 380),
      part('wall-2', 'crate', 380, 331),
      basketAt(240),
      part('stopper', 'ramp', 177, 300, 90, { length: 200 }),
    ],
    { lever: 1, conveyor: 1, fan: 1, bumper: 1 }
  ),
  solution: solution([
    part('p1', 'lever', 810, 220, 0, { length: 220 }),
    part('p2', 'conveyor', 600, 330, 0, { length: 220, direction: -1 }),
    part('p3', 'bumper', 460, 420, 0),
  ]),
};

const backspin: BuiltInLevel = {
  slug: 'backspin',
  title: 'Backspin',
  description: 'The ball rolls off the shelf to the right, but the basket waits back on the left. Send it back the way it came.',
  difficulty: 'medium',
  blueprint: machine(
    [
      part('ball', 'ball', 150, 60),
      part('shelf', 'ramp', 300, 110, 8, { length: 360 }),
      basketAt(330),
      floorCrate('crate-1', 800),
    ],
    { gear: 1, crate: 1 }
  ),
  solution: solution([part('p1', 'gear', 560, 240, 0, { direction: -1 })]),
};

const pinballWizard: BuiltInLevel = {
  slug: 'pinball-wizard',
  title: 'Pinball Wizard',
  description: 'Ping the ball left, then back right over the kicker. Without a catch at the end it sails right off the board.',
  difficulty: 'hard',
  blueprint: machine(
    [
      part('ball', 'ball', 600, 40),
      part('chute-l', 'ramp', 568, 80, 90, { length: 140 }),
      part('chute-r', 'ramp', 632, 80, 90, { length: 140 }),
      part('kicker', 'bumper', 790, 423, 0),
      basketAt(980),
    ],
    { bumper: 2, crate: 1, gear: 1 }
  ),
  solution: solution([
    part('p1', 'bumper', 600, 380, -30),
    part('p2', 'bumper', 40, 290, 60),
    part('p3', 'crate', 1130, 140, 0),
  ]),
};

const tailWind: BuiltInLevel = {
  slug: 'tail-wind',
  title: 'Tail Wind',
  description: 'The ball sits still on a high shelf. Give it a push and let it roll off the end into the basket.',
  difficulty: 'easy',
  blueprint: machine(
    [
      part('ball', 'ball', 250, 216),
      part('shelf', 'ramp', 300, 240, 0, { length: 360 }),
      part('shelf-post', 'ramp', 400, 340, 90, { length: 180 }),
      basketAt(700),
      ...backstop(700),
    ],
    { fan: 1, ramp: 1 }
  ),
  solution: solution([part('p1', 'fan', 170, 200, 0)]),
};

const hoverBridge: BuiltInLevel = {
  slug: 'hover-bridge',
  title: 'Hover Bridge',
  description: 'The far shelf sits higher than the near one, and then a wall guards the basket. Your one ramp cannot do both jobs.',
  difficulty: 'hard',
  blueprint: machine(
    [
      part('ball', 'ball', 180, 210),
      part('shelf-a', 'ramp', 260, 250, 10, { length: 200 }),
      part('post-a', 'ramp', 300, 360, 90, { length: 150 }),
      part('shelf-b', 'ramp', 580, 246, 4, { length: 240 }),
      part('post-b', 'ramp', 580, 346, 90, { length: 180 }),
      floorCrate('wall-1', 950),
      part('wall-2', 'crate', 950, 331),
      basketAt(1110),
      part('end-wall', 'ramp', 1192, 340, 90, { length: 180 }),
    ],
    { fan: 1, ramp: 1, crate: 1 }
  ),
  solution: solution([part('p1', 'fan', 390, 310, -90), part('p2', 'ramp', 870, 280, 0, { length: 320 })]),
};

const personalSpace: BuiltInLevel = {
  slug: 'personal-space',
  title: 'Personal Space',
  description: 'The ball rests in a dip at the top. Get it over the lip without touching it, and without letting anything grab it.',
  difficulty: 'medium',
  blueprint: machine(
    [
      part('ball', 'ball', 200, 172),
      part('dip-l', 'ramp', 135, 184, 15, { length: 130 }),
      part('dip-r', 'ramp', 265, 184, -15, { length: 130 }),
      part('slide', 'ramp', 510, 222, 15, { length: 360 }),
      basketAt(760),
      ...backstop(760),
    ],
    { magnet: 1, ramp: 1 }
  ),
  solution: solution([part('p1', 'magnet', 120, 130, 0, { mode: 'repel' })]),
};

const spinDoctor: BuiltInLevel = {
  slug: 'spin-doctor',
  title: 'Spin Doctor',
  description: 'The ball needs a ride, a U-turn and a little help at the very end. Watch which way your gear spins.',
  difficulty: 'hard',
  blueprint: machine(
    [
      part('ball', 'ball', 800, 40),
      part('chute-l', 'ramp', 768, 80, 90, { length: 140 }),
      part('chute-r', 'ramp', 832, 80, 90, { length: 140 }),
      part('low-shelf', 'ramp', 760, 330, 2, { length: 360 }),
      part('low-shelf-end', 'ramp', 980, 338, 2, { length: 80 }),
      part('low-post', 'ramp', 900, 392, 90, { length: 84 }),
      basketAt(420),
    ],
    { conveyor: 1, gear: 1, magnet: 1, fan: 1 }
  ),
  solution: solution([
    part('p1', 'conveyor', 880, 200, 0, { length: 220 }),
    part('p2', 'gear', 1120, 300, 0, { direction: -1 }),
    part('p3', 'magnet', 520, 190, 0),
  ]),
};

/**
 * Order matters: the server gives earlier samples higher featured scores, and
 * live records reference `sample-<slug>`. Keep the first three in place and
 * append new levels.
 */
export const SAMPLE_LEVELS: BuiltInLevel[] = [
  gravityFlip,
  chainReaction,
  bigDrop,
  bankShot,
  seesawExpress,
  backspin,
  pinballWizard,
  tailWind,
  hoverBridge,
  personalSpace,
  spinDoctor,
];
