// Spec: SIM-07 §Damage (armor, split), DATA-03.
import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../../src/core/ports/events';
import { damageEnemy, effectiveDamage, SPLIT_SPACING } from '../../src/core/world/damage';
import { spawnEnemy, spawnEnemyAt } from '../../src/core/world/spawn';
import { ARMORED, GRUNT, makeTestWorld, RUNNER, SPLITTER } from '../helpers/fixtures';

describe('SIM-07 armor', () => {
  it('subtracts armor per hit, never below 25% of the hit; piercing ignores armor', () => {
    expect(effectiveDamage(10, 4, false)).toBe(6);
    expect(effectiveDamage(4, 4, false)).toBe(1); // 25% floor
    expect(effectiveDamage(2, 10, false)).toBe(0.5);
    expect(effectiveDamage(10, 4, true)).toBe(10);
    expect(effectiveDamage(10, 0, false)).toBe(10);
  });

  it('applies to damageEnemy', () => {
    const { world } = makeTestWorld();
    const e = spawnEnemy(world, ARMORED, 0)!;
    damageEnemy(world, e, 10);
    expect(e.hp).toBe(44);
    damageEnemy(world, e, 10, true);
    expect(e.hp).toBe(34);
  });
});

describe('SIM-07 spawn scaling', () => {
  it('hpScale multiplies hp; traits copied from the type; wave recorded', () => {
    const { world } = makeTestWorld();
    const e = spawnEnemy(world, ARMORED, 1, 2.5, 7)!;
    expect([e.hp, e.maxHp, e.armor, e.wave]).toEqual([125, 125, 4, 7]);
  });
});

describe('SIM-07 split', () => {
  it('on kill spawns children behind the parent on its path, with its wave and hp scale, once', () => {
    const { world, events } = makeTestWorld();
    const parent = spawnEnemyAt(world, SPLITTER, 0, 100, 2, 3)!;
    const money = world.economy.money;
    damageEnemy(world, parent, 1000);
    damageEnemy(world, parent, 1000); // already dead: nothing
    const children = world.enemies.items.filter((e) => e.alive);
    expect(children.map((c) => [c.type, c.path, c.progress, c.wave, c.maxHp])).toEqual([
      [RUNNER, 0, 100, 3, 8],
      [RUNNER, 0, 100 - SPLIT_SPACING, 3, 8],
    ]);
    expect(world.economy.money).toBe(money + 6); // parent's reward only
    const kills: GameEvent[] = [];
    events.drain((e) => kills.push(e));
    expect(kills.filter((e) => e.type === 'EnemyKilled')).toHaveLength(1);
  });

  it('children near the path start clamp to progress 0', () => {
    const { world } = makeTestWorld();
    const parent = spawnEnemyAt(world, SPLITTER, 1, 3, 1, 0)!;
    damageEnemy(world, parent, 1000);
    expect(world.enemies.items.filter((e) => e.alive).map((c) => c.progress)).toEqual([3, 0]);
  });

  it('a full store skips children without crashing', () => {
    const { world } = makeTestWorld({ config: { capacity: { enemies: 2, towers: 10, projectiles: 10 } } });
    const parent = spawnEnemy(world, SPLITTER, 0)!;
    spawnEnemy(world, GRUNT, 0);
    damageEnemy(world, parent, 1000);
    expect(world.enemies.count).toBe(2); // parent slot still occupied until Cleanup
  });
});
