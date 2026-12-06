// Spec: SIM-07 §EnemyMovementSystem. Enemies store only progress; positions come from the path polyline.
import type { System } from '../ports/system';
import type { World } from '../world/world';
import { SystemIds } from './system-ids';

export class EnemyMovementSystem implements System {
  readonly id = SystemIds.EnemyMovement;
  readonly name = 'EnemyMovement';
  private readonly point = { x: 0, y: 0 };

  update(world: World, dt: number): void {
    const enemies = world.enemies.items;
    const paths = world.map.paths;
    const economy = world.economy;
    const point = this.point;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i]!;
      if (!e.alive) continue;
      e.prevX = e.x;
      e.prevY = e.y;
      e.progress += e.speed * (1 - e.slow) * dt; // SIM-08: slow removes a fraction of speed
      const path = paths[e.path]!;
      if (e.progress >= path.length) {
        // Leak (SIM-07): damage the base, no reward.
        e.progress = path.length;
        e.x = path.xs[path.xs.length - 1]!;
        e.y = path.ys[path.ys.length - 1]!;
        e.alive = false;
        economy.health = Math.max(0, economy.health - e.leakDamage);
        world.events.emit({
          type: 'EnemyLeaked',
          tick: world.tick,
          enemyId: e.id,
          damage: e.leakDamage,
          healthAfter: economy.health,
        });
        if (economy.health === 0 && world.status === 'playing') {
          world.status = 'lost';
          world.events.emit({
            type: 'GameLost',
            tick: world.tick,
            wave: world.waves.started,
            score: economy.score,
          });
        }
        continue;
      }
      path.positionAt(e.progress, point);
      e.x = point.x;
      e.y = point.y;
    }
  }
}
