// Spec: DATA-02 (towers), DATA-03 (enemies, added in 3.3). Rules on the shipped catalog.
import { describe, expect, it } from 'vitest';
import { loadGameContent } from '../../src/data/content';

const content = loadGameContent();

describe('DATA-02 tower catalog', () => {
  it('has >= 3 tower types, each with a distinct behavior (F3)', () => {
    expect(content.towers.length).toBeGreaterThanOrEqual(3);
    const behaviors = content.towers.map((t) => t.behavior);
    expect(new Set(behaviors).size).toBe(behaviors.length);
  });

  it.each(content.towers.map((t) => [t.id, t] as const))(
    '%s: 3 tiers; upgrades never reduce damage or range',
    (_id, t) => {
      expect(t.tiers).toHaveLength(3);
      for (let i = 1; i < t.tiers.length; i++) {
        expect(t.tiers[i]!.damage).toBeGreaterThanOrEqual(t.tiers[i - 1]!.damage);
        expect(t.tiers[i]!.range).toBeGreaterThanOrEqual(t.tiers[i - 1]!.range);
      }
    },
  );

  it('exactly one type is armor piercing, exactly one slows, at least one burns', () => {
    const typesWhere = (pred: (tier: (typeof content.towers)[number]['tiers'][number]) => boolean) =>
      content.towers.filter((t) => t.tiers.some(pred)).map((t) => t.id);
    expect(typesWhere((tier) => tier.armorPiercing)).toHaveLength(1);
    expect(typesWhere((tier) => tier.slowFactor > 0)).toHaveLength(1);
    expect(typesWhere((tier) => tier.burnDps > 0).length).toBeGreaterThanOrEqual(1);
  });
});

describe('DATA-03 enemy catalog', () => {
  const enemies = content.enemies;
  const traits = (e: (typeof enemies)[number]) =>
    [
      e.speed >= 70 ? 'fast' : e.speed <= 30 ? 'slow' : 'mid',
      e.armor > 0,
      e.splitInto >= 0,
      e.slowResist > 0,
      e.boss,
    ].join();

  it('has >= 4 enemy types with distinct trait sets (F4)', () => {
    expect(enemies.length).toBeGreaterThanOrEqual(4);
    // Swarmer and runner are both fast and plain; they differ by size and numbers, so compare with hp band too.
    const keys = enemies.map((e) => `${traits(e)},${e.hp < 15 ? 'tiny' : 'normal'}`);
    expect(new Set(keys).size).toBe(enemies.length);
  });

  it('exactly one boss, with the highest hp and leak damage', () => {
    const bosses = enemies.filter((e) => e.boss);
    expect(bosses).toHaveLength(1);
    expect(bosses[0]!.hp).toBe(Math.max(...enemies.map((e) => e.hp)));
    expect(bosses[0]!.leakDamage).toBe(Math.max(...enemies.map((e) => e.leakDamage)));
  });

  it('split children are smaller than their parent', () => {
    for (const parent of enemies.filter((e) => e.splitInto >= 0)) {
      const child = enemies[parent.splitInto]!;
      expect(child.hp).toBeLessThan(parent.hp);
      expect(child.radius).toBeLessThan(parent.radius);
    }
  });
});
