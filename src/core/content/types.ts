// Content types consumed by the core. Phase 1 minimum; DATA-01..03 (step 3.1+) add schemas, validation, and behaviors.
import type { EnemyTypeId, TowerTypeId } from '../ports/ids';

export interface EnemyTypeDef {
  readonly id: EnemyTypeId;
  readonly name: string;
  readonly hp: number;
  /** World units per second. */
  readonly speed: number;
  readonly radius: number;
  readonly reward: number;
  readonly score: number;
  readonly leakDamage: number;
}

export interface TowerTierDef {
  /** Build cost for tier 1, upgrade cost for higher tiers. */
  readonly cost: number;
  readonly damage: number;
  readonly range: number;
  readonly cooldownTicks: number;
  readonly projectileSpeed: number;
}

export interface TowerTypeDef {
  readonly id: TowerTypeId;
  readonly name: string;
  /** tiers[0] is the base tower. */
  readonly tiers: readonly TowerTierDef[];
}

export interface ContentTables {
  readonly towers: readonly TowerTypeDef[];
  readonly enemies: readonly EnemyTypeDef[];
  readonly towerIndex: ReadonlyMap<TowerTypeId, number>;
  readonly enemyIndex: ReadonlyMap<EnemyTypeId, number>;
}

export function createContentTables(
  towers: readonly TowerTypeDef[],
  enemies: readonly EnemyTypeDef[],
): ContentTables {
  return {
    towers,
    enemies,
    towerIndex: new Map(towers.map((t, i) => [t.id, i])),
    enemyIndex: new Map(enemies.map((e, i) => [e.id, i])),
  };
}
