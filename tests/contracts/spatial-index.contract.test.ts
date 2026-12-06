// Spec: SIM-05 §Invariants. Contract suite run against EVERY SpatialIndex adapter (add UniformGridIndex in 6.2).
import { describe, expect, it } from 'vitest';
import { Mulberry32Rng } from '../../src/adapters/rng/mulberry32';
import { BruteForceIndex } from '../../src/adapters/spatial/brute-force-index';
import type { SpatialIndex } from '../../src/core/ports/spatial-index';

const implementations: Array<[name: string, make: () => SpatialIndex]> = [
  ['BruteForceIndex', () => new BruteForceIndex()],
];

interface Points {
  count: number;
  ids: Int32Array;
  xs: Float32Array;
  ys: Float32Array;
}

function randomPoints(seed: number, count: number, extent: number): Points {
  const rng = new Mulberry32Rng(seed);
  const pts: Points = {
    count,
    ids: new Int32Array(count),
    xs: new Float32Array(count),
    ys: new Float32Array(count),
  };
  for (let i = 0; i < count; i++) {
    pts.ids[i] = 1000 + i;
    pts.xs[i] = Math.fround(rng.range(-50, extent));
    pts.ys[i] = Math.fround(rng.range(-50, extent));
  }
  return pts;
}

function refCircle(p: Points, x: number, y: number, r: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const dx = p.xs[i]! - x;
    const dy = p.ys[i]! - y;
    if (dx * dx + dy * dy <= r * r) out.push(p.ids[i]!);
  }
  return out.sort((a, b) => a - b);
}

function refRect(p: Points, minX: number, minY: number, maxX: number, maxY: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.xs[i]!;
    const y = p.ys[i]!;
    if (x >= minX && x <= maxX && y >= minY && y <= maxY) out.push(p.ids[i]!);
  }
  return out.sort((a, b) => a - b);
}

function sorted(out: Int32Array, n: number): number[] {
  return Array.from(out.subarray(0, Math.min(n, out.length))).sort((a, b) => a - b);
}

describe.each(implementations)('SIM-05 SpatialIndex contract: %s', (_name, make) => {
  const pts = randomPoints(42, 2000, 2000);

  it('queryCircle matches a reference filter for 200 random queries (invariants 1, 2)', () => {
    const index = make();
    index.rebuild(pts.count, pts.ids, pts.xs, pts.ys);
    const rng = new Mulberry32Rng(7);
    const out = new Int32Array(pts.count);
    for (let q = 0; q < 200; q++) {
      const x = rng.range(-100, 2100);
      const y = rng.range(-100, 2100);
      const r = rng.range(0, 300);
      const n = index.queryCircle(x, y, r, out);
      const expected = refCircle(pts, x, y, r);
      expect(n).toBe(expected.length);
      expect(sorted(out, n)).toEqual(expected);
    }
  });

  it('queryRect matches a reference filter for 200 random queries', () => {
    const index = make();
    index.rebuild(pts.count, pts.ids, pts.xs, pts.ys);
    const rng = new Mulberry32Rng(8);
    const out = new Int32Array(pts.count);
    for (let q = 0; q < 200; q++) {
      const x0 = rng.range(-100, 2100);
      const y0 = rng.range(-100, 2100);
      const x1 = x0 + rng.range(0, 800);
      const y1 = y0 + rng.range(0, 600);
      const n = index.queryRect(x0, y0, x1, y1, out);
      expect(sorted(out, n)).toEqual(refRect(pts, x0, y0, x1, y1));
    }
  });

  it('boundaries are inclusive; radius 0 matches exact points', () => {
    const index = make();
    const ids = Int32Array.of(1, 2, 3);
    const xs = Float32Array.of(10, 13, 10);
    const ys = Float32Array.of(10, 14, 10.5);
    index.rebuild(3, ids, xs, ys);
    const out = new Int32Array(8);
    expect(sorted(out, index.queryCircle(10, 10, 5, out))).toEqual([1, 2, 3]); // (13,14) at distance exactly 5
    expect(sorted(out, index.queryCircle(10, 10, 0, out))).toEqual([1]);
    expect(sorted(out, index.queryRect(10, 10, 13, 14, out))).toEqual([1, 2, 3]);
  });

  it('returns the total count but never writes past out.length (invariant 3)', () => {
    const index = make();
    index.rebuild(pts.count, pts.ids, pts.xs, pts.ys);
    const big = new Int32Array(pts.count);
    const total = index.queryCircle(1000, 1000, 5000, big);
    expect(total).toBe(pts.count);
    const guard = new Int32Array(12).fill(-7);
    const small = guard.subarray(0, 10);
    expect(index.queryCircle(1000, 1000, 5000, small)).toBe(pts.count);
    expect(Array.from(guard.subarray(10))).toEqual([-7, -7]);
    expect(index.queryCircle(1000, 1000, 5000, new Int32Array(0))).toBe(pts.count);
  });

  it('empty index returns 0; rebuild replaces content; pointsTested resets (invariant 4)', () => {
    const index = make();
    const out = new Int32Array(4);
    index.rebuild(0, new Int32Array(0), new Float32Array(0), new Float32Array(0));
    expect(index.queryCircle(0, 0, 1e6, out)).toBe(0);
    index.rebuild(1, Int32Array.of(5), Float32Array.of(0), Float32Array.of(0));
    expect(index.queryCircle(0, 0, 1, out)).toBe(1);
    expect(index.pointsTested).toBeGreaterThan(0);
    index.rebuild(1, Int32Array.of(6), Float32Array.of(100), Float32Array.of(100));
    expect(index.pointsTested).toBe(0);
    expect(index.queryCircle(0, 0, 1, out)).toBe(0);
  });

  it('only reads the first `count` entries', () => {
    const index = make();
    index.rebuild(1, Int32Array.of(1, 2), Float32Array.of(0, 0), Float32Array.of(0, 0));
    const out = new Int32Array(4);
    expect(sorted(out, index.queryCircle(0, 0, 1, out))).toEqual([1]);
  });
});
