// Phase 2 gate evidence: with the shipped map, content and showcase script, towers fire and kill enemies.
import { describe, expect, it } from 'vitest';
import { NullMetrics } from '../../src/adapters/metrics/null-metrics';
import { Mulberry32Rng } from '../../src/adapters/rng/mulberry32';
import { BruteForceIndex } from '../../src/adapters/spatial/brute-force-index';
import { createContentTables } from '../../src/core/content/types';
import { createGameMap } from '../../src/core/map/game-map';
import { Simulation } from '../../src/core/simulation';
import { createBaselineSystems } from '../../src/core/systems/baseline-systems';
import { Pipeline } from '../../src/core/systems/pipeline';
import { EventQueue } from '../../src/core/world/event-queue';
import { createWorld, DEFAULT_WORLD_CONFIG } from '../../src/core/world/world';
import { MEADOW_MAP } from '../../src/data/maps/meadow';
import { PLACEHOLDER_ENEMIES, PLACEHOLDER_TOWERS } from '../../src/data/placeholder-content';
import { sandboxSchedule, SHOWCASE_COMMANDS, SHOWCASE_MONEY } from '../../src/data/scenarios/sandbox';

describe('showcase scenario (shipped data)', () => {
  it('all showcase towers are placed, fire projectiles, and kill enemies within 30 s', () => {
    const events = new EventQueue();
    const world = createWorld({
      map: createGameMap(MEADOW_MAP),
      content: createContentTables(PLACEHOLDER_TOWERS, PLACEHOLDER_ENEMIES),
      spatial: new BruteForceIndex(),
      rng: new Mulberry32Rng(1),
      events,
      config: { ...DEFAULT_WORLD_CONFIG, startingMoney: SHOWCASE_MONEY },
      schedule: sandboxSchedule(),
    });
    const sim = new Simulation(world, new Pipeline(createBaselineSystems(), new NullMetrics()));
    for (const command of SHOWCASE_COMMANDS) expect(sim.submit(command)).toEqual({ ok: true });
    let fired = 0;
    let previous = 0;
    let kills = 0;
    for (let i = 0; i < 60 * 30; i++) {
      sim.step();
      const n = world.projectiles.count;
      if (n > previous) fired += n - previous;
      previous = n;
      events.drain((e) => {
        if (e.type === 'EnemyKilled') kills++;
      });
    }
    expect(world.towers.count).toBe(SHOWCASE_COMMANDS.length);
    expect(fired).toBeGreaterThan(50);
    expect(kills).toBeGreaterThan(10);
    expect(world.economy.health).toBe(DEFAULT_WORLD_CONFIG.startingHealth);
  });
});
