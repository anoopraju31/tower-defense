// Spec: SIM-07 §TowerFiringSystem. Cooldowns in ticks; spawns one homing projectile per shot.
import { NO_ENTITY } from '../constants';
import type { System } from '../ports/system';
import type { World } from '../world/world';
import { SystemIds } from './system-ids';

export class TowerFiringSystem implements System {
  readonly id = SystemIds.TowerFiring;
  readonly name = 'TowerFiring';

  update(world: World): void {
    const towers = world.towers.items;
    const enemies = world.enemies;
    for (let t = 0; t < towers.length; t++) {
      const tower = towers[t]!;
      if (tower.cooldownLeft > 0) tower.cooldownLeft--;
      if (tower.cooldownLeft > 0 || tower.targetId === NO_ENTITY) continue;
      const target = enemies.get(tower.targetId);
      if (!target || !target.alive) continue;
      const p = world.projectiles.add();
      if (!p) continue; // store full: skip the shot, keep the tower ready (SIM-07)
      p.x = p.prevX = tower.x;
      p.y = p.prevY = tower.y;
      p.targetId = target.id;
      p.targetX = target.x;
      p.targetY = target.y;
      p.damage = tower.damage;
      p.speed = tower.projectileSpeed;
      p.alive = true;
      tower.cooldownLeft = tower.cooldownTicks;
    }
  }
}
