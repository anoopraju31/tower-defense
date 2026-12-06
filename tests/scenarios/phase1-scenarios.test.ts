// Phase 1 gate: scripted headless scenarios from a seed, no rendering (SIM-04, SIM-07, SIM-10, APP-02).
import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../../src/core/ports/events';
import { makeTestSimulation } from '../helpers/fixtures';
import { makeScenario, SCENARIO_MONEY, SCENARIO_SCHEDULE } from '../helpers/scenario';

function collect(events: { drain(fn: (e: GameEvent) => void): void }, into: GameEvent[]): void {
  events.drain((e) => into.push(e));
}

describe('Phase 1 scripted scenario (seed 1)', () => {
  const s = makeScenario(1);
  const events: GameEvent[] = [];
  for (let i = 0; i < 2400; i++) {
    s.tick();
    collect(s.events, events);
  }
  const count = (type: GameEvent['type']) => events.filter((e) => e.type === type).length;

  it('the defended game survives the whole schedule (one wave since 3.5, so surviving it is a win)', () => {
    expect(s.world.status).toBe('won');
    expect(s.world.economy.health).toBeGreaterThan(0);
  });

  it('every spawned enemy is accounted for: killed or leaked', () => {
    expect(s.world.waves.cursor).toBe(SCENARIO_SCHEDULE.length);
    expect(s.world.enemies.count).toBe(0);
    expect(count('EnemyKilled') + count('EnemyLeaked')).toBe(SCENARIO_SCHEDULE.length);
  });

  it('towers defend: most enemies die, and the economy matches the event log', () => {
    expect(count('EnemyKilled')).toBeGreaterThan(SCENARIO_SCHEDULE.length / 2);
    const reward = events.reduce((sum, e) => sum + (e.type === 'EnemyKilled' ? e.reward : 0), 0);
    const spent = events.reduce(
      (sum, e) => sum + (e.type === 'TowerPlaced' || e.type === 'TowerUpgraded' ? e.cost : 0),
      0,
    );
    const refunds = events.reduce((sum, e) => sum + (e.type === 'TowerSold' ? e.refund : 0), 0);
    expect(s.world.economy.money).toBe(SCENARIO_MONEY - spent + reward + refunds);
    const leaked = events.reduce((sum, e) => sum + (e.type === 'EnemyLeaked' ? e.damage : 0), 0);
    expect(s.world.economy.health).toBe(s.world.config.startingHealth - leaked);
  });

  it('all scripted commands were applied in order', () => {
    expect(s.sim.log.map((l) => l.command.type)).toEqual([
      'PlaceTower',
      'PlaceTower',
      'PlaceTower',
      'PlaceTower',
      'UpgradeTower',
      'SetTargetingMode',
      'PlaceTower',
      'SellTower',
      'SetTargetingMode',
    ]);
    expect(count('TowerPlaced')).toBe(5);
    expect(count('TowerSold')).toBe(1);
  });

  it('no projectiles or dead entities linger', () => {
    expect(s.world.projectiles.items.every((p) => p.alive)).toBe(true);
    expect(s.world.enemies.items.every((e) => e.alive)).toBe(true);
  });
});

describe('Phase 1 losing scenario', () => {
  it('undefended base falls, GameLost is emitted once, and the world freezes', () => {
    const { sim, world, events } = makeTestSimulation({
      config: { startingHealth: 5 },
      schedule: Array.from({ length: 20 }, (_, i) => ({ tick: i * 10, enemy: 1, path: -1 })),
    });
    const seen: GameEvent[] = [];
    for (let i = 0; i < 2000; i++) {
      sim.step();
      collect(events, seen);
    }
    expect(world.status).toBe('lost');
    expect(seen.filter((e) => e.type === 'GameLost')).toHaveLength(1);
    const frozenTick = world.tick;
    sim.step();
    expect(world.tick).toBe(frozenTick);
    expect(sim.submit({ type: 'PlaceTower', towerType: 'rapid', tileX: 1, tileY: 1 })).toEqual({
      ok: false,
      reason: 'not-playing',
    });
  });
});
