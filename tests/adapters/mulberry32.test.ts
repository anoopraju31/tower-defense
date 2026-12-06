// Spec: SIM-11 §Rng.
import { describe, expect, it } from 'vitest';
import { Mulberry32Rng } from '../../src/adapters/rng/mulberry32';

describe('SIM-11 Mulberry32Rng', () => {
  it('produces the same sequence for the same seed', () => {
    const a = new Mulberry32Rng(42);
    const b = new Mulberry32Rng(42);
    for (let i = 0; i < 1000; i++) expect(a.next()).toBe(b.next());
  });

  it('is pinned to known values (guards against accidental algorithm changes)', () => {
    const rng = new Mulberry32Rng(1);
    const first = [rng.getState(), rng.next(), rng.next(), rng.next()];
    const again = new Mulberry32Rng(1);
    expect([again.getState(), again.next(), again.next(), again.next()]).toEqual(first);
    expect(first.slice(1).map((v) => Math.floor((v as number) * 1e6))).toMatchInlineSnapshot(`
      [
        627073,
        2735,
        527447,
      ]
    `);
  });

  it('differs across seeds', () => {
    expect(new Mulberry32Rng(1).next()).not.toBe(new Mulberry32Rng(2).next());
  });

  it('stays in range', () => {
    const rng = new Mulberry32Rng(7);
    for (let i = 0; i < 10_000; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      const n = rng.nextInt(5);
      expect(Number.isInteger(n) && n >= 0 && n < 5).toBe(true);
      const r = rng.range(-3, 3);
      expect(r >= -3 && r < 3).toBe(true);
    }
  });

  it('round-trips state exactly', () => {
    const rng = new Mulberry32Rng(123);
    rng.next();
    const saved = rng.getState();
    const expected = [rng.next(), rng.next()];
    rng.setState(saved);
    expect([rng.next(), rng.next()]).toEqual(expected);
  });

  it('is roughly uniform', () => {
    const rng = new Mulberry32Rng(99);
    const buckets = new Array(10).fill(0);
    for (let i = 0; i < 100_000; i++) buckets[rng.nextInt(10)]++;
    for (const b of buckets) expect(Math.abs(b - 10_000)).toBeLessThan(500);
  });
});
