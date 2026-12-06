// Spec: SIM-05 §Baseline. BASELINE: every query tests every point, O(n). UniformGridIndex replaces it in step 6.2
// behind flag `index=grid`.
import type { SpatialIndex } from '../../core/ports/spatial-index';

const EMPTY_I32 = new Int32Array(0);
const EMPTY_F32 = new Float32Array(0);

export class BruteForceIndex implements SpatialIndex {
  readonly kind = 'brute' as const;
  pointsTested = 0;
  private count = 0;
  private ids: Int32Array = EMPTY_I32;
  private xs: Float32Array = EMPTY_F32;
  private ys: Float32Array = EMPTY_F32;

  rebuild(count: number, ids: Int32Array, xs: Float32Array, ys: Float32Array): void {
    this.count = count;
    this.ids = ids;
    this.xs = xs;
    this.ys = ys;
    this.pointsTested = 0;
  }

  queryCircle(x: number, y: number, radius: number, out: Int32Array): number {
    const r2 = radius * radius;
    const { count, ids, xs, ys } = this;
    const cap = out.length;
    let found = 0;
    for (let i = 0; i < count; i++) {
      const dx = xs[i]! - x;
      const dy = ys[i]! - y;
      if (dx * dx + dy * dy <= r2) {
        if (found < cap) out[found] = ids[i]!;
        found++;
      }
    }
    this.pointsTested += count;
    return found;
  }

  queryRect(minX: number, minY: number, maxX: number, maxY: number, out: Int32Array): number {
    const { count, ids, xs, ys } = this;
    const cap = out.length;
    let found = 0;
    for (let i = 0; i < count; i++) {
      const px = xs[i]!;
      const py = ys[i]!;
      if (px >= minX && px <= maxX && py >= minY && py <= maxY) {
        if (found < cap) out[found] = ids[i]!;
        found++;
      }
    }
    this.pointsTested += count;
    return found;
  }
}
