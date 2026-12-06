// Spec: SIM-05 (written before Phase 1), ADR-004.

export type SpatialIndexKind = 'brute' | 'grid';

/**
 * Broad-phase "who is near" queries over points (enemy positions), rebuilt once per tick.
 *
 * Contract:
 * - `rebuild` replaces the whole content. It reads the first `count` entries of the arrays and may keep references to
 *   them until the next `rebuild` (the caller must not mutate them in between).
 * - Queries are exact: a point matches `queryCircle` iff `(px-x)^2 + (py-y)^2 <= radius^2`, and `queryRect` iff it lies
 *   in the closed rectangle. Every adapter returns the same SET for the same input (order unspecified).
 * - Queries write matching ids into the caller-owned `out` buffer, at most `out.length` of them, and return the TOTAL
 *   number of matches. A return value greater than `out.length` signals truncation; callers iterate
 *   `min(result, out.length)`. No result objects or closures are allocated.
 */
export interface SpatialIndex {
  readonly kind: SpatialIndexKind;
  rebuild(count: number, ids: Int32Array, xs: Float32Array, ys: Float32Array): void;
  queryCircle(x: number, y: number, radius: number, out: Int32Array): number;
  queryRect(minX: number, minY: number, maxX: number, maxY: number, out: Int32Array): number;
  /** Number of points tested by queries since the last rebuild (for the PerfOverlay and benchmarks). */
  readonly pointsTested: number;
}
