// Spec: SIM-07 §TowerFiringSystem (AttackBehaviors), DATA-02.
import { describe, expect, it } from 'vitest';
import type { AttackBehavior } from '../../src/core/combat/attack-behaviors';
import { createAttackBehaviors } from '../../src/core/combat/attack-behaviors';
import type { AttackKind } from '../../src/core/content/types';
import { ProjectileSystem } from '../../src/core/systems/projectile-system';
import { SpatialIndexRebuildSystem } from '../../src/core/systems/spatial-index-rebuild';
import { TowerFiringSystem } from '../../src/core/systems/tower-firing';
import { TowerTargetingSystem } from '../../src/core/systems/tower-targeting';
import type { EnemyRecord } from '../../src/core/world/records';
import { spawnEnemy } from '../../src/core/world/spawn';
import { createTower } from '../../src/core/world/towers';
import type { World } from '../../src/core/world/world';
import { BOOM, ICE, makeTestWorld, RAIL, RAPID } from '../helpers/fixtures';

const DT = 1 / 60;
const TANK = 2;

function setup() {
  const { world, events } = makeTestWorld({ config: { startingMoney: 1000 } });
  const rebuild = new SpatialIndexRebuildSystem();
  const targeting = new TowerTargetingSystem();
  const firing = new TowerFiringSystem();
  const projectiles = new ProjectileSystem();
  /** Combat part of the pipeline only (enemies stay where tests put them). */
  const tick = () => {
    rebuild.update(world);
    targeting.update(world);
    firing.update(world);
    projectiles.update(world, DT);
    world.tick++;
  };
  return { world, events, tick };
}

function enemyAt(world: World, x: number, y: number, type = TANK): EnemyRecord {
  const e = spawnEnemy(world, type, 0)!;
  e.x = e.prevX = x;
  e.y = e.prevY = y;
  return e;
}

describe('SIM-07 splash', () => {
  it('damages the direct target and every other enemy within splashRadius of the impact, once each', () => {
    const { world, tick } = setup();
    const t = createTower(world, BOOM, 3, 3)!; // center (112, 112)
    const target = enemyAt(world, 170, 112);
    const near = enemyAt(world, 170, 140); // 28 from the target
    const far = enemyAt(world, 170, 170); // 58 from the target
    tick(); // fire
    for (let i = 0; i < 30 && world.projectiles.items.some((p) => p.alive); i++) tick();
    expect(t.firedTick).toBe(0);
    expect(target.hp).toBe(target.maxHp - 3);
    expect(near.hp).toBe(near.maxHp - 3);
    expect(far.hp).toBe(far.maxHp);
  });

  it('explodes at the last known point when the target dies in flight', () => {
    const { world, tick } = setup();
    createTower(world, BOOM, 3, 3);
    const target = enemyAt(world, 190, 112);
    const bystander = enemyAt(world, 195, 125);
    tick(); // fire
    target.alive = false; // killed by something else
    target.hp = 0;
    for (let i = 0; i < 30; i++) tick();
    expect(bystander.hp).toBe(bystander.maxHp - 3);
  });
});

describe('SIM-07 pulse', () => {
  it('hits every alive enemy in range at once, no projectile, then waits for the cooldown', () => {
    const { world, tick } = setup();
    const t = createTower(world, ICE, 3, 3)!; // range 64
    const a = enemyAt(world, 112 + 30, 112);
    const b = enemyAt(world, 112, 112 - 60);
    const out = enemyAt(world, 112 + 70, 112);
    tick();
    expect(world.projectiles.count).toBe(0);
    expect([a.hp, b.hp, out.hp]).toEqual([a.maxHp - 2, b.maxHp - 2, out.maxHp]);
    expect([t.firedTick, t.shotX, t.shotY, t.cooldownLeft]).toEqual([0, t.x, t.y, 20]);
    for (let i = 0; i < 19; i++) tick();
    expect(a.hp).toBe(a.maxHp - 2);
    tick();
    expect(a.hp).toBe(a.maxHp - 4);
  });
});

describe('SIM-07 hitscan', () => {
  it('damages the target on the firing tick, without a projectile, recording the shot', () => {
    const { world, tick } = setup();
    const t = createTower(world, RAIL, 3, 3)!;
    const e = enemyAt(world, 250, 112);
    tick();
    expect(e.hp).toBe(e.maxHp - 7);
    expect(world.projectiles.count).toBe(0);
    expect([t.firedTick, t.shotX, t.shotY]).toEqual([0, 250, 112]);
  });

  it('a target killed by a pulse earlier in the same tick is not shot; the tower stays ready', () => {
    const { world, tick } = setup();
    createTower(world, ICE, 3, 3);
    const rail = createTower(world, RAIL, 4, 3)!;
    const weak = enemyAt(world, 130, 112, 1); // runner, 4 hp... set to die to the 2-damage pulse
    weak.hp = 2;
    tick();
    expect(weak.alive).toBe(false);
    expect(rail.firedTick).toBe(-1);
    expect(rail.cooldownLeft).toBe(0);
  });
});

describe('SIM-07 batch dispatch', () => {
  it('each behavior is called once per tick with all its ready towers (no per-tower dispatch)', () => {
    const { world } = setup();
    const calls: Array<[AttackKind, number[]]> = [];
    const real = createAttackBehaviors();
    const spy = Object.fromEntries(
      (Object.keys(real) as AttackKind[]).map((kind): [AttackKind, AttackBehavior] => [
        kind,
        {
          kind,
          fire(w, ready, count) {
            calls.push([kind, ready.slice(0, count).map((t) => t.id)]);
            real[kind].fire(w, ready, count);
          },
        },
      ]),
    ) as Record<AttackKind, AttackBehavior>;
    const firing = new TowerFiringSystem(spy);
    const r1 = createTower(world, RAPID, 3, 3)!;
    const r2 = createTower(world, RAPID, 4, 3)!;
    const i1 = createTower(world, ICE, 5, 3)!;
    const e = enemyAt(world, 140, 130);
    for (const t of [r1, r2, i1]) t.targetId = e.id;
    firing.update(world);
    expect(calls).toEqual([
      ['projectile', [r1.id, r2.id]],
      ['pulse', [i1.id]],
    ]);
    calls.length = 0;
    firing.update(world); // all cooling down
    expect(calls).toEqual([]);
  });
});
