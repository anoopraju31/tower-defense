// Spec: SIM-04 (Cleanup). Removes entities flagged dead during the tick.
import type { System } from '../ports/system';
import type { World } from '../world/world';
import { SystemIds } from './system-ids';

export class CleanupSystem implements System {
  readonly id = SystemIds.Cleanup;
  readonly name = 'Cleanup';

  update(world: World): void {
    // BASELINE: one O(n) splice per dead entity (worst case O(n^2) per tick). Swap-remove in step 6.1.
    const enemies = world.enemies;
    for (let i = enemies.items.length - 1; i >= 0; i--) {
      const e = enemies.items[i]!;
      if (e.alive) continue;
      world.waves.alive[e.wave]!--; // SIM-09: per-wave living count
      enemies.remove(e.id);
    }
    const projectiles = world.projectiles;
    for (let i = projectiles.items.length - 1; i >= 0; i--) {
      const p = projectiles.items[i]!;
      if (!p.alive) projectiles.remove(p.id);
    }
  }
}
