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
