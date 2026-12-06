// Spec: SIM-04.
import { describe, expect, it } from 'vitest';
import { NullMetrics } from '../../src/adapters/metrics/null-metrics';
import type { Metrics } from '../../src/core/ports/metrics';
import type { System } from '../../src/core/ports/system';
import { Simulation } from '../../src/core/simulation';
import { Pipeline } from '../../src/core/systems/pipeline';
import { SystemIds } from '../../src/core/systems/system-ids';
import type { SystemName } from '../../src/core/systems/system-ids';
import { makeTestWorld } from '../helpers/fixtures';

function fake(name: SystemName, calls: string[]): System {
  return { id: SystemIds[name], name, update: () => calls.push(name) };
}

describe('SIM-04 pipeline', () => {
  it('runs systems in order and increments the tick (invariants 1, 2)', () => {
    const calls: string[] = [];
    const pipeline = new Pipeline(
      [fake('WaveSpawner', calls), fake('EnemyMovement', calls), fake('Cleanup', calls)],
      new NullMetrics(),
    );
    const { world } = makeTestWorld();
    pipeline.tick(world);
    pipeline.tick(world);
    expect(calls).toEqual([
      'WaveSpawner',
      'EnemyMovement',
      'Cleanup',
      'WaveSpawner',
      'EnemyMovement',
      'Cleanup',
    ]);
    expect(world.tick).toBe(2);
  });

  it('rejects out-of-order, duplicate, unknown, and mis-numbered systems', () => {
    const c: string[] = [];
    const m = new NullMetrics();
    expect(() => new Pipeline([fake('Cleanup', c), fake('WaveSpawner', c)], m)).toThrow(/out of order/);
    expect(() => new Pipeline([fake('WaveSpawner', c), fake('WaveSpawner', c)], m)).toThrow(/duplicated/);
    expect(() => new Pipeline([{ id: 99, name: 'Physics', update: () => {} }], m)).toThrow(/Unknown/);
    expect(() => new Pipeline([{ id: 5, name: 'WaveSpawner', update: () => {} }], m)).toThrow(/expected 0/);
  });

  it('brackets each system with metrics exactly once per tick (invariant 5)', () => {
    const log: string[] = [];
    const metrics: Metrics = {
      frameBegin: () => {},
      frameEnd: () => {},
      systemBegin: (id) => log.push(`b${id}`),
      systemEnd: (id) => log.push(`e${id}`),
      count: () => {},
    };
    const c: string[] = [];
    new Pipeline([fake('EnemyMovement', c), fake('TowerFiring', c)], metrics).tick(makeTestWorld().world);
    expect(log).toEqual(['b1', 'e1', 'b4', 'e4']);
  });

  it('Simulation.step freezes the world once the game is over', () => {
    const c: string[] = [];
    const { world } = makeTestWorld();
    const sim = new Simulation(world, new Pipeline([fake('WaveSpawner', c)], new NullMetrics()));
    sim.step();
    world.status = 'lost';
    sim.step();
    expect(world.tick).toBe(1);
    expect(c).toHaveLength(1);
  });
});
