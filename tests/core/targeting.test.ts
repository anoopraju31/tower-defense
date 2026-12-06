// Spec: SIM-06.
import { describe, expect, it } from 'vitest';
import type { TargetCandidates, TargetingMode } from '../../src/core/ports/targeting';
import { SpatialIndexRebuildSystem } from '../../src/core/systems/spatial-index-rebuild';
import { TowerTargetingSystem } from '../../src/core/systems/tower-targeting';
import { TARGETING_STRATEGIES } from '../../src/core/targeting/strategies';
import { spawnEnemy } from '../../src/core/world/spawn';
import { createTower } from '../../src/core/world/towers';
import type { World } from '../../src/core/world/world';
import { makeTestWorld } from '../helpers/fixtures';

function candidates(
  rows: Array<[id: number, remaining: number, hp: number, dist2: number]>,
): TargetCandidates {
  const n = rows.length;
  const c: TargetCandidates = {
    count: n,
    ids: new Int32Array(n),
    remaining: new Float32Array(n),
    hp: new Float32Array(n),
    dist2: new Float32Array(n),
  };
  rows.forEach(([id, rem, hp, d2], i) => {
    c.ids[i] = id;
    c.remaining[i] = rem;
    c.hp[i] = hp;
    c.dist2[i] = d2;
  });
  return c;
}

const pickId = (mode: TargetingMode, c: TargetCandidates) => {
  const i = TARGETING_STRATEGIES[mode].pick(c);
  return i < 0 ? -1 : c.ids[i];
};

describe('SIM-06 strategies', () => {
  const c = candidates([
    [10, 300, 5, 900],
    [11, 100, 8, 400],
    [12, 200, 20, 100],
    [13, 500, 1, 2500],
  ]);

  it.each<[TargetingMode, number]>([
    ['first', 11],
    ['last', 13],
    ['strongest', 12],
    ['closest', 12],
  ])('%s picks enemy %i', (mode, id) => {
    expect(pickId(mode, c)).toBe(id);
  });

  it.each<TargetingMode>(['first', 'last', 'strongest', 'closest'])(
    '%s returns -1 for no candidates',
    (mode) => {
      expect(TARGETING_STRATEGIES[mode].pick(candidates([]))).toBe(-1);
    },
  );

  it.each<TargetingMode>(['first', 'last', 'strongest', 'closest'])(
    '%s breaks ties by lowest id regardless of order',
    (mode) => {
      const tied = candidates([
        [7, 50, 9, 16],
        [3, 50, 9, 16],
        [5, 50, 9, 16],
      ]);
      expect(pickId(mode, tied)).toBe(3);
    },
  );

  it('ignores entries beyond count', () => {
    const partial = candidates([
      [1, 100, 1, 1],
      [2, 1, 1, 1],
    ]);
    partial.count = 1;
    expect(pickId('first', partial)).toBe(1);
  });
});

describe('SIM-06 TowerTargetingSystem', () => {
  function run(world: World): void {
    new SpatialIndexRebuildSystem().update(world);
    new TowerTargetingSystem().update(world);
  }

  it('targets the enemy closest to the base among those in range ("first" by default)', () => {
    const { world } = makeTestWorld();
    // Tower at tile (3,3), center (112,112), range 96. Path 0 runs along y=80 then x=176.
    const tower = createTower(world, 0, 3, 3)!;
    const a = spawnEnemy(world, 0, 0)!;
    const b = spawnEnemy(world, 0, 0)!;
    a.progress = 60;
    a.x = 76;
    b.progress = 100;
    b.x = 116;
    run(world);
    expect(tower.targetId).toBe(b.id);
  });

  it('ignores out-of-range and dead enemies; no target => -1 (invariants 1, 3)', () => {
    const { world } = makeTestWorld();
    const tower = createTower(world, 0, 0, 7)!; // far corner
    const e = spawnEnemy(world, 0, 1)!; // spawns at (272, 16)
    run(world);
    expect(tower.targetId).toBe(-1);
    e.x = tower.x + 10;
    e.y = tower.y;
    e.alive = false;
    run(world);
    expect(tower.targetId).toBe(-1);
  });

  it('includes enemies exactly at range', () => {
    const { world } = makeTestWorld();
    const tower = createTower(world, 0, 0, 7)!;
    const e = spawnEnemy(world, 0, 0)!;
    e.x = tower.x + tower.range;
    e.y = tower.y;
    run(world);
    expect(tower.targetId).toBe(e.id);
  });

  it('"first" uses distance remaining, so it is correct across paths of different lengths', () => {
    const { world } = makeTestWorld();
    const tower = createTower(world, 0, 7, 3)!; // near both paths
    const onLong = spawnEnemy(world, 0, 0)!; // path 0 length 416
    const onShort = spawnEnemy(world, 0, 1)!; // path 1 length 224
    onLong.progress = 300; // remaining 116
    onShort.progress = 50; // remaining 174 (less progress, but also further from base)
    onLong.x = onShort.x = tower.x;
    onLong.y = onShort.y = tower.y;
    run(world);
    expect(tower.targetId).toBe(onLong.id);
    onShort.progress = 150; // remaining 74: now closer to the base despite less absolute progress
    run(world);
    expect(tower.targetId).toBe(onShort.id);
  });

  it('respects each tower mode', () => {
    const { world } = makeTestWorld();
    const tower = createTower(world, 0, 3, 3)!;
    const weakFront = spawnEnemy(world, 0, 0)!; // grunt hp 10
    const tankBack = spawnEnemy(world, 2, 0)!; // tank hp 100
    weakFront.progress = 120;
    weakFront.x = 136;
    tankBack.progress = 80;
    tankBack.x = 96;
    const expected: Record<TargetingMode, number> = {
      first: weakFront.id,
      last: tankBack.id,
      strongest: tankBack.id,
      closest: tankBack.id, // (96,80) is nearer to (112,112) than (136,80)
    };
    for (const mode of Object.keys(expected) as TargetingMode[]) {
      tower.mode = mode;
      run(world);
      expect(tower.targetId, mode).toBe(expected[mode]);
    }
  });

  it('handles more candidates than the initial buffer', () => {
    const { world } = makeTestWorld();
    const tower = createTower(world, 0, 3, 3)!;
    for (let i = 0; i < 600; i++) {
      const e = spawnEnemy(world, 0, 0)!;
      e.x = tower.x;
      e.y = tower.y;
      e.progress = i;
    }
    run(world);
    expect(world.enemies.get(tower.targetId)!.progress).toBe(599);
  });
});
