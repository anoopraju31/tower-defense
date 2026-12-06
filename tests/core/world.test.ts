// Spec: SIM-02 §World, APP-02 §Events (EventQueue).
import { describe, expect, it } from 'vitest';
import { EventQueue } from '../../src/core/world/event-queue';
import { createWorld, DEFAULT_WORLD_CONFIG } from '../../src/core/world/world';
import type { GameEvent } from '../../src/core/ports/events';
import { makeTestWorld } from '../helpers/fixtures';

describe('SIM-02 world', () => {
  it('starts with economy from config, empty stores, tick 0, playing', () => {
    const { world } = makeTestWorld();
    expect(world.tick).toBe(0);
    expect(world.status).toBe('playing');
    expect(world.economy).toEqual({
      money: DEFAULT_WORLD_CONFIG.startingMoney,
      health: DEFAULT_WORLD_CONFIG.startingHealth,
      score: 0,
    });
    expect(world.enemies.count + world.towers.count + world.projectiles.count).toBe(0);
    expect(world.enemies.layout).toBe('objects');
  });

  it('towerAt covers every tile and starts empty (invariant 5)', () => {
    const { world } = makeTestWorld();
    expect(world.towerAt.length).toBe(world.map.width * world.map.height);
    expect(world.towerAt.every((id) => id === -1)).toBe(true);
  });

  it('uses store capacities from config', () => {
    const base = makeTestWorld().world;
    const world = createWorld({
      map: base.map,
      content: base.content,
      spatial: base.spatial,
      rng: base.rng,
      events: base.events,
      config: { ...DEFAULT_WORLD_CONFIG, capacity: { enemies: 3, towers: 2, projectiles: 1 } },
    });
    expect([world.enemies.capacity, world.towers.capacity, world.projectiles.capacity]).toEqual([3, 2, 1]);
  });
});

describe('APP-02 EventQueue', () => {
  it('drains in emission order and empties', () => {
    const queue = new EventQueue();
    const a: GameEvent = { type: 'WaveCleared', tick: 1, wave: 1 };
    const b: GameEvent = { type: 'WaveCleared', tick: 2, wave: 2 };
    queue.emit(a);
    queue.emit(b);
    const seen: GameEvent[] = [];
    queue.drain((e) => seen.push(e));
    expect(seen).toEqual([a, b]);
    expect(queue.size).toBe(0);
  });

  it('events emitted during drain are kept for the next drain', () => {
    const queue = new EventQueue();
    queue.emit({ type: 'WaveCleared', tick: 1, wave: 1 });
    queue.drain(() => queue.emit({ type: 'WaveCleared', tick: 2, wave: 2 }));
    expect(queue.size).toBe(1);
  });
});
