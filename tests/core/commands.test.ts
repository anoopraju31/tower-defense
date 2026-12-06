// Spec: APP-02 (commands), SIM-10 (costs, refunds).
import { describe, expect, it } from 'vitest';
import type { Command } from '../../src/core/ports/commands';
import type { GameEvent } from '../../src/core/ports/events';
import { makeTestSimulation } from '../helpers/fixtures';

const place = (tileX: number, tileY: number, towerType = 'rapid'): Command => ({
  type: 'PlaceTower',
  towerType,
  tileX,
  tileY,
});

function drain(events: { drain(fn: (e: GameEvent) => void): void }): GameEvent[] {
  const out: GameEvent[] = [];
  events.drain((e) => out.push(e));
  return out;
}

describe('APP-02 PlaceTower', () => {
  it('validates, queues, and applies at the next tick boundary (invariant 1)', () => {
    const { sim, world, events } = makeTestSimulation();
    expect(sim.submit(place(1, 1))).toEqual({ ok: true });
    expect(world.towers.count).toBe(0); // not applied until step
    sim.step();
    const tower = world.towers.items[0]!;
    expect([tower.tileX, tower.tileY, tower.x, tower.y, tower.tier, tower.invested]).toEqual([
      1, 1, 48, 48, 1, 50,
    ]);
    expect(world.towerAt[1 * world.map.width + 1]).toBe(tower.id);
    expect(world.economy.money).toBe(150);
    expect(drain(events)).toEqual([
      { type: 'TowerPlaced', tick: 0, towerId: tower.id, towerType: 'rapid', tileX: 1, tileY: 1, cost: 50 },
    ]);
  });

  it.each<[string, Command, string]>([
    ['unknown type', place(1, 1, 'laser'), 'unknown-tower-type'],
    ['out of bounds', place(12, 0), 'out-of-bounds'],
    ['negative tile', place(-1, 0), 'out-of-bounds'],
    ['fractional tile', place(1.5, 0), 'out-of-bounds'],
    ['path tile', place(3, 2), 'tile-not-buildable'],
    ['blocked tile', place(10, 6), 'tile-not-buildable'],
  ])('rejects %s', (_name, command, reason) => {
    const { sim, events } = makeTestSimulation();
    expect(sim.submit(command)).toEqual({ ok: false, reason });
    sim.step();
    expect(drain(events)).toEqual([]); // invariant 4: rejections emit nothing
  });

  it('rejects occupied tiles and insufficient funds', () => {
    const { sim } = makeTestSimulation({ config: { startingMoney: 120 } });
    sim.submit(place(1, 1));
    sim.step();
    expect(sim.submit(place(1, 1))).toEqual({ ok: false, reason: 'tile-occupied' });
    expect(sim.submit(place(2, 1))).toEqual({ ok: true });
    sim.step();
    expect(sim.submit(place(3, 1))).toEqual({ ok: false, reason: 'insufficient-funds' });
  });

  it('rejects when the tower store is full', () => {
    const { sim } = makeTestSimulation({ config: { capacity: { enemies: 10, towers: 1, projectiles: 10 } } });
    sim.submit(place(1, 1));
    sim.step();
    expect(sim.submit(place(2, 1))).toEqual({ ok: false, reason: 'tower-limit' });
  });

  it('re-validates at apply time: second placement on the same tile in one frame is dropped', () => {
    const { sim, world, events } = makeTestSimulation();
    expect(sim.submit(place(1, 1)).ok).toBe(true);
    expect(sim.submit(place(1, 1)).ok).toBe(true); // valid at submit time (tile still empty)
    sim.step();
    expect(world.towers.count).toBe(1);
    expect(world.economy.money).toBe(150);
    expect(drain(events).filter((e) => e.type === 'TowerPlaced')).toHaveLength(1);
    expect(sim.log).toHaveLength(1); // invariant 3: rejected commands are not logged
  });
});

describe('APP-02 UpgradeTower / SellTower / SetTargetingMode', () => {
  function withTower() {
    const ctx = makeTestSimulation({ config: { startingMoney: 1000 } });
    ctx.sim.submit(place(1, 1));
    ctx.sim.step();
    drain(ctx.events);
    return { ...ctx, tower: ctx.world.towers.items[0]! };
  }

  it('upgrades through tiers, charging tier cost, until max-tier', () => {
    const { sim, world, events, tower } = withTower();
    sim.submit({ type: 'UpgradeTower', towerId: tower.id });
    sim.step();
    expect([tower.tier, tower.damage, tower.range, tower.cooldownTicks, tower.invested]).toEqual([
      2, 3, 112, 8, 90,
    ]);
    expect(world.economy.money).toBe(1000 - 50 - 40);
    sim.submit({ type: 'UpgradeTower', towerId: tower.id });
    sim.step();
    expect(tower.tier).toBe(3);
    expect(sim.submit({ type: 'UpgradeTower', towerId: tower.id })).toEqual({
      ok: false,
      reason: 'max-tier',
    });
    expect(drain(events).map((e) => e.type)).toEqual(['TowerUpgraded', 'TowerUpgraded']);
  });

  it('upgrade with insufficient funds is rejected', () => {
    const { sim, world, tower } = withTower();
    world.economy.money = 39;
    expect(sim.submit({ type: 'UpgradeTower', towerId: tower.id })).toEqual({
      ok: false,
      reason: 'insufficient-funds',
    });
  });

  it('sells for floor(invested * 0.7), frees the tile, emits TowerSold', () => {
    const { sim, world, events, tower } = withTower();
    sim.submit({ type: 'UpgradeTower', towerId: tower.id }); // invested 90
    sim.submit({ type: 'SellTower', towerId: tower.id }); // FIFO: upgrade then sell
    sim.step();
    expect(world.economy.money).toBe(1000 - 90 + 63);
    expect(world.towers.count).toBe(0);
    expect(world.towerAt[1 * world.map.width + 1]).toBe(-1);
    expect(drain(events).at(-1)).toEqual({ type: 'TowerSold', tick: 1, towerId: tower.id, refund: 63 });
    expect(sim.submit(place(1, 1)).ok).toBe(true); // tile reusable
  });

  it('projectiles of a sold tower keep flying and can still hit', () => {
    const { sim, world, tower } = withTower();
    world.spawns.next = 0;
    const enemy = world.enemies.add()!;
    Object.assign(enemy, { x: tower.x + 40, y: tower.y, prevX: tower.x + 40, prevY: tower.y });
    Object.assign(enemy, { hp: 100, maxHp: 100, speed: 0, radius: 8, alive: true, path: 0, progress: 0 });
    const p = world.projectiles.add()!;
    Object.assign(p, { x: tower.x, y: tower.y, targetId: enemy.id, targetX: enemy.x, targetY: enemy.y });
    Object.assign(p, { damage: 7, speed: 600, alive: true });
    sim.submit({ type: 'SellTower', towerId: tower.id });
    for (let i = 0; i < 10; i++) sim.step();
    expect(enemy.hp).toBeLessThanOrEqual(93);
  });

  it('sets targeting mode', () => {
    const { sim, tower } = withTower();
    sim.submit({ type: 'SetTargetingMode', towerId: tower.id, mode: 'strongest' });
    sim.step();
    expect(tower.mode).toBe('strongest');
  });

  it.each<Command>([
    { type: 'UpgradeTower', towerId: 999 },
    { type: 'SellTower', towerId: 999 },
    { type: 'SetTargetingMode', towerId: 999, mode: 'last' },
  ])('rejects unknown tower ids (%o)', (command) => {
    const { sim } = withTower();
    expect(sim.submit(command)).toEqual({ ok: false, reason: 'unknown-tower' });
  });

  it('CallNextWave is rejected until waves exist (step 3.5)', () => {
    const { sim } = withTower();
    expect(sim.submit({ type: 'CallNextWave' })).toEqual({ ok: false, reason: 'no-more-waves' });
  });
});

describe('APP-02 queue and status', () => {
  it('applies in FIFO order and logs the effective tick (invariants 2, 3)', () => {
    const { sim } = makeTestSimulation({ config: { startingMoney: 1000 } });
    sim.step();
    sim.step();
    sim.submit(place(1, 1));
    sim.submit(place(2, 1));
    sim.step();
    sim.submit(place(3, 1));
    sim.step();
    expect(sim.log.map((l) => [l.tick, (l.command as { tileX: number }).tileX])).toEqual([
      [2, 1],
      [2, 2],
      [3, 3],
    ]);
  });

  it('rejects with queue-full beyond capacity', () => {
    const { sim } = makeTestSimulation();
    // The same valid tile passes validation every time because nothing is applied until the next step.
    const results = Array.from({ length: 300 }, () => sim.submit(place(1, 1)));
    expect(results.filter((r) => !r.ok && r.reason === 'queue-full').length).toBe(300 - 256);
  });

  it('rejects everything once the game is over', () => {
    const { sim, world } = makeTestSimulation();
    world.status = 'lost';
    expect(sim.submit(place(1, 1))).toEqual({ ok: false, reason: 'not-playing' });
  });
});
