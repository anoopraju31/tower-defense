// Spec: SIM-02 §Records. Baseline entity records (one JS object per entity).
import { NO_ENTITY } from '../constants';
import type { EntityId } from '../ports/ids';
import type { TargetingMode } from '../ports/targeting';

export interface EnemyRecord {
  readonly id: EntityId;
  /** Index into `content.enemies`. */
  type: number;
  /** Index into `map.paths`. */
  path: number;
  /** Distance travelled along the path, world units. */
  progress: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  hp: number;
  maxHp: number;
  /** World units per second. */
  speed: number;
  radius: number;
  reward: number;
  score: number;
  leakDamage: number;
  /** Flat damage reduction per hit (SIM-07 §Damage). */
  armor: number;
  /** Fraction of incoming slow ignored (SIM-08). */
  slowResist: number;
  /** Wave number that spawned this enemy (0: not from a wave). */
  wave: number;
  /** Status effects (SIM-08). `slow` is the fraction of speed removed, in [0, 1). */
  slow: number;
  slowTicks: number;
  burnStacks: number;
  /** Burn damage per second per stack. */
  burnDps: number;
  burnTicks: number;
  alive: boolean;
}

export interface TowerRecord {
  readonly id: EntityId;
  /** Index into `content.towers`. */
  type: number;
  /** 1-based upgrade tier. */
  tier: number;
  tileX: number;
  tileY: number;
  x: number;
  y: number;
  range: number;
  damage: number;
  cooldownTicks: number;
  cooldownLeft: number;
  projectileSpeed: number;
  targetId: EntityId;
  mode: TargetingMode;
  /** Total money spent on this tower (for the sell refund). */
  invested: number;
  /** Tick of the last shot (-1: never). Read by renderers for beam/pulse flashes (SIM-07). */
  firedTick: number;
  /** Target position at the last shot. */
  shotX: number;
  shotY: number;
}

export interface ProjectileRecord {
  readonly id: EntityId;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  targetId: EntityId;
  /** Last known target position (homing aim point). */
  targetX: number;
  targetY: number;
  damage: number;
  speed: number;
  /** Firing tower's type index and tier at the time of the shot (impact rules: splash, effects). */
  towerType: number;
  tier: number;
  alive: boolean;
}

export function makeEnemyRecord(id: EntityId): EnemyRecord {
  return {
    id,
    type: 0,
    path: 0,
    progress: 0,
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
    hp: 0,
    maxHp: 0,
    speed: 0,
    radius: 0,
    reward: 0,
    score: 0,
    leakDamage: 0,
    armor: 0,
    slowResist: 0,
    wave: 0,
    slow: 0,
    slowTicks: 0,
    burnStacks: 0,
    burnDps: 0,
    burnTicks: 0,
    alive: true,
  };
}

export function makeTowerRecord(id: EntityId): TowerRecord {
  return {
    id,
    type: 0,
    tier: 1,
    tileX: 0,
    tileY: 0,
    x: 0,
    y: 0,
    range: 0,
    damage: 0,
    cooldownTicks: 0,
    cooldownLeft: 0,
    projectileSpeed: 0,
    targetId: NO_ENTITY,
    mode: 'first',
    invested: 0,
    firedTick: -1,
    shotX: 0,
    shotY: 0,
  };
}

export function makeProjectileRecord(id: EntityId): ProjectileRecord {
  return {
    id,
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
    targetId: NO_ENTITY,
    targetX: 0,
    targetY: 0,
    damage: 0,
    speed: 0,
    towerType: 0,
    tier: 1,
    alive: true,
  };
}
