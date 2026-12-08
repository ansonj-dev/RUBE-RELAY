import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BALL_RADIUS,
  CATALOG,
  FLOOR_Y,
  GEAR_RADIUS,
  PHYSICS,
  SCHEMA_VERSION,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  blankBlueprint,
  type BlueprintComponent,
  type ComponentConfig,
  type ComponentType,
  type MachineBlueprint,
} from '../blueprint.ts';
import { DEG } from '../geometry.ts';
import { createSimulation, runToCompletion } from './engine.ts';
import { basketCaptureLocal, fanAccelAt, magnetAccelAt } from './parts.ts';
import { SIM_HZ, SIM_MAX_STEPS, STUCK_STEPS, SUCCESS_HOLD_STEPS, type SimEvent, type Simulation } from './types.ts';

// ---------------------------------------------------------------------------
// Helpers (world-unit coordinates for readability)
// ---------------------------------------------------------------------------
function part(
  id: string,
  type: ComponentType,
  wx: number,
  wy: number,
  rotation = 0,
  config?: ComponentConfig
): BlueprintComponent {
  const c: BlueprintComponent = { id, type, x: wx / WORLD_WIDTH, y: wy / WORLD_HEIGHT, rotation };
  if (config) c.config = config;
  return c;
}

function ball(wx: number, wy: number): BlueprintComponent {
  return part('ball', 'ball', wx, wy);
}

/** Basket resting on the floor at world x. */
function basketAt(wx: number): BlueprintComponent {
  return part('basket', 'basket', wx, FLOOR_Y - CATALOG.basket.height / 2);
}

function machine(components: BlueprintComponent[]): MachineBlueprint {
  return {
    schemaVersion: SCHEMA_VERSION,
    world: { width: WORLD_WIDTH, height: WORLD_HEIGHT },
    components,
    inventory: {},
    startComponentId: 'ball',
    targetComponentId: 'basket',
  };
}

function stepN(sim: Simulation, n: number, events?: SimEvent[]): void {
  for (let i = 0; i < n && !sim.outcome; i++) {
    sim.step();
    const ev = sim.drainEvents();
    if (events) events.push(...ev);
  }
}

function speed(sim: Simulation): number {
  const b = sim.snapshot().ball;
  return Math.hypot(b.vx, b.vy);
}

/** Every component type in one machine. */
function demoMachine(): MachineBlueprint {
  return machine([
    ball(90, 60),
    part('r1', 'ramp', 150, 120, 12, { length: 220 }),
    part('lv', 'lever', 360, 200, -8, { length: 220 }),
    part('g1', 'gear', 520, 300),
    part('cv', 'conveyor', 700, 330, 0, { length: 220, direction: 1 }),
    part('f1', 'fan', 560, 120, 0),
    part('m1', 'magnet', 980, 200, 0, { mode: 'attract' }),
    part('b1', 'bumper', 860, 423, 0),
    part('c1', 'crate', 300, 401),
    basketAt(1080),
  ]);
}

// ---------------------------------------------------------------------------
// Ramps and static parts
// ---------------------------------------------------------------------------
test('ball comes to rest on a horizontal ramp', () => {
  const rampY = 300;
  const sim = createSimulation(machine([ball(600, rampY - 8 - BALL_RADIUS - 4), part('r', 'ramp', 600, rampY)]));
  stepN(sim, SIM_HZ * 2);
  const b = sim.snapshot().ball;
  assert.ok(Math.abs(b.y - (rampY - 8 - BALL_RADIUS)) < 1, `ball y ${b.y}`);
  assert.ok(Math.abs(b.x - 600) < 2, `ball x ${b.x}`);
  assert.ok(speed(sim) < 0.5, `speed ${speed(sim)}`);
});

test('ball rolls downhill in the slope direction', () => {
  // +15° is clockwise: right end lower, so the ball rolls right.
  const right = createSimulation(machine([ball(560, 255), part('r', 'ramp', 600, 300, 15, { length: 300 })]));
  stepN(right, SIM_HZ);
  const rb = right.snapshot().ball;
  assert.ok(rb.vx > 50 && rb.x > 580, `rolled right: x=${rb.x} vx=${rb.vx}`);

  const left = createSimulation(machine([ball(640, 255), part('r', 'ramp', 600, 300, -15, { length: 300 })]));
  stepN(left, SIM_HZ);
  const lb = left.snapshot().ball;
  assert.ok(lb.vx < -50 && lb.x < 620, `rolled left: x=${lb.x} vx=${lb.vx}`);
});

test('ball spins clockwise while rolling right', () => {
  const sim = createSimulation(machine([ball(560, 255), part('r', 'ramp', 600, 300, 15, { length: 300 })]));
  const a0 = sim.snapshot().ball.angle;
  stepN(sim, 30);
  assert.notEqual(sim.snapshot().ball.angle, a0);
});

test('static parts never move and the blueprint is not mutated', () => {
  const bp = demoMachine();
  const before = JSON.stringify(bp);
  const sim = createSimulation(bp);
  const statics = bp.components.filter((c) => c.type !== 'lever' && c.type !== 'ball' && c.type !== 'gear');
  stepN(sim, SIM_MAX_STEPS);
  const snap = sim.snapshot();
  for (const c of statics) {
    const st = snap.parts[c.id];
    assert.ok(st, `state for ${c.id}`);
    assert.equal(st.angle, c.rotation * DEG, `${c.id} angle`);
  }
  assert.equal(JSON.stringify(bp), before);
});

test('ball never tunnels through a thin plank or lever after a long fall', () => {
  for (const type of ['ramp', 'lever'] as const) {
    const plankY = 420;
    const sim = createSimulation(machine([ball(600, 20), part('p', type, 600, plankY, 0, { length: 300 })]));
    let minClear = Infinity;
    for (let i = 0; i < SIM_HZ * 1.5 && !sim.outcome; i++) {
      sim.step();
      const b = sim.snapshot().ball;
      if (Math.abs(b.x - 600) < 140) minClear = Math.min(minClear, plankY - b.y);
    }
    assert.ok(minClear > 0, `${type}: ball centre stayed above plank (min clearance ${minClear})`);
  }
});

// ---------------------------------------------------------------------------
// Lever
// ---------------------------------------------------------------------------
test('lever tips under the ball, stays within its limits and transfers motion', () => {
  const sim = createSimulation(machine([ball(690, 200), part('lv', 'lever', 600, 300, 0, { length: 220 })]));
  const events: SimEvent[] = [];
  let maxOmegaProxy = 0;
  let maxAngle = 0;
  let prev = 0;
  const lim = PHYSICS.leverMaxAngleDeg * DEG;
  for (let i = 0; i < SIM_HZ * 2 && !sim.outcome; i++) {
    sim.step();
    events.push(...sim.drainEvents());
    const a = sim.snapshot().parts.lv?.angle ?? 0;
    assert.ok(a <= lim + 1e-9 && a >= -lim - 1e-9, `angle within limits: ${a}`);
    maxOmegaProxy = Math.max(maxOmegaProxy, a - prev);
    maxAngle = Math.max(maxAngle, a);
    prev = a;
  }
  assert.ok(maxAngle > lim - 0.05, `lever tipped clockwise to its stop (right end down): ${maxAngle}`);
  assert.ok(maxOmegaProxy > 0, 'lever gained angular velocity from the impact');
  assert.ok(events.some((e) => e.type === 'lever_hit' && e.partId === 'lv'));
  // The ball rolls off the lowered right end.
  assert.ok(sim.snapshot().ball.x > 700, `ball moved right: ${sim.snapshot().ball.x}`);
});

test('lever tips the other way for a ball left of the pivot', () => {
  // A ball landing left of the pivot tips the lever counter-clockwise; the ball
  // keeps contact while the lever swings, so it is carried by the moving bar.
  const sim = createSimulation(machine([ball(530, 230), part('lv', 'lever', 600, 300, 0, { length: 260 })]));
  stepN(sim, SIM_HZ);
  const a = sim.snapshot().parts.lv?.angle ?? 0;
  assert.ok(a < -0.3, `lever tipped counter-clockwise under a left-side ball: ${a}`);
});

// ---------------------------------------------------------------------------
// Bumper
// ---------------------------------------------------------------------------
test('bumper launch is bounded by bumperLaunchSpeed regardless of drop height', () => {
  for (const dropY of [340, 250, 60]) {
    const sim = createSimulation(machine([ball(600, dropY), part('b', 'bumper', 600, 400)]));
    let launched = false;
    for (let i = 0; i < SIM_HZ * 2 && !sim.outcome && !launched; i++) {
      sim.step();
      const ev = sim.drainEvents();
      if (ev.some((e) => e.type === 'bumper')) {
        launched = true;
        const b = sim.snapshot().ball;
        assert.ok(-b.vy <= PHYSICS.bumperLaunchSpeed + 1e-6, `bounded: ${-b.vy}`);
        assert.ok(-b.vy > PHYSICS.bumperLaunchSpeed - 15, `launched: ${-b.vy}`);
        assert.equal(sim.snapshot().parts.b?.compress, 1 - 1 / 24);
      }
    }
    assert.ok(launched, `bumper fired for drop ${dropY}`);
  }
});

test('bumper respects its cooldown', () => {
  const sim = createSimulation(machine([ball(600, 380), part('b', 'bumper', 600, 423)]));
  const events: SimEvent[] = [];
  stepN(sim, SIM_HZ * 5, events);
  const fires = events.filter((e) => e.type === 'bumper').map((e) => e.step);
  assert.ok(fires.length >= 3);
  for (let i = 1; i < fires.length; i++) {
    const gap = (fires[i] ?? 0) - (fires[i - 1] ?? 0);
    assert.ok(gap >= Math.ceil((PHYSICS.bumperCooldownMs * SIM_HZ) / 1000));
  }
});

// ---------------------------------------------------------------------------
// Fan
// ---------------------------------------------------------------------------
function vxAfterOneStep(components: BlueprintComponent[]): number {
  const sim = createSimulation(machine(components));
  sim.step();
  return sim.snapshot().ball.vx;
}

test('fan pushes only inside its zone, with linear falloff', () => {
  const fan = part('f', 'fan', 300, 200, 0);
  const near = vxAfterOneStep([ball(360, 200), fan]);
  const far = vxAfterOneStep([ball(600, 200), fan]);
  assert.ok(near > far && far > 0, `near ${near} > far ${far} > 0`);
  assert.ok(near <= PHYSICS.fanAccel / SIM_HZ + 1e-9);
  assert.equal(vxAfterOneStep([ball(700, 200), fan]), 0, 'beyond zone length');
  assert.equal(vxAfterOneStep([ball(400, 290), fan]), 0, 'outside zone width');
  assert.equal(vxAfterOneStep([ball(220, 200), fan]), 0, 'behind the fan');
  // Rotated fan (pointing up, -90°) lifts instead.
  const up = createSimulation(machine([ball(300, 100), part('f', 'fan', 300, 200, -90)]));
  up.step();
  assert.ok(up.snapshot().ball.vy < 0, 'upward fan beats gravity near the housing');
  assert.equal(fanAccelAt(fan, { x: 28 + PHYSICS.fanZoneLength + 1, y: 0 }), 0);
});

test('fan is active and emits fan_enter while the ball is in its zone', () => {
  const sim = createSimulation(machine([ball(400, 150), part('f', 'fan', 300, 200, 0), part('r', 'ramp', 400, 240)]));
  const events: SimEvent[] = [];
  stepN(sim, 30, events);
  assert.equal(sim.snapshot().parts.f?.active, true);
  assert.equal(events.filter((e) => e.type === 'fan_enter').length >= 1, true);
});

// ---------------------------------------------------------------------------
// Gear
// ---------------------------------------------------------------------------
test('gear flings the ball consistently along its rim direction', () => {
  const run = (dir: 1 | -1): number => {
    const sim = createSimulation(
      machine([ball(600, 300 - GEAR_RADIUS - BALL_RADIUS - 20), part('g', 'gear', 600, 300, 0, { direction: dir })])
    );
    const events: SimEvent[] = [];
    stepN(sim, 90, events);
    assert.ok(events.some((e) => e.type === 'gear_contact'));
    return sim.snapshot().ball.x;
  };
  const cw = run(1);
  const ccw = run(-1);
  assert.ok(cw > 650, `clockwise flings right: ${cw}`);
  assert.ok(ccw < 550, `counter-clockwise flings left: ${ccw}`);
  assert.ok(Math.abs(cw - 600 - (600 - ccw)) < 1, 'mirror-symmetric');
  assert.equal(run(1), cw, 'repeatable');
});

// ---------------------------------------------------------------------------
// Conveyor
// ---------------------------------------------------------------------------
test('conveyor carries a contacting ball in its direction and reverses', () => {
  const carry = (direction: 1 | -1): number => {
    const sim = createSimulation(
      machine([ball(600, 300 - 10 - BALL_RADIUS - 1), part('c', 'conveyor', 600, 300, 0, { direction, length: 300 })])
    );
    stepN(sim, SIM_HZ / 2);
    return sim.snapshot().ball.vx;
  };
  const fwd = carry(1);
  const back = carry(-1);
  assert.ok(Math.abs(fwd - PHYSICS.conveyorSpeed) < 20, `forward near belt speed: ${fwd}`);
  assert.ok(Math.abs(back + PHYSICS.conveyorSpeed) < 20, `reverse near belt speed: ${back}`);
});

// ---------------------------------------------------------------------------
// Magnet
// ---------------------------------------------------------------------------
test('magnet force decreases with distance, is capped and zero beyond radius', () => {
  assert.equal(magnetAccelAt(10), PHYSICS.magnetMaxAccel);
  assert.ok(magnetAccelAt(100) < magnetAccelAt(80));
  assert.ok(magnetAccelAt(200) < magnetAccelAt(100));
  assert.equal(magnetAccelAt(PHYSICS.magnetRadius + 1), 0);

  const mag = (mode: 'attract' | 'repel') => part('m', 'magnet', 600, 200, 0, { mode });
  const close = vxAfterOneStep([ball(540, 200), mag('attract')]);
  const mid = vxAfterOneStep([ball(450, 200), mag('attract')]);
  const far = vxAfterOneStep([ball(400, 200), mag('attract')]);
  const out = vxAfterOneStep([ball(600 - PHYSICS.magnetRadius - 20, 200), mag('attract')]);
  assert.ok(Math.abs(close - PHYSICS.magnetMaxAccel / SIM_HZ) < 0.5, `capped: ${close}`);
  assert.ok(close > mid && mid > far && far > 0, `${close} > ${mid} > ${far} > 0`);
  assert.equal(out, 0);
  assert.ok(vxAfterOneStep([ball(450, 200), mag('repel')]) < 0, 'repel pushes away');
});

// ---------------------------------------------------------------------------
// Basket and outcomes
// ---------------------------------------------------------------------------
test('basket catches a dropped ball (success after the hold time)', () => {
  const sim = createSimulation(machine([ball(1000, 200), basketAt(1000)]));
  const events: SimEvent[] = [];
  stepN(sim, SIM_MAX_STEPS, events);
  assert.equal(sim.outcome?.result, 'success');
  const enter = events.find((e) => e.type === 'basket_enter');
  const success = events.find((e) => e.type === 'success');
  assert.ok(enter && success);
  assert.ok(success.step - enter.step >= SUCCESS_HOLD_STEPS - 1);
  assert.equal(runToCompletion(machine([ball(1000, 200), basketAt(1000)])).result, 'success');
});

test('a ball passing quickly through the basket does not count', () => {
  // A bumper on the basket floor bounces the ball straight back out.
  const sim = createSimulation(machine([ball(1000, 250), basketAt(1000), part('b', 'bumper', 1000, FLOOR_Y - 8 - 13)]));
  const events: SimEvent[] = [];
  stepN(sim, SIM_HZ * 4, events);
  assert.ok(events.some((e) => e.type === 'basket_enter'), 'entered the capture zone');
  assert.ok(events.some((e) => e.type === 'bumper'));
  assert.notEqual(sim.outcome?.result, 'success');
  assert.ok(basketCaptureLocal().minY > -CATALOG.basket.height / 2, 'capture starts below the rim');
});

test('ball lost when it leaves the board', () => {
  const result = runToCompletion(machine([ball(1030, 250), part('r', 'ramp', 1100, 300, 20, { length: 200 })]));
  assert.equal(result.result, 'ball_lost');
  assert.ok(result.steps < SIM_MAX_STEPS);
});

test('a resting ball ends as stuck and a perpetual bouncer times out', () => {
  const stuck = runToCompletion(machine([ball(300, FLOOR_Y - BALL_RADIUS - 2)]));
  assert.equal(stuck.result, 'stuck');
  assert.ok(stuck.steps >= STUCK_STEPS && stuck.steps < STUCK_STEPS + SIM_HZ);
  assert.equal(stuck.elapsedMs, Math.round((stuck.steps * 1000) / SIM_HZ));

  const timeout = runToCompletion(machine([ball(600, 380), part('b', 'bumper', 600, 423)]));
  assert.equal(timeout.result, 'timeout');
  assert.equal(timeout.steps, SIM_MAX_STEPS);
  assert.equal(timeout.elapsedMs, 20_000);
});

test('step() is a no-op after the outcome', () => {
  const sim = createSimulation(machine([ball(1000, 200), basketAt(1000)]));
  stepN(sim, SIM_MAX_STEPS);
  const snap = sim.snapshot();
  const outcome = sim.outcome;
  sim.drainEvents();
  sim.step();
  assert.deepEqual(sim.snapshot(), snap);
  assert.equal(sim.outcome, outcome);
  assert.deepEqual(sim.drainEvents(), []);
});

// ---------------------------------------------------------------------------
// Determinism, robustness
// ---------------------------------------------------------------------------
test('identical inputs give identical outcomes and final snapshots', () => {
  const runFull = (bp: MachineBlueprint) => {
    const sim = createSimulation(bp);
    const events: SimEvent[] = [];
    stepN(sim, SIM_MAX_STEPS, events);
    return { outcome: sim.outcome, snap: sim.snapshot(), events };
  };
  const a = runFull(demoMachine());
  const b = runFull(JSON.parse(JSON.stringify(demoMachine())) as MachineBlueprint);
  assert.deepEqual(a.outcome, b.outcome);
  assert.deepEqual(a.snap, b.snap);
  assert.deepEqual(a.events, b.events);
  assert.deepEqual(runToCompletion(demoMachine()), a.outcome);
});

test('a new simulation starts from the initial state (reset)', () => {
  const bp = demoMachine();
  const first = createSimulation(bp);
  const initial = first.snapshot();
  stepN(first, 200);
  assert.notDeepEqual(first.snapshot(), initial);
  const second = createSimulation(bp);
  assert.deepEqual(second.snapshot(), initial);
  assert.equal(initial.ball.vx, 0);
  assert.equal(initial.ball.vy, 0);
  assert.ok(initial.parts.ball && initial.parts.basket && initial.parts.lv);
});

test('no NaN across many deterministic random machines', () => {
  let seed = 12345;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const types: ComponentType[] = ['ramp', 'lever', 'bumper', 'fan', 'gear', 'conveyor', 'magnet', 'crate'];
  for (let m = 0; m < 25; m++) {
    const comps: BlueprintComponent[] = [ball(60 + rnd() * 200, 40 + rnd() * 80), basketAt(900 + rnd() * 200)];
    for (let i = 0; i < 8; i++) {
      const type = types[Math.floor(rnd() * types.length)] ?? 'ramp';
      const cfg: ComponentConfig = {};
      if (type === 'conveyor' || type === 'gear') cfg.direction = rnd() < 0.5 ? 1 : -1;
      if (type === 'magnet') cfg.mode = rnd() < 0.5 ? 'attract' : 'repel';
      comps.push(part(`p${i}`, type, 100 + rnd() * 1000, 80 + rnd() * 320, Math.round(rnd() * 24 - 12) * 15, cfg));
    }
    const sim = createSimulation(machine(comps));
    for (let i = 0; i < SIM_MAX_STEPS && !sim.outcome; i++) {
      sim.step();
      sim.drainEvents();
      if (i % 50 === 0) {
        const s = sim.snapshot();
        for (const v of [s.ball.x, s.ball.y, s.ball.vx, s.ball.vy, s.ball.angle]) assert.ok(Number.isFinite(v));
        for (const p of Object.values(s.parts)) {
          assert.ok(Number.isFinite(p.angle) && Number.isFinite(p.phase) && Number.isFinite(p.compress));
        }
      }
    }
    assert.ok(sim.outcome, `machine ${m} terminated`);
  }
});

test('blankBlueprint runs to an outcome', () => {
  const r = runToCompletion(blankBlueprint());
  assert.ok(['success', 'ball_lost', 'timeout', 'stuck'].includes(r.result));
  assert.ok(r.steps > 0 && r.steps <= SIM_MAX_STEPS);
});

test('impact events carry material and strength and are throttled', () => {
  const sim = createSimulation(machine([ball(600, 100)]));
  const events: SimEvent[] = [];
  stepN(sim, SIM_MAX_STEPS, events);
  const impacts = events.filter((e) => e.type === 'impact');
  assert.ok(impacts.length >= 1 && impacts.length < 15, `impacts: ${impacts.length}`);
  assert.equal(impacts[0]?.material, 'wood');
  assert.ok((impacts[0]?.strength ?? 0) > 100);
  assert.equal(events.at(-1)?.type, 'fail');
});
