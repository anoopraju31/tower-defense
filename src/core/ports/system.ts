// Spec: SIM-04.
import type { SystemId } from './ids';
import type { World } from '../world/world';

/**
 * One step of the fixed tick pipeline. Order is part of the contract (SIM-04 `SYSTEM_ORDER`).
 *
 * Contract:
 * - `dt` is always SIM_DT seconds (fixed timestep); systems may also read `world.tick`.
 * - A system mutates only the world. No DOM, no clock, no Math.random; randomness from `world.rng`.
 * - Systems never remove entities during iteration; they set `alive = false` and Cleanup removes them.
 */
export interface System {
  readonly id: SystemId;
  readonly name: string;
  update(world: World, dt: number): void;
}
