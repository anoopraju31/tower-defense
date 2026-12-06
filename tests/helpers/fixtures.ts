// Shared deterministic fixtures for headless tests. Grows step by step (map in 1.3, systems in 1.4+).
import { NullMetrics } from '../../src/adapters/metrics/null-metrics';
import { BruteForceIndex } from '../../src/adapters/spatial/brute-force-index';
import { Mulberry32Rng } from '../../src/adapters/rng/mulberry32';
import { createGameMap } from '../../src/core/map/game-map';
import type { MapDefinition } from '../../src/core/map/map-types';
import type { EnemyTypeDef, TowerTypeDef } from '../../src/core/content/types';
import { buildContent } from '../../src/core/content/validate';
import { Simulation } from '../../src/core/simulation';
import { createBaselineSystems } from '../../src/core/systems/baseline-systems';
import { Pipeline } from '../../src/core/systems/pipeline';
import { EventQueue } from '../../src/core/world/event-queue';
import { createWorld, DEFAULT_WORLD_CONFIG } from '../../src/core/world/world';
import type { WaveDef } from '../../src/core/content/types';
import { compileWaves } from '../../src/core/content/validate';
import type { WaveSet } from '../../src/core/waves/wave-state';
import type { WorldConfig } from '../../src/core/world/world';

export const TEST_ENEMIES: readonly EnemyTypeDef[] = [
  { id: 'grunt', name: 'Grunt', hp: 10, speed: 60, radius: 8, reward: 5, score: 10, leakDamage: 1 },
  { id: 'runner', name: 'Runner', hp: 4, speed: 120, radius: 6, reward: 3, score: 6, leakDamage: 1 },
  { id: 'tank', name: 'Tank', hp: 100, speed: 30, radius: 12, reward: 20, score: 50, leakDamage: 5 },
  {
    id: 'splitter',
    name: 'Splitter',
    hp: 20,
    speed: 40,
    radius: 10,
    reward: 6,
    score: 12,
    leakDamage: 2,
    split: { into: 'runner', count: 2 },
  },
  {
    id: 'armored',
    name: 'Armored',
    hp: 50,
    speed: 30,
    radius: 12,
    reward: 8,
    score: 16,
    leakDamage: 2,
    armor: 4,
  },
];

/** Enemy type indexes in TEST_ENEMIES. */
export const GRUNT = 0;
export const RUNNER = 1;
export const TANK = 2;
export const SPLITTER = 3;
export const ARMORED = 4;

export const TEST_TOWERS: readonly TowerTypeDef[] = [
  {
    id: 'rapid',
    name: 'Rapid',
    behavior: 'projectile',
    tiers: [
      { cost: 50, damage: 2, range: 96, cooldownTicks: 10, projectileSpeed: 600 },
      { cost: 40, damage: 3, range: 112, cooldownTicks: 8, projectileSpeed: 650 },
      { cost: 80, damage: 5, range: 128, cooldownTicks: 6, projectileSpeed: 700 },
    ],
  },
  {
    id: 'boom',
    name: 'Boom',
    behavior: 'splash',
    tiers: [{ cost: 60, damage: 3, range: 96, cooldownTicks: 30, projectileSpeed: 400, splashRadius: 40 }],
  },
  {
    id: 'ice',
    name: 'Ice',
    behavior: 'pulse',
    tiers: [{ cost: 60, damage: 2, range: 64, cooldownTicks: 20, slow: { factor: 0.5, ticks: 30 } }],
  },
  {
    id: 'rail',
    name: 'Rail',
    behavior: 'hitscan',
    tiers: [{ cost: 60, damage: 7, range: 200, cooldownTicks: 40, armorPiercing: true }],
  },
];

/** Tower type indexes in TEST_TOWERS. */
export const RAPID = 0;
export const BOOM = 1;
export const ICE = 2;
export const RAIL = 3;

/**
 * 12x8 test map, tile size 32. Two spawns (west and north) merging into one corridor to the base at (11, 4).
 *   path 0: (0,2) -> (5,2) -> (5,4) -> (11,4)       length = (5 + 2 + 6) tiles = 13 tiles = 416 units
 *   path 1: (8,0) -> (8,4) -> (11,4)                length = (4 + 3) tiles = 7 tiles = 224 units
 */
export const TEST_MAP: MapDefinition = {
  id: 'test',
  name: 'Test Map',
  tileSize: 32,
  rows: [
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '..........x.',
    '............',
  ],
  paths: [
    {
      points: [
        [0, 2],
        [5, 2],
        [5, 4],
        [11, 4],
      ],
    },
    {
      points: [
        [8, 0],
        [8, 4],
        [11, 4],
      ],
    },
  ],
  base: [11, 4],
};

/** A spawn at an absolute tick (Phase 1 style). `schedule` fixtures become one wave that starts at tick 0. */
export interface ScheduledSpawn {
  readonly tick: number;
  /** Index into TEST_ENEMIES. */
  readonly enemy: number;
  /** Path index, or -1 for random. */
  readonly path: number;
}

/** One wave starting at tick 0 with each spawn at `offset = tick` (same ticks as the Phase 1 flat schedule). */
export function singleWave(schedule: readonly ScheduledSpawn[]): WaveSet {
  const entries = [...schedule].sort((a, b) => a.tick - b.tick);
  return {
    firstWaveDelayTicks: 0,
    breakTicks: 0,
    earlyCallBonusPerSecond: 0,
    waves: [
      {
        number: 1,
        kind: 'normal',
        hpScale: 1,
        clearBonus: 0,
        entries: entries.map((e) => ({ offset: e.tick, enemy: e.enemy, path: e.path })),
      },
    ],
  };
}

/** Compiles hand-written waves against the test enemies. */
export function testWaves(
  waves: readonly WaveDef[],
  timing: { firstWaveDelayTicks?: number; breakTicks?: number; earlyCallBonusPerSecond?: number } = {},
): WaveSet {
  return compileWaves(
    {
      firstWaveDelayTicks: timing.firstWaveDelayTicks ?? 0,
      breakTicks: timing.breakTicks ?? 0,
      earlyCallBonusPerSecond: timing.earlyCallBonusPerSecond ?? 0,
      waves,
    },
    new Map(TEST_ENEMIES.map((e, i) => [e.id, i])),
  );
}

export interface TestWorldOptions {
  map?: MapDefinition;
  schedule?: readonly ScheduledSpawn[];
  waves?: WaveSet;
  seed?: number;
  config?: Partial<WorldConfig>;
}

export function makeTestWorld(options: TestWorldOptions = {}) {
  const events = new EventQueue();
  const world = createWorld({
    map: createGameMap(options.map ?? TEST_MAP),
    content: buildContent({ towers: TEST_TOWERS, enemies: TEST_ENEMIES }, { minWaves: 0 }),
    spatial: new BruteForceIndex(),
    rng: new Mulberry32Rng(options.seed ?? 1),
    events,
    config: { ...DEFAULT_WORLD_CONFIG, ...options.config },
    waves: options.waves ?? (options.schedule ? singleWave(options.schedule) : undefined),
  });
  return { world, events };
}

/** A world plus the full baseline pipeline, ready to step. */
export function makeTestSimulation(options: TestWorldOptions = {}) {
  const { world, events } = makeTestWorld(options);
  const sim = new Simulation(world, new Pipeline(createBaselineSystems(), new NullMetrics()));
  return { sim, world, events };
}
