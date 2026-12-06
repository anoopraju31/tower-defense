// Spec: SIM-02 §World.
import type { ContentTables } from '../content/types';
import { NO_ENTITY } from '../constants';
import type { GameMap } from '../map/game-map';
import type { EventSink } from '../ports/events';
import type { Rng } from '../ports/rng';
import type { SpatialIndex } from '../ports/spatial-index';
import { createWaveState } from '../waves/wave-state';
import type { WaveSet, WaveState } from '../waves/wave-state';
import { ObjectStore } from './object-store';
import { makeEnemyRecord, makeProjectileRecord, makeTowerRecord } from './records';
import type { EnemyRecord, ProjectileRecord, TowerRecord } from './records';

/** Store unions: systems narrow on `layout` once per update. Only the baseline layout exists until step 6.1. */
export type EnemyStore = ObjectStore<EnemyRecord>;
export type TowerStore = ObjectStore<TowerRecord>;
export type ProjectileStore = ObjectStore<ProjectileRecord>;

export type GameStatus = 'playing' | 'won' | 'lost';

export interface WorldConfig {
  readonly startingMoney: number;
  readonly startingHealth: number;
  /** Percent of invested money returned on sell (SIM-10). Integer, so refunds are exact integer math. */
  readonly sellRefundPercent: number;
  readonly capacity: { readonly enemies: number; readonly towers: number; readonly projectiles: number };
}

export const DEFAULT_WORLD_CONFIG: WorldConfig = {
  startingMoney: 200,
  startingHealth: 20,
  sellRefundPercent: 70,
  capacity: { enemies: 20_000, towers: 1_000, projectiles: 10_000 },
};

export interface Economy {
  money: number;
  health: number;
  score: number;
}

/** Simulation state passed to every system (SIM-02). */
export interface World {
  /** Ticks simulated since the game started. */
  tick: number;
  status: GameStatus;
  readonly config: WorldConfig;
  readonly content: ContentTables;
  readonly map: GameMap;
  /** Per tile (`ty * map.width + tx`): id of the tower on it, or NO_ENTITY. Updated by place/sell only. */
  readonly towerAt: Int32Array;
  readonly enemies: EnemyStore;
  readonly towers: TowerStore;
  readonly projectiles: ProjectileStore;
  readonly economy: Economy;
  /** Wave progress (SIM-09). */
  readonly waves: WaveState;
  /** Rebuilt every tick by SpatialIndexRebuild. Hot-swappable (flag `index`). */
  spatial: SpatialIndex;
  readonly rng: Rng;
  readonly events: EventSink;
}

/** What renderers and the UI may see: the world, read-only. */
export type ReadonlyWorld = Readonly<World>;

export interface CreateWorldOptions {
  readonly map: GameMap;
  readonly content: ContentTables;
  readonly spatial: SpatialIndex;
  readonly rng: Rng;
  readonly events: EventSink;
  readonly config?: WorldConfig;
  /** Default: `content.waves`. */
  readonly waves?: WaveSet;
}

export function createWorld(options: CreateWorldOptions): World {
  const config = options.config ?? DEFAULT_WORLD_CONFIG;
  return {
    tick: 0,
    status: 'playing',
    config,
    content: options.content,
    map: options.map,
    towerAt: new Int32Array(options.map.width * options.map.height).fill(NO_ENTITY),
    enemies: new ObjectStore(config.capacity.enemies, makeEnemyRecord),
    towers: new ObjectStore(config.capacity.towers, makeTowerRecord),
    projectiles: new ObjectStore(config.capacity.projectiles, makeProjectileRecord),
    economy: { money: config.startingMoney, health: config.startingHealth, score: 0 },
    waves: createWaveState(options.waves ?? options.content.waves),
    spatial: options.spatial,
    rng: options.rng,
    events: options.events,
  };
}
