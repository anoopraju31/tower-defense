// Spec: SIM-07 §EnemyMovementSystem, SIM-04 (WaveSpawner Phase 1, Cleanup).
import { describe, expect, it } from 'vitest';
import { SIM_DT } from '../../src/core/constants';
import type { GameEvent } from '../../src/core/ports/events';
import { CleanupSystem } from '../../src/core/systems/cleanup';
import { EnemyMovementSystem } from '../../src/core/systems/enemy-movement';
import { WaveSpawnerSystem } from '../../src/core/systems/wave-spawner';
import { spawnEnemy } from '../../src/core/world/spawn';
import { makeTestWorld } from '../helpers/fixtures';

const GRUNT = 0; // speed 60 u/s => 1 unit per tick
const TANK = 2; // leakDamage 5

function drain(events: { drain(fn: (e: GameEvent) => void): void }): GameEvent[] {
  const out: GameEvent[] = [];
  events.drain((e) => out.push(e));
  return out;
}

describe('SIM-07 enemy movement', () => {
  it('spawns at the path start with stats from content', () => {
    const { world } = makeTestWorld();
    const e = spawnEnemy(world, GRUNT, 0)!;
    expect([e.x, e.y]).toEqual([16, 80]);
    expect([e.prevX, e.prevY]).toEqual([16, 80]);
    expect([e.hp, e.maxHp, e.speed, e.progress, e.alive]).toEqual([10, 10, 60, 0, true]);
  });

  it('advances progress by speed * dt and samples the path; prev holds last tick', () => {
    const { world } = makeTestWorld();
    const e = spawnEnemy(world, GRUNT, 0)!;
    const move = new EnemyMovementSystem();
    for (let i = 0; i < 30; i++) move.update(world, SIM_DT);
    expect(e.progress).toBeCloseTo(30, 9);
    expect(e.x).toBeCloseTo(46, 9);
    expect(e.y).toBeCloseTo(80, 9);
    expect(e.prevX).toBeCloseTo(45, 9);
  });

  it('turns corners along the polyline', () => {
    const { world } = makeTestWorld();
    const e = spawnEnemy(world, GRUNT, 0)!;
    e.progress = 5 * 32 + 10 - 1; // one tick before 10 units past the first corner at (176, 80)
    new EnemyMovementSystem().update(world, SIM_DT);
    expect(e.x).toBeCloseTo(176, 9);
    expect(e.y).toBeCloseTo(90, 9);
  });

  it('leaks at the base: health damage, event, no reward (SIM-07, SIM-10)', () => {
    const { world, events } = makeTestWorld();
    const e = spawnEnemy(world, TANK, 1)!;
    e.progress = world.map.paths[1]!.length - 0.1;
    const money = world.economy.money;
    new EnemyMovementSystem().update(world, SIM_DT);
    expect(e.alive).toBe(false);
    expect([e.x, e.y]).toEqual([world.map.baseX, world.map.baseY]);
    expect(world.economy.health).toBe(15);
    expect(world.economy.money).toBe(money);
    expect(world.economy.score).toBe(0);
    expect(drain(events)).toEqual([
      { type: 'EnemyLeaked', tick: 0, enemyId: e.id, damage: 5, healthAfter: 15 },
    ]);
  });

  it('health clamps at 0, status becomes lost, GameLost emitted once (invariant 5)', () => {
    const { world, events } = makeTestWorld({ config: { startingHealth: 7 } });
    for (let i = 0; i < 3; i++) {
      const e = spawnEnemy(world, TANK, 1)!;
      e.progress = world.map.paths[1]!.length;
    }
    new EnemyMovementSystem().update(world, SIM_DT);
    expect(world.economy.health).toBe(0);
    expect(world.status).toBe('lost');
    const types = drain(events).map((e) => e.type);
    expect(types.filter((t) => t === 'GameLost')).toHaveLength(1);
    expect(types.filter((t) => t === 'EnemyLeaked')).toHaveLength(3);
  });

  it('dead enemies do not move', () => {
    const { world } = makeTestWorld();
    const e = spawnEnemy(world, GRUNT, 0)!;
    e.alive = false;
    new EnemyMovementSystem().update(world, SIM_DT);
    expect(e.progress).toBe(0);
  });
});

describe('SIM-04 WaveSpawner (Phase 1 schedule) and Cleanup', () => {
  it('spawns entries when their tick arrives, in order', () => {
    const { world } = makeTestWorld({
      schedule: [
        { tick: 0, enemy: GRUNT, path: 0 },
        { tick: 0, enemy: TANK, path: 1 },
        { tick: 2, enemy: GRUNT, path: 1 },
      ],
    });
    const spawner = new WaveSpawnerSystem();
    spawner.update(world);
    expect(world.enemies.items.map((e) => [e.type, e.path])).toEqual([
      [GRUNT, 0],
      [TANK, 1],
    ]);
    world.tick = 1;
    spawner.update(world);
    expect(world.enemies.count).toBe(2);
    world.tick = 2;
    spawner.update(world);
    expect(world.enemies.count).toBe(3);
    expect(world.waves.cursor).toBe(3);
  });

  it('path -1 picks a path with the seeded RNG (deterministic per seed)', () => {
    const pick = (seed: number) => {
      const { world } = makeTestWorld({
        seed,
        schedule: Array.from({ length: 20 }, () => ({ tick: 0, enemy: GRUNT, path: -1 })),
      });
      new WaveSpawnerSystem().update(world);
      return world.enemies.items.map((e) => e.path).join('');
    };
    expect(pick(1)).toBe(pick(1));
    expect(pick(1)).not.toBe(pick(2));
    expect(new Set(pick(3).split(''))).toEqual(new Set(['0', '1']));
  });

  it('a full store refuses spawns without crashing', () => {
    const { world } = makeTestWorld({
      config: { capacity: { enemies: 1, towers: 1, projectiles: 1 } },
    });
    expect(spawnEnemy(world, GRUNT, 0)).toBeDefined();
    expect(spawnEnemy(world, GRUNT, 0)).toBeUndefined();
  });

  it('cleanup removes dead enemies and projectiles only (SIM-04 invariant 4)', () => {
    const { world } = makeTestWorld();
    const a = spawnEnemy(world, GRUNT, 0)!;
    const b = spawnEnemy(world, GRUNT, 0)!;
    const p = world.projectiles.add()!;
    b.alive = false;
    p.alive = false;
    new CleanupSystem().update(world);
    expect(world.enemies.items.map((e) => e.id)).toEqual([a.id]);
    expect(world.projectiles.count).toBe(0);
  });
});
