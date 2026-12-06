// Spec: DATA-01. Raw (authored) content shapes and the resolved tables the core consumes.
import type { EnemyTypeId, TowerTypeId } from '../ports/ids';
import type { WaveSet } from '../waves/wave-state';

/** How a tower attacks (SIM-07 §TowerFiringSystem). */
export type AttackKind = 'projectile' | 'splash' | 'pulse' | 'hitscan';
export const ATTACK_KINDS: readonly AttackKind[] = ['projectile', 'splash', 'pulse', 'hitscan'];

// ---- Raw shapes (authored in src/data/content). Optional fields have the defaults documented in DATA-01. ----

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
  /** Flat damage reduction per hit (SIM-07 §Damage). Default 0. */
  readonly armor?: number;
  /** Fraction of incoming slow ignored, in [0, 1] (SIM-08). Default 0. */
  readonly slowResist?: number;
  /** On death, spawn `count` enemies of type `into` (SIM-07). */
  readonly split?: { readonly into: EnemyTypeId; readonly count: number };
  readonly boss?: boolean;
}

export interface TowerTierDef {
  /** Build cost for tier 1, upgrade cost for higher tiers. */
  readonly cost: number;
  readonly damage: number;
  readonly range: number;
  readonly cooldownTicks: number;
  /** World units per second; required for projectile and splash towers. */
  readonly projectileSpeed?: number;
  /** Splash towers: radius of the explosion. */
  readonly splashRadius?: number;
  readonly slow?: { readonly factor: number; readonly ticks: number };
  readonly burn?: { readonly dps: number; readonly ticks: number };
  readonly armorPiercing?: boolean;
}

export interface TowerTypeDef {
  readonly id: TowerTypeId;
  readonly name: string;
  readonly behavior: AttackKind;
  /** tiers[0] is the base tower. */
  readonly tiers: readonly TowerTierDef[];
}

/** DATA-04. */
export type WaveKind = 'normal' | 'swarm' | 'armored' | 'boss';

export interface WaveGroupDef {
  readonly enemy: EnemyTypeId;
  readonly count: number;
  readonly intervalTicks: number;
  /** Ticks after the wave starts until the group's first spawn. */
  readonly delayTicks: number;
  /** Index into the map's paths; -1 or omitted = random per enemy (seeded RNG). */
  readonly path?: number;
}

export interface WaveDef {
  readonly kind: WaveKind;
  readonly hpScale: number;
  readonly clearBonus: number;
  readonly groups: readonly WaveGroupDef[];
}

export interface WaveSetDef {
  readonly firstWaveDelayTicks: number;
  readonly breakTicks: number;
  readonly earlyCallBonusPerSecond: number;
  readonly waves: readonly WaveDef[];
}

export interface RawContent {
  readonly towers: readonly TowerTypeDef[];
  readonly enemies: readonly EnemyTypeDef[];
  /** Omitted only in tests that do not use waves. */
  readonly waves?: WaveSetDef;
}

// ---- Resolved shapes: every field present, references turned into indexes. Never mutated by the core. ----

export interface EnemyType {
  readonly id: EnemyTypeId;
  readonly name: string;
  readonly hp: number;
  readonly speed: number;
  readonly radius: number;
  readonly reward: number;
  readonly score: number;
  readonly leakDamage: number;
  readonly armor: number;
  readonly slowResist: number;
  /** Index into `content.enemies`, or -1 when the enemy does not split. */
  readonly splitInto: number;
  readonly splitCount: number;
  readonly boss: boolean;
}

export interface TowerTier {
  readonly cost: number;
  readonly damage: number;
  readonly range: number;
  readonly cooldownTicks: number;
  readonly projectileSpeed: number;
  readonly splashRadius: number;
  /** 0 = no slow. */
  readonly slowFactor: number;
  readonly slowTicks: number;
  /** 0 = no burn. */
  readonly burnDps: number;
  readonly burnTicks: number;
  readonly armorPiercing: boolean;
}

export interface TowerType {
  readonly id: TowerTypeId;
  readonly name: string;
  readonly behavior: AttackKind;
  readonly tiers: readonly TowerTier[];
}

export interface ContentTables {
  readonly towers: readonly TowerType[];
  readonly enemies: readonly EnemyType[];
  readonly towerIndex: ReadonlyMap<TowerTypeId, number>;
  readonly enemyIndex: ReadonlyMap<EnemyTypeId, number>;
  /** Compiled waves (SIM-09); empty when the raw content has none. */
  readonly waves: WaveSet;
}
