// Scripted headless scenario used by the Phase 1 gate tests (SIM-11).
import type { Command } from '../../src/core/ports/commands';
import type { SpawnEntry } from '../../src/core/world/world';
import { makeTestSimulation } from './fixtures';

/** 80 enemies over ~27 s, mixed types, random path choice (exercises the seeded RNG). */
export const SCENARIO_SCHEDULE: readonly SpawnEntry[] = Array.from({ length: 80 }, (_, i) => ({
  tick: 60 + i * 20,
  enemy: i % 7 === 6 ? 2 : i % 3 === 2 ? 1 : 0,
  path: -1,
}));

/** Player script: commands submitted right before the given tick. Tower ids are 1..5 in placement order. */
export const SCENARIO_SCRIPT: ReadonlyArray<readonly [tick: number, command: Command]> = [
  [0, { type: 'PlaceTower', towerType: 'rapid', tileX: 4, tileY: 3 }],
  [0, { type: 'PlaceTower', towerType: 'rapid', tileX: 7, tileY: 3 }],
  [0, { type: 'PlaceTower', towerType: 'rapid', tileX: 6, tileY: 3 }],
  [0, { type: 'PlaceTower', towerType: 'rapid', tileX: 9, tileY: 3 }],
  [600, { type: 'UpgradeTower', towerId: 1 }],
  [700, { type: 'SetTargetingMode', towerId: 2, mode: 'strongest' }],
  [900, { type: 'PlaceTower', towerType: 'rapid', tileX: 9, tileY: 5 }],
  [1200, { type: 'SellTower', towerId: 2 }],
  [1300, { type: 'SetTargetingMode', towerId: 5, mode: 'closest' }],
];

export const SCENARIO_MONEY = 400;

export function makeScenario(seed: number) {
  const ctx = makeTestSimulation({
    seed,
    schedule: SCENARIO_SCHEDULE,
    config: { startingMoney: SCENARIO_MONEY },
  });
  let cursor = 0;
  /** Submits scripted commands due at the current tick, then steps once. */
  const tick = () => {
    while (cursor < SCENARIO_SCRIPT.length && SCENARIO_SCRIPT[cursor]![0] <= ctx.world.tick) {
      ctx.sim.submit(SCENARIO_SCRIPT[cursor]![1]);
      cursor++;
    }
    ctx.sim.step();
  };
  return { ...ctx, tick };
}
