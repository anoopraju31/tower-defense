// Spec: SIM-05 §Rebuild system. Copies alive enemy positions into scratch arrays and rebuilds world.spatial.
import type { System } from '../ports/system';
import type { World } from '../world/world';
import { SystemIds } from './system-ids';

export class SpatialIndexRebuildSystem implements System {
  readonly id = SystemIds.SpatialIndexRebuild;
  readonly name = 'SpatialIndexRebuild';
  private ids = new Int32Array(256);
  private xs = new Float32Array(256);
  private ys = new Float32Array(256);

  update(world: World): void {
    const enemies = world.enemies.items;
    if (enemies.length > this.ids.length) {
      // BASELINE: grows by doubling (allocates); SoA stores in 6.1 make these columns directly available.
      let size = this.ids.length;
      while (size < enemies.length) size *= 2;
      this.ids = new Int32Array(size);
      this.xs = new Float32Array(size);
      this.ys = new Float32Array(size);
    }
    const { ids, xs, ys } = this;
    let n = 0;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i]!;
      if (!e.alive) continue;
      ids[n] = e.id;
      xs[n] = e.x;
      ys[n] = e.y;
      n++;
    }
    world.spatial.rebuild(n, ids, xs, ys);
  }
}
