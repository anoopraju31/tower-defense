// Spec: SIM-05 §Rebuild system (invariant 5).
import { describe, expect, it } from 'vitest';
import { SpatialIndexRebuildSystem } from '../../src/core/systems/spatial-index-rebuild';
import { spawnEnemy } from '../../src/core/world/spawn';
import { makeTestWorld } from '../helpers/fixtures';

describe('SIM-05 SpatialIndexRebuild', () => {
  it('indexes alive enemies only, at their current positions', () => {
    const { world } = makeTestWorld();
    const a = spawnEnemy(world, 0, 0)!;
    const b = spawnEnemy(world, 0, 1)!;
    b.alive = false;
    new SpatialIndexRebuildSystem().update(world);
    const out = new Int32Array(8);
    expect(world.spatial.queryCircle(a.x, a.y, 1, out)).toBe(1);
    expect(out[0]).toBe(a.id);
    expect(world.spatial.queryCircle(b.x, b.y, 1, out)).toBe(0);
  });

  it('grows its scratch buffers beyond the initial size', () => {
    const { world } = makeTestWorld();
    for (let i = 0; i < 1000; i++) spawnEnemy(world, 0, i % 2);
    new SpatialIndexRebuildSystem().update(world);
    expect(world.spatial.queryCircle(0, 0, 1e6, new Int32Array(0))).toBe(1000);
  });
});
