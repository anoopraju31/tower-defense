// Spec: SIM-04 §Canonical order. Ids double as indexes into per-system metrics arrays.
export const SystemIds = {
  WaveSpawner: 0,
  EnemyMovement: 1,
  SpatialIndexRebuild: 2,
  TowerTargeting: 3,
  TowerFiring: 4,
  ProjectileMovement: 5,
  StatusEffects: 6,
  Cleanup: 7,
} as const;

export type SystemName = keyof typeof SystemIds;

/** Canonical pipeline order (SIM-04 invariant 1). */
export const SYSTEM_ORDER: readonly SystemName[] = [
  'WaveSpawner',
  'EnemyMovement',
  'SpatialIndexRebuild',
  'TowerTargeting',
  'TowerFiring',
  'ProjectileMovement',
  'StatusEffects',
  'Cleanup',
];
