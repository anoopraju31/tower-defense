// Spec: SIM-04 (WaveSpawner, Phase 1 flat schedule). Extended to waves by SIM-09 in step 3.5.
import type { System } from '../ports/system';
import type { World } from '../world/world';
import { spawnEnemy } from '../world/spawn';
import { SystemIds } from './system-ids';

export class WaveSpawnerSystem implements System {
  readonly id = SystemIds.WaveSpawner;
  readonly name = 'WaveSpawner';

  update(world: World): void {
    const spawns = world.spawns;
    const entries = spawns.entries;
    while (spawns.next < entries.length && entries[spawns.next]!.tick <= world.tick) {
      const entry = entries[spawns.next]!;
      const path = entry.path >= 0 ? entry.path : world.rng.nextInt(world.map.paths.length);
      spawnEnemy(world, entry.enemy, path);
      spawns.next++;
    }
  }
}
