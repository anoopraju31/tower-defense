// Spec: SIM-05, SIM-07. Circle query into a reusable id buffer (splash and pulse attacks).
import type { World } from '../world/world';

export class AreaQuery {
  ids = new Int32Array(256);

  /** Ids of enemies (as of this tick's index rebuild) within `radius` of (x, y). Returns the count in `ids`. */
  query(world: World, x: number, y: number, radius: number): number {
    let n = world.spatial.queryCircle(x, y, radius, this.ids);
    if (n > this.ids.length) {
      // BASELINE: grow and re-query (allocates). Phase 6 sizes the buffer to the store capacity.
      this.ids = new Int32Array(n * 2);
      n = world.spatial.queryCircle(x, y, radius, this.ids);
    }
    return n;
  }
}
