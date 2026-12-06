// Spec: SIM-03 (Path).
import { describe, expect, it } from 'vitest';
import { Path } from '../../src/core/map/path';

describe('SIM-03 Path', () => {
  // L-shape: (0,0) -> (30,0) -> (30,40): lengths 30 and 40.
  const path = new Path([
    [0, 0],
    [30, 0],
    [30, 40],
  ]);
  const out = { x: NaN, y: NaN };

  it('computes cumulative distances and total length', () => {
    expect(Array.from(path.cum)).toEqual([0, 30, 70]);
    expect(path.length).toBe(70);
  });

  it('maps endpoints to first and last vertex (invariant 2)', () => {
    path.positionAt(0, out);
    expect(out).toEqual({ x: 0, y: 0 });
    path.positionAt(70, out);
    expect(out).toEqual({ x: 30, y: 40 });
  });

  it.each([
    [15, 15, 0],
    [30, 30, 0],
    [31, 30, 1],
    [50, 30, 20],
    [69.5, 30, 39.5],
  ])('progress %d -> (%d, %d) (invariant 3)', (p, x, y) => {
    path.positionAt(p, out);
    expect(out.x).toBeCloseTo(x, 9);
    expect(out.y).toBeCloseTo(y, 9);
  });

  it('clamps progress outside [0, length]', () => {
    path.positionAt(-5, out);
    expect(out).toEqual({ x: 0, y: 0 });
    path.positionAt(1e9, out);
    expect(out).toEqual({ x: 30, y: 40 });
  });

  it('finds the right segment among many (binary search)', () => {
    // Staircase of 100 unit steps: right 10, down 10, right 10, ... Every segment has length 10.
    const pts: [number, number][] = [[0, 0]];
    for (let i = 1; i <= 100; i++) {
      const [px, py] = pts[i - 1]!;
      pts.push(i % 2 === 1 ? [px + 10, py] : [px, py + 10]);
    }
    const stairs = new Path(pts);
    expect(stairs.length).toBe(1000);
    for (const p of [0, 5, 10, 455, 999, 1000]) {
      const seg = Math.min(Math.floor(p / 10), 99);
      const t = (p - seg * 10) / 10;
      const [ax, ay] = pts[seg]!;
      const [bx, by] = pts[seg + 1]!;
      stairs.positionAt(p, out);
      expect(out.x).toBeCloseTo(ax + (bx - ax) * t, 9);
      expect(out.y).toBeCloseTo(ay + (by - ay) * t, 9);
    }
  });

  it('rejects zero-length segments and single points', () => {
    expect(
      () =>
        new Path([
          [0, 0],
          [0, 0],
        ]),
    ).toThrow(/Zero-length/);
    expect(() => new Path([[0, 0]])).toThrow(/at least 2/);
  });
});
