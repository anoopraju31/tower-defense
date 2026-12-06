// Spec: SIM-08.
import { describe, expect, it } from 'vitest';
import { SIM_DT } from '../../src/core/constants';
import { EnemyMovementSystem } from '../../src/core/systems/enemy-movement';
import { StatusEffectsSystem } from '../../src/core/systems/status-effects';
import { applyBurn, applySlow, applyTierEffects, MAX_BURN_STACKS } from '../../src/core/world/effects';
import { spawnEnemy } from '../../src/core/world/spawn';
import { ARMORED, GRUNT, makeTestSimulation, makeTestWorld, SPLITTER } from '../helpers/fixtures';

function setup(type = GRUNT) {
  const { world, events } = makeTestWorld();
  const e = spawnEnemy(world, type, 0)!;
  const effects = new StatusEffectsSystem();
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) effects.update(world, SIM_DT);
  };
  return { world, events, e, tick };
}

describe('SIM-08 slow', () => {
  it('does not stack: strongest factor wins, duration is the longer one', () => {
    const { e } = setup();
    applySlow(e, 0.5, 30);
    applySlow(e, 0.3, 60); // weaker but longer
    expect([e.slow, e.slowTicks]).toEqual([0.5, 60]);
    applySlow(e, 0.7, 10); // stronger, shorter
    expect([e.slow, e.slowTicks]).toEqual([0.7, 60]);
  });

  it('slowResist scales the factor; resist 1 means no slow', () => {
    const { e } = setup();
    e.slowResist = 0.6;
    applySlow(e, 0.5, 30);
    expect(e.slow).toBeCloseTo(0.2);
    e.slow = 0;
    e.slowTicks = 0;
    e.slowResist = 1;
    applySlow(e, 0.5, 30);
    expect([e.slow, e.slowTicks]).toEqual([0, 0]);
  });

  it('movement uses speed x (1 - slow); slow wears off after its ticks (invariants 1, 3)', () => {
    const { world, e, tick } = setup();
    const movement = new EnemyMovementSystem();
    applySlow(e, 0.5, 3);
    movement.update(world, SIM_DT);
    expect(e.progress).toBeCloseTo(0.5); // grunt: 60 u/s => 1 unit per tick at full speed
    tick(3);
    expect([e.slow, e.slowTicks]).toEqual([0, 0]);
    movement.update(world, SIM_DT);
    expect(e.progress).toBeCloseTo(1.5);
  });
});

describe('SIM-08 burn', () => {
  it('stacks up to MAX_BURN_STACKS, keeps the strongest dps per stack and the longest duration', () => {
    const { e } = setup();
    applyBurn(e, 4, 60);
    applyBurn(e, 2, 120);
    expect([e.burnStacks, e.burnDps, e.burnTicks]).toEqual([2, 4, 120]);
    for (let i = 0; i < 5; i++) applyBurn(e, 1, 10);
    expect(e.burnStacks).toBe(MAX_BURN_STACKS);
  });

  it('deals stacks x dps per second, ignoring armor, then clears (invariant 3)', () => {
    const { e, tick } = setup(ARMORED); // 50 hp, armor 4
    applyBurn(e, 6, 60);
    applyBurn(e, 6, 60);
    tick(30); // half a second at 12 dps
    expect(e.hp).toBeCloseTo(50 - 6);
    tick(30);
    expect(e.hp).toBeCloseTo(50 - 12);
    expect([e.burnStacks, e.burnDps, e.burnTicks]).toEqual([0, 0, 0]);
    tick(10);
    expect(e.hp).toBeCloseTo(38);
  });

  it('a burn kill pays reward once and splits like any kill (invariant 4)', () => {
    const { world, e, tick } = setup(SPLITTER);
    e.hp = 0.1;
    applyBurn(e, 60, 10);
    const money = world.economy.money;
    tick(10);
    expect(e.alive).toBe(false);
    expect(world.economy.money).toBe(money + e.reward);
    expect(world.enemies.items.filter((c) => c.alive)).toHaveLength(2);
  });

  it('effects never apply to dead enemies (invariant 5)', () => {
    const { e } = setup();
    e.alive = false;
    applySlow(e, 0.5, 30);
    applyBurn(e, 5, 30);
    expect([e.slow, e.burnStacks]).toEqual([0, 0]);
  });
});

describe('SIM-08 integration', () => {
  it('tier effects: only the ones the tier has', () => {
    const { world, e } = setup();
    const ice = world.content.towers[world.content.towerIndex.get('ice')!]!.tiers[0]!;
    applyTierEffects(e, ice);
    expect([e.slow, e.slowTicks, e.burnStacks]).toEqual([0.5, 30, 0]);
  });

  it('a pulse tower in the full pipeline slows enemies on the path', () => {
    const { sim, world } = makeTestSimulation({
      config: { startingMoney: 1000 },
      schedule: [{ tick: 0, enemy: GRUNT, path: 0 }],
    });
    sim.submit({ type: 'PlaceTower', towerType: 'ice', tileX: 2, tileY: 3 });
    let slowedTicks = 0;
    for (let i = 0; i < 200; i++) {
      sim.step();
      const e = world.enemies.items[0];
      if (e && e.slow > 0) slowedTicks++;
    }
    expect(slowedTicks).toBeGreaterThan(0);
  });
});
