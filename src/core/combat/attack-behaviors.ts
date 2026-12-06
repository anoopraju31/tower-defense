// Spec: SIM-07 §TowerFiringSystem. One behavior per AttackKind, each called once per tick with its whole batch of
// ready towers (abstraction at batch level; no per-tower virtual dispatch).
import type { AttackKind } from '../content/types';
import type { TowerRecord } from '../world/records';
import { damageEnemy } from '../world/damage';
import { applyTierEffects } from '../world/effects';
import type { World } from '../world/world';
import { AreaQuery } from './area-query';

export interface AttackBehavior {
  readonly kind: AttackKind;
  /**
   * Fires every tower in `ready[0..count)`. All have this kind, `cooldownLeft === 0`, and a living target.
   * Must set `cooldownLeft`, `firedTick`, `shotX/Y` for each tower that actually fired.
   */
  fire(world: World, ready: readonly TowerRecord[], count: number): void;
}

function markFired(world: World, tower: TowerRecord, x: number, y: number): void {
  tower.cooldownLeft = tower.cooldownTicks;
  tower.firedTick = world.tick;
  tower.shotX = x;
  tower.shotY = y;
}

/** `projectile` and `splash`: launch a homing projectile; impact rules live in ProjectileSystem. */
export class ProjectileAttack implements AttackBehavior {
  constructor(readonly kind: 'projectile' | 'splash') {}

  fire(world: World, ready: readonly TowerRecord[], count: number): void {
    const enemies = world.enemies;
    for (let i = 0; i < count; i++) {
      const tower = ready[i]!;
      const target = enemies.get(tower.targetId)!;
      const p = world.projectiles.add();
      if (!p) continue; // store full: skip the shot, keep the tower ready (SIM-07)
      p.x = p.prevX = tower.x;
      p.y = p.prevY = tower.y;
      p.targetId = target.id;
      p.targetX = target.x;
      p.targetY = target.y;
      p.damage = tower.damage;
      p.speed = tower.projectileSpeed;
      p.towerType = tower.type;
      p.tier = tower.tier;
      p.alive = true;
      markFired(world, tower, target.x, target.y);
    }
  }
}

/** `pulse`: damages every enemy within range at once. */
export class PulseAttack implements AttackBehavior {
  readonly kind = 'pulse';
  private readonly area = new AreaQuery();

  fire(world: World, ready: readonly TowerRecord[], count: number): void {
    const enemies = world.enemies;
    const towers = world.content.towers;
    for (let i = 0; i < count; i++) {
      const tower = ready[i]!;
      const tier = towers[tower.type]!.tiers[tower.tier - 1]!;
      const n = this.area.query(world, tower.x, tower.y, tower.range);
      const ids = this.area.ids;
      for (let j = 0; j < n; j++) {
        const e = enemies.get(ids[j]!);
        if (!e || !e.alive) continue;
        damageEnemy(world, e, tower.damage);
        applyTierEffects(e, tier); // no-op if the hit killed it
      }
      markFired(world, tower, tower.x, tower.y);
    }
  }
}

/** `hitscan`: instant hit on the target; armor piercing when the tier says so. */
export class HitscanAttack implements AttackBehavior {
  readonly kind = 'hitscan';

  fire(world: World, ready: readonly TowerRecord[], count: number): void {
    const enemies = world.enemies;
    const towers = world.content.towers;
    for (let i = 0; i < count; i++) {
      const tower = ready[i]!;
      const target = enemies.get(tower.targetId)!;
      // A pulse earlier this tick may have killed the target: keep the shot (tower stays ready).
      if (!target.alive) continue;
      const tier = towers[tower.type]!.tiers[tower.tier - 1]!;
      markFired(world, tower, target.x, target.y);
      damageEnemy(world, target, tower.damage, tier.armorPiercing);
      applyTierEffects(target, tier);
    }
  }
}

export function createAttackBehaviors(): Record<AttackKind, AttackBehavior> {
  return {
    projectile: new ProjectileAttack('projectile'),
    splash: new ProjectileAttack('splash'),
    pulse: new PulseAttack(),
    hitscan: new HitscanAttack(),
  };
}
