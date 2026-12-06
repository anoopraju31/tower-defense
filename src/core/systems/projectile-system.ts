// Spec: SIM-07 §ProjectileSystem: homing movement, collision, impact (single target or splash).
import { AreaQuery } from '../combat/area-query';
import { PROJECTILE_RADIUS } from '../constants';
import type { System } from '../ports/system';
import type { TowerTier } from '../content/types';
import { damageEnemy } from '../world/damage';
import { applyTierEffects } from '../world/effects';
import type { ProjectileRecord } from '../world/records';
import type { World } from '../world/world';
import { SystemIds } from './system-ids';

export class ProjectileSystem implements System {
  readonly id = SystemIds.ProjectileMovement;
  readonly name = 'ProjectileMovement';
  private readonly area = new AreaQuery();

  update(world: World, dt: number): void {
    const projectiles = world.projectiles.items;
    const enemyStore = world.enemies;
    const enemies = enemyStore.items;
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i]!;
      if (!p.alive) continue;
      p.prevX = p.x;
      p.prevY = p.y;

      // 1. Homing: refresh the aim point from a living target.
      const target = enemyStore.get(p.targetId);
      const targetAlive = target !== undefined && target.alive;
      if (targetAlive) {
        p.targetX = target.x;
        p.targetY = target.y;
      }

      // 2. Move toward the aim point; snap when within one step.
      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;
      if (dist <= step) {
        p.x = p.targetX;
        p.y = p.targetY;
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }

      // 3. Collision. BASELINE (flag projectiles=all-enemies): a generic all-pairs pass that tests this projectile
      // against every enemy, O(P x E). Step 6.4 tests only the projectile's own target.
      let hit = false;
      for (let j = 0; j < enemies.length; j++) {
        const e = enemies[j]!;
        if (!e.alive) continue;
        const ex = e.x - p.x;
        const ey = e.y - p.y;
        const r = e.radius + PROJECTILE_RADIUS;
        if (ex * ex + ey * ey <= r * r && e.id === p.targetId) {
          hit = true;
          break;
        }
      }

      // 4/5. Impact on the target, or at the last known point of a dead target.
      const arrivedDead = !targetAlive && p.x === p.targetX && p.y === p.targetY;
      if (!hit && !arrivedDead) continue;
      p.alive = false;
      const tier = world.content.towers[p.towerType]!.tiers[p.tier - 1]!;
      const direct = hit ? target! : undefined;
      if (direct) {
        damageEnemy(world, direct, p.damage);
        applyTierEffects(direct, tier);
      }
      if (tier.splashRadius > 0) this.explode(world, p, tier, direct ? direct.id : -1);
      // A single-target projectile reaching a dead target's last point just expires.
    }
  }

  /** Splash: every other alive enemy within `radius` of the impact point takes the full damage once. */
  private explode(world: World, p: ProjectileRecord, tier: TowerTier, directId: number): void {
    const n = this.area.query(world, p.x, p.y, tier.splashRadius);
    const ids = this.area.ids;
    const enemies = world.enemies;
    for (let j = 0; j < n; j++) {
      if (ids[j] === directId) continue; // already hit directly
      const e = enemies.get(ids[j]!);
      if (!e || !e.alive) continue;
      damageEnemy(world, e, p.damage);
      applyTierEffects(e, tier);
    }
  }
}
