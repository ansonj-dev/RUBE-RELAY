import type { Difficulty, MachineBlueprint, Solution } from '../blueprint.ts';

export type BuiltInLevel = {
  /** Stable slug, [a-z0-9-]. Daily levels get id `daily-<dateKey>` at runtime. */
  slug: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  blueprint: MachineBlueprint;
  /** A known solution, verified by tests to succeed in the engine. */
  solution: Solution;
};
