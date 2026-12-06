// Spec: SIM-08. Burn damage and effect timers, once per tick for every enemy (no per-entity timers: P8).
import type { System } from '../ports/system';
import { damageEnemy } from '../world/damage';
import type { World } from '../world/world';
import { SystemIds } from './system-ids';

export class StatusEffectsSystem implements System {
  readonly id = SystemIds.StatusEffects;
  readonly name = 'StatusEffects';

  update(world: World, dt: number): void {
    const enemies = world.enemies.items;
    // Split children spawned by a burn kill are appended; they have no effects, so iterating them is harmless.
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i]!;
      if (!e.alive) continue;
      if (e.burnTicks > 0) {
        damageEnemy(world, e, e.burnStacks * e.burnDps * dt, true); // burn ignores armor
        if (--e.burnTicks === 0) {
          e.burnStacks = 0;
          e.burnDps = 0;
        }
      }
      if (e.slowTicks > 0 && --e.slowTicks === 0) e.slow = 0;
    }
  }
}
