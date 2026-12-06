// Spec: SIM-07 §TowerFiringSystem. Cooldowns in ticks; ready towers are bucketed per AttackKind and each behavior
// fires its whole bucket in one call.
import { NO_ENTITY } from '../constants';
import { createAttackBehaviors } from '../combat/attack-behaviors';
import type { AttackBehavior } from '../combat/attack-behaviors';
import { ATTACK_KINDS } from '../content/types';
import type { AttackKind } from '../content/types';
import type { System } from '../ports/system';
import type { TowerRecord } from '../world/records';
import type { World } from '../world/world';
import { SystemIds } from './system-ids';

export class TowerFiringSystem implements System {
  readonly id = SystemIds.TowerFiring;
  readonly name = 'TowerFiring';
  private readonly behaviors: Record<AttackKind, AttackBehavior>;
  private readonly buckets: Record<AttackKind, TowerRecord[]> = {
    projectile: [],
    splash: [],
    pulse: [],
    hitscan: [],
  };
  private readonly counts: Record<AttackKind, number> = { projectile: 0, splash: 0, pulse: 0, hitscan: 0 };

  constructor(behaviors: Record<AttackKind, AttackBehavior> = createAttackBehaviors()) {
    this.behaviors = behaviors;
  }

  update(world: World): void {
    const towers = world.towers.items;
    const enemies = world.enemies;
    const types = world.content.towers;
    const { buckets, counts } = this;
    for (const kind of ATTACK_KINDS) counts[kind] = 0;

    for (let t = 0; t < towers.length; t++) {
      const tower = towers[t]!;
      if (tower.cooldownLeft > 0) tower.cooldownLeft--;
      if (tower.cooldownLeft > 0 || tower.targetId === NO_ENTITY) continue;
      const target = enemies.get(tower.targetId);
      if (!target || !target.alive) continue;
      const kind = types[tower.type]!.behavior;
      // BASELINE: buckets grow with push (amortized allocation).
      buckets[kind][counts[kind]++] = tower;
    }
    for (const kind of ATTACK_KINDS) {
      if (counts[kind] > 0) this.behaviors[kind].fire(world, buckets[kind], counts[kind]);
    }
  }
}
