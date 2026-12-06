// Spec: DATA-01.
import { describe, expect, it } from 'vitest';
import type { RawContent } from '../../src/core/content/types';
import { buildContent, ContentValidationError, validateContent } from '../../src/core/content/validate';
import { GAME_CONTENT, loadGameContent } from '../../src/data/content';

const VALID: RawContent = {
  towers: [
    {
      id: 'gun',
      name: 'Gun',
      behavior: 'projectile',
      tiers: [{ cost: 10, damage: 1, range: 50, cooldownTicks: 5, projectileSpeed: 100 }],
    },
    {
      id: 'boom',
      name: 'Boom',
      behavior: 'splash',
      tiers: [
        { cost: 20, damage: 5, range: 80, cooldownTicks: 30, projectileSpeed: 200, splashRadius: 30 },
        {
          cost: 30,
          damage: 8,
          range: 90,
          cooldownTicks: 30,
          projectileSpeed: 200,
          splashRadius: 40,
          burn: { dps: 4, ticks: 60 },
        },
      ],
    },
    {
      id: 'ice',
      name: 'Ice',
      behavior: 'pulse',
      tiers: [{ cost: 15, damage: 1, range: 60, cooldownTicks: 40, slow: { factor: 0.4, ticks: 90 } }],
    },
  ],
  enemies: [
    {
      id: 'big',
      name: 'Big',
      hp: 50,
      speed: 20,
      radius: 12,
      reward: 5,
      score: 10,
      leakDamage: 2,
      armor: 3,
      split: { into: 'small', count: 2 },
    },
    { id: 'small', name: 'Small', hp: 5, speed: 40, radius: 5, reward: 1, score: 1, leakDamage: 1 },
  ],
};

// JSON-like mutable view of the raw content, for writing invalid variants.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- deliberately untyped test data
type Loose = any;

/** Deep copy with a mutation applied, as JSON-like data. */
function mutate(fn: (raw: Loose) => void): unknown {
  const copy = JSON.parse(JSON.stringify(VALID));
  fn(copy);
  return copy;
}

describe('DATA-01 content validation', () => {
  it('the shipped content is valid and loads', () => {
    expect(validateContent(GAME_CONTENT)).toEqual([]);
    expect(loadGameContent().towers.length).toBeGreaterThan(0);
  });

  it('resolves defaults and references', () => {
    const c = buildContent(VALID);
    expect(c.enemies[0]).toMatchObject({ armor: 3, slowResist: 0, splitInto: 1, splitCount: 2, boss: false });
    expect(c.enemies[1]).toMatchObject({ armor: 0, splitInto: -1, splitCount: 0 });
    expect(c.towers[1]!.tiers[1]).toMatchObject({
      splashRadius: 40,
      burnDps: 4,
      burnTicks: 60,
      slowFactor: 0,
    });
    expect(c.towers[2]!.tiers[0]).toMatchObject({
      projectileSpeed: 0,
      slowFactor: 0.4,
      slowTicks: 90,
      armorPiercing: false,
    });
    expect(c.towerIndex.get('ice')).toBe(2);
    expect(c.enemyIndex.get('small')).toBe(1);
  });

  it('resolved tables are frozen (invariant 8)', () => {
    const c = buildContent(VALID);
    expect(Object.isFrozen(c.enemies[0])).toBe(true);
    expect(Object.isFrozen(c.towers[0]!.tiers[0])).toBe(true);
  });

  const cases: Array<[string, (raw: Loose) => void, RegExp]> = [
    ['not an object', () => {}, /content: must be an object/],
    ['bad id', (r) => (r.towers[0].id = 'Gun!'), /towers\[0\].*\.id: must match/],
    ['duplicate id', (r) => (r.enemies[1].id = 'big'), /duplicate id "big"/],
    [
      'missing name',
      (r) => delete r.enemies[0].name,
      /enemies\[0\] \(big\)\.name: must be a non-empty string/,
    ],
    ['hp <= 0', (r) => (r.enemies[0].hp = 0), /enemies\[0\] \(big\)\.hp: must be a number > 0 \(got 0\)/],
    ['missing hp', (r) => delete r.enemies[1].hp, /enemies\[1\] \(small\)\.hp: must be a number > 0$/],
    ['NaN speed', (r) => (r.enemies[0].speed = 'fast'), /\.speed: must be a number > 0/],
    [
      'fractional reward',
      (r) => (r.enemies[0].reward = 1.5),
      /\.reward: must be an integer >= 0 \(got 1.5\)/,
    ],
    ['negative armor', (r) => (r.enemies[0].armor = -1), /\.armor: must be a number >= 0/],
    ['slowResist > 1', (r) => (r.enemies[0].slowResist = 1.2), /\.slowResist: must be a number in \[0, 1\]/],
    ['boss not boolean', (r) => (r.enemies[0].boss = 'yes'), /\.boss: must be a boolean/],
    [
      'unknown split target',
      (r) => (r.enemies[0].split.into = 'ghost'),
      /split\.into: unknown enemy "ghost"/,
    ],
    ['split count 0', (r) => (r.enemies[0].split.count = 0), /split\.count: must be an integer >= 1/],
    ['split cycle', (r) => (r.enemies[1].split = { into: 'big', count: 1 }), /split chain is cyclic/],
    ['self split', (r) => (r.enemies[1].split = { into: 'small', count: 1 }), /small -> small/],
    ['unknown behavior', (r) => (r.towers[0].behavior = 'laser'), /behavior: "laser" is not one of/],
    ['no tiers', (r) => (r.towers[0].tiers = []), /tiers: must be a non-empty array/],
    [
      'fractional cost',
      (r) => (r.towers[0].tiers[0].cost = 9.5),
      /tiers\[0\]\.cost: must be an integer >= 1/,
    ],
    ['cooldown 0', (r) => (r.towers[0].tiers[0].cooldownTicks = 0), /cooldownTicks: must be an integer >= 1/],
    [
      'projectile without speed',
      (r) => delete r.towers[0].tiers[0].projectileSpeed,
      /\(gun\)\.tiers\[0\]\.projectileSpeed/,
    ],
    [
      'splash without radius',
      (r) => delete r.towers[1].tiers[0].splashRadius,
      /\(boom\)\.tiers\[0\]\.splashRadius/,
    ],
    [
      'slow factor 1',
      (r) => (r.towers[2].tiers[0].slow.factor = 1),
      /slow\.factor: must be a number in \(0, 1\)/,
    ],
    ['burn ticks 0', (r) => (r.towers[1].tiers[1].burn.ticks = 0), /burn\.ticks: must be an integer >= 1/],
    ['empty enemy list', (r) => (r.enemies = []), /^enemies: must be a non-empty array/],
  ];

  it.each(cases)('rejects: %s', (_name, fn, pattern) => {
    const raw = _name === 'not an object' ? 42 : mutate(fn);
    const problems = validateContent(raw);
    expect(
      problems.some((p) => pattern.test(p)),
      problems.join('\n'),
    ).toBe(true);
  });

  it('pulse and hitscan towers do not need projectileSpeed', () => {
    expect(validateContent(VALID)).toEqual([]);
  });

  it('reports every problem at once and buildContent throws them all (invariant 1)', () => {
    const raw = mutate((r) => {
      r.enemies[0].hp = -1;
      r.towers[0].tiers[0].cost = 0;
      r.towers[1].behavior = 'nope';
    }) as RawContent;
    expect(validateContent(raw)).toHaveLength(3);
    try {
      buildContent(raw);
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ContentValidationError);
      expect((error as ContentValidationError).problems).toHaveLength(3);
      expect((error as Error).message).toContain('3 problem(s)');
    }
  });

  it('ignores unknown extra fields (forward compatible)', () => {
    expect(validateContent(mutate((r) => (r.enemies[0].flying = true)))).toEqual([]);
  });
});
