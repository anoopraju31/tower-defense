// Spec: SIM-07 (firing, projectiles, damage, kills), SIM-10 (reward, score).
import { describe, expect, it } from 'vitest';
import { SIM_DT } from '../../src/core/constants';
import type { GameEvent } from '../../src/core/ports/events';
import { ProjectileSystem } from '../../src/core/systems/projectile-system';
import { TowerFiringSystem } from '../../src/core/systems/tower-firing';
import { damageEnemy } from '../../src/core/world/damage';
import { spawnEnemy } from '../../src/core/world/spawn';
import { createTower } from '../../src/core/world/towers';
import { makeTestSimulation, makeTestWorld } from '../helpers/fixtures';

function drain(events: { drain(fn: (e: GameEvent) => void): void }): GameEvent[] {
  const out: GameEvent[] = [];
  events.drain((e) => out.push(e));
  return out;
}

describe('SIM-07 damage and kills', () => {
  it('kills once: reward, score, event (invariant 1)', () => {
    const { world, events } = makeTestWorld();
    const e = spawnEnemy(world, 0, 0)!; // hp 10, reward 5, score 10
    const money = world.economy.money;
    damageEnemy(world, e, 4);
    expect([e.hp, e.alive]).toEqual([6, true]);
    damageEnemy(world, e, 50);
    damageEnemy(world, e, 50);
    expect(e.alive).toBe(false);
    expect(world.economy.money).toBe(money + 5);
    expect(world.economy.score).toBe(10);
    const killed = drain(events).filter((ev) => ev.type === 'EnemyKilled');
    expect(killed).toEqual([
      { type: 'EnemyKilled', tick: 0, enemyId: e.id, enemyType: 'grunt', reward: 5, x: e.x, y: e.y },
    ]);
  });
});

describe('SIM-07 tower firing', () => {
  it('fires at most once per cooldownTicks while a target exists (invariant 3)', () => {
    const { world } = makeTestWorld();
    const tower = createTower(world, 0, 3, 3)!; // cooldown 10 ticks
    const e = spawnEnemy(world, 2, 0)!;
    tower.targetId = e.id;
    const firing = new TowerFiringSystem();
    const shotTicks: number[] = [];
    for (let tick = 0; tick < 35; tick++) {
      const before = world.projectiles.count;
      firing.update(world);
      if (world.projectiles.count > before) shotTicks.push(tick);
    }
    expect(shotTicks).toEqual([0, 10, 20, 30]);
  });

  it('spawns the projectile at the tower aimed at the target, with tower stats', () => {
    const { world } = makeTestWorld();
    const tower = createTower(world, 0, 3, 3)!;
    const e = spawnEnemy(world, 0, 0)!;
    tower.targetId = e.id;
    new TowerFiringSystem().update(world);
    const p = world.projectiles.items[0]!;
    expect([p.x, p.y, p.prevX, p.prevY]).toEqual([tower.x, tower.y, tower.x, tower.y]);
    expect([p.targetId, p.targetX, p.targetY, p.damage, p.speed]).toEqual([e.id, e.x, e.y, 2, 600]);
  });

  it('does not fire without a living target', () => {
    const { world } = makeTestWorld();
    const tower = createTower(world, 0, 3, 3)!;
    const firing = new TowerFiringSystem();
    firing.update(world);
    const e = spawnEnemy(world, 0, 0)!;
    e.alive = false;
    tower.targetId = e.id;
    firing.update(world);
    expect(world.projectiles.count).toBe(0);
  });

  it('a full projectile store skips the shot and keeps the tower ready', () => {
    const { world } = makeTestWorld({ config: { capacity: { enemies: 10, towers: 10, projectiles: 0 } } });
    const tower = createTower(world, 0, 3, 3)!;
    tower.targetId = spawnEnemy(world, 0, 0)!.id;
    new TowerFiringSystem().update(world);
    expect(world.projectiles.count).toBe(0);
    expect(tower.cooldownLeft).toBe(0);
  });
});

describe('SIM-07 projectiles', () => {
  function fireAt(world: ReturnType<typeof makeTestWorld>['world'], targetId: number, x: number, y: number) {
    const p = world.projectiles.add()!;
    Object.assign(p, { x, y, prevX: x, prevY: y, targetId, damage: 3, speed: 120, alive: true });
    const t = world.enemies.get(targetId);
    p.targetX = t ? t.x : x;
    p.targetY = t ? t.y : y;
    return p;
  }

  it('homes toward a moving target at speed * dt per tick', () => {
    const { world } = makeTestWorld();
    const e = spawnEnemy(world, 0, 0)!;
    const p = fireAt(world, e.id, e.x + 100, e.y);
    e.x += 10; // target moved: projectile aims at the new position
    new ProjectileSystem().update(world, SIM_DT);
    expect(p.prevX).toBe(e.x - 10 + 100);
    expect(p.x).toBeCloseTo(e.x - 10 + 100 - 2, 9);
    expect(p.targetX).toBe(e.x);
  });

  it('hits its target on contact: damage once, projectile consumed (invariant 2)', () => {
    const { world } = makeTestWorld();
    const e = spawnEnemy(world, 2, 0)!; // tank hp 100
    const p = fireAt(world, e.id, e.x + 1, e.y);
    new ProjectileSystem().update(world, SIM_DT);
    expect(e.hp).toBe(97);
    expect(p.alive).toBe(false);
  });

  it('never damages enemies other than its own target, even when overlapping them (invariant 2)', () => {
    const { world } = makeTestWorld();
    const bystander = spawnEnemy(world, 2, 0)!;
    const target = spawnEnemy(world, 2, 1)!;
    const p = fireAt(world, target.id, bystander.x, bystander.y);
    new ProjectileSystem().update(world, SIM_DT);
    expect(bystander.hp).toBe(100);
    expect(p.alive).toBe(true);
  });

  it('flies to the last known point of a dead target and expires without damage', () => {
    const { world } = makeTestWorld();
    const e = spawnEnemy(world, 0, 0)!;
    const p = fireAt(world, e.id, e.x + 30, e.y);
    e.alive = false;
    const system = new ProjectileSystem();
    system.update(world, SIM_DT); // 28 units left
    expect(p.alive).toBe(true);
    for (let i = 0; i < 20 && p.alive; i++) system.update(world, SIM_DT);
    expect(p.alive).toBe(false);
    expect([p.x, p.y]).toEqual([e.x, e.y]);
    expect(world.economy.score).toBe(0);
  });

  it('two projectiles on the same tick: the first kills, the second does not double-count', () => {
    const { world } = makeTestWorld();
    const e = spawnEnemy(world, 1, 0)!; // runner hp 4
    fireAt(world, e.id, e.x, e.y).damage = 10;
    const second = fireAt(world, e.id, e.x, e.y);
    second.damage = 10;
    new ProjectileSystem().update(world, SIM_DT);
    expect(world.economy.score).toBe(6);
    expect(second.alive).toBe(false); // already at the last known point of a dead target
  });
});

describe('SIM-07 full pipeline', () => {
  it('a tower kills enemies walking past it; rewards and score are paid', () => {
    const { sim, world, events } = makeTestSimulation({
      schedule: [
        { tick: 0, enemy: 0, path: 0 },
        { tick: 30, enemy: 0, path: 0 },
      ],
    });
    createTower(world, 0, 3, 3);
    const money = world.economy.money;
    for (let i = 0; i < 600; i++) sim.step();
    const types = drain(events).map((e) => e.type);
    expect(types.filter((t) => t === 'EnemyKilled')).toHaveLength(2);
    expect(world.economy.money).toBe(money + 10); // the single test wave has clearBonus 0
    expect(world.economy.score).toBe(20 + 25); // two kills + clearing wave 1 (SIM-10)
    expect(types).toContain('GameWon');
    expect(world.economy.health).toBe(world.config.startingHealth);
    expect(world.enemies.count).toBe(0);
    expect(world.projectiles.count).toBe(0);
  });

  it('without towers, enemies leak and the game is lost', () => {
    const { sim, world } = makeTestSimulation({
      config: { startingHealth: 2 },
      schedule: [
        { tick: 0, enemy: 0, path: 1 },
        { tick: 0, enemy: 0, path: 1 },
      ],
    });
    for (let i = 0; i < 600; i++) sim.step();
    expect(world.status).toBe('lost');
    expect(world.economy.health).toBe(0);
  });
});
