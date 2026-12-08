/**
 * Simulation contract (FROZEN, owned by lead). Implemented in ./engine.ts by
 * the physics agent. The engine is pure TypeScript (no DOM, no Phaser) so the
 * same code runs in the browser and on the Devvit server for verification.
 *
 * Determinism: fixed timestep SIM_DT, no Math.random, no wall-clock reads.
 * Fast playback = more steps per rendered frame, never a different dt.
 */
import type { BlueprintComponent, MachineBlueprint, Solution } from '../blueprint.ts';

export const SIM_VERSION = 'rr-sim-1';
export const SIM_HZ = 120;
export const SIM_DT = 1 / SIM_HZ;
/** 20 seconds of simulated time. */
export const SIM_MAX_STEPS = SIM_HZ * 20;
/** Ball must stay inside the basket capture zone this many consecutive steps. */
export const SUCCESS_HOLD_STEPS = 18;
/** Ball slower than STUCK_SPEED for STUCK_STEPS ends the run as 'stuck'. */
export const STUCK_SPEED = 6;
export const STUCK_STEPS = SIM_HZ * 2;

export type SimResult = 'success' | 'ball_lost' | 'timeout' | 'stuck';

export type SimOutcome = {
  result: SimResult;
  /** Simulated ms at which the outcome was decided (steps * SIM_DT * 1000, rounded). */
  elapsedMs: number;
  steps: number;
};

export type SimEventType =
  | 'impact'
  | 'bumper'
  | 'fan_enter'
  | 'magnet_enter'
  | 'conveyor_contact'
  | 'gear_contact'
  | 'lever_hit'
  | 'basket_enter'
  | 'success'
  | 'fail';

export type SimEvent = {
  type: SimEventType;
  step: number;
  partId?: string;
  material?: 'wood' | 'metal' | 'rubber';
  /** Impact speed in world units / s, for audio volume and squash. */
  strength?: number;
};

export type BallState = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Visual spin angle in radians. */
  angle: number;
};

export type PartRuntimeState = {
  /** Current rotation in radians (levers tilt; others equal their blueprint rotation). */
  angle: number;
  /** Animation phase in radians or belt offset (fan blades, gear spin, conveyor belt). */
  phase: number;
  /** True while the part is currently affecting the ball (fan zone, magnet field, contact). */
  active: boolean;
  /** 0..1 bumper compression for squash animation. */
  compress: number;
};

export type SimSnapshot = {
  step: number;
  timeMs: number;
  ball: BallState;
  parts: Record<string, PartRuntimeState>;
};

export interface Simulation {
  /** Advance exactly one fixed step. No-op once outcome is set. */
  step(): void;
  snapshot(): SimSnapshot;
  /** Returns and clears events emitted since the last call. */
  drainEvents(): SimEvent[];
  readonly outcome: SimOutcome | null;
}

/** Engine entry points (implemented in engine.ts). */
export type CreateSimulation = (blueprint: MachineBlueprint, solution?: Solution | null) => Simulation;
export type RunToCompletion = (blueprint: MachineBlueprint, solution?: Solution | null) => SimOutcome;
export type SimulateComponents = (components: readonly BlueprintComponent[]) => Simulation;
