// Spec: SIM-04 (written before Phase 1).
import type { SystemId } from './ids';
import type { World } from '../world/world';

/**
 * One step of the fixed tick pipeline. Pipeline order is part of the contract (SIM-04):
 * WaveSpawner, EnemyMovement, SpatialIndexRebuild, TowerTargeting, TowerFiring, ProjectileMovement+Collision,
 * StatusEffects, Cleanup.
 *
 * Contract:
 * - `dt` is always SIM_DT seconds (fixed timestep); systems may also read `world.tick`.
 * - A system mutates only the world. No DOM, no clock, no Math.random; randomness from `world.rng`.
 * - Systems never remove entities directly during iteration; they flag them for Cleanup.
 */
export interface System {
  readonly id: SystemId;
  readonly name: string;
  update(world: World, dt: number): void;
}
