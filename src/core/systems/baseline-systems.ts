// Spec: SIM-04. The naive (baseline) system set in canonical order. Optimized sets are added in Phase 6.
import type { System } from '../ports/system';
import { CleanupSystem } from './cleanup';
import { EnemyMovementSystem } from './enemy-movement';
import { ProjectileSystem } from './projectile-system';
import { SpatialIndexRebuildSystem } from './spatial-index-rebuild';
import { StatusEffectsSystem } from './status-effects';
import { TowerFiringSystem } from './tower-firing';
import { TowerTargetingSystem } from './tower-targeting';
import { WaveSpawnerSystem } from './wave-spawner';

export function createBaselineSystems(): System[] {
  return [
    new WaveSpawnerSystem(),
    new EnemyMovementSystem(),
    new SpatialIndexRebuildSystem(),
    new TowerTargetingSystem(),
    new TowerFiringSystem(),
    new ProjectileSystem(),
    new StatusEffectsSystem(),
    new CleanupSystem(),
  ];
}
