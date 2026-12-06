// Spec: SIM-03 §Runtime. A polyline with cumulative distances: enemies store only `progress` (distance travelled).
import type { Point } from './map-types';

export class Path {
  readonly xs: Float64Array;
  readonly ys: Float64Array;
  /** cum[i] = distance from vertex 0 to vertex i. Strictly increasing. */
  readonly cum: Float64Array;
  readonly length: number;

  /** `points` are world-space vertices. Zero-length segments are rejected (invariant 1). */
  constructor(points: readonly (readonly [number, number])[]) {
    if (points.length < 2) throw new Error('A path needs at least 2 points');
    const n = points.length;
    this.xs = new Float64Array(n);
    this.ys = new Float64Array(n);
    this.cum = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const [x, y] = points[i]!;
      this.xs[i] = x;
      this.ys[i] = y;
      if (i > 0) {
        const seg = Math.hypot(x - this.xs[i - 1]!, y - this.ys[i - 1]!);
        if (seg === 0) throw new Error(`Zero-length path segment at vertex ${i}`);
        this.cum[i] = this.cum[i - 1]! + seg;
      }
    }
    this.length = this.cum[n - 1]!;
  }

  /** Writes the world position at `progress` (clamped to [0, length]) into `out`. O(log segments), no allocation. */
  positionAt(progress: number, out: Point): void {
    const cum = this.cum;
    const last = cum.length - 1;
    if (progress <= 0) {
      out.x = this.xs[0]!;
      out.y = this.ys[0]!;
      return;
    }
    if (progress >= this.length) {
      out.x = this.xs[last]!;
      out.y = this.ys[last]!;
      return;
    }
    // Largest i with cum[i] <= progress.
    let lo = 0;
    let hi = last;
    while (hi - lo > 1) {
      const mid = (lo + hi) >>> 1;
      if (cum[mid]! <= progress) lo = mid;
      else hi = mid;
    }
    const t = (progress - cum[lo]!) / (cum[lo + 1]! - cum[lo]!);
    out.x = this.xs[lo]! + (this.xs[lo + 1]! - this.xs[lo]!) * t;
    out.y = this.ys[lo]! + (this.ys[lo + 1]! - this.ys[lo]!) * t;
  }
}
