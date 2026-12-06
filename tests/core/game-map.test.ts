// Spec: SIM-03 (GameMap, validation).
import { describe, expect, it } from 'vitest';
import { createGameMap, MapValidationError } from '../../src/core/map/game-map';
import { TileKind } from '../../src/core/map/map-types';
import type { MapDefinition } from '../../src/core/map/map-types';
import { TEST_MAP } from '../helpers/fixtures';

function problemsOf(def: MapDefinition): readonly string[] {
  try {
    createGameMap(def);
  } catch (e) {
    if (e instanceof MapValidationError) return e.problems;
    throw e;
  }
  return [];
}

describe('SIM-03 GameMap', () => {
  const map = createGameMap(TEST_MAP);

  it('has dimensions in tiles and world units', () => {
    expect([map.width, map.height, map.tileSize]).toEqual([12, 8, 32]);
    expect([map.widthWorld, map.heightWorld]).toEqual([384, 256]);
  });

  it('rasterizes every path segment into Path tiles (invariant 4)', () => {
    const pathTiles: string[] = [];
    for (let y = 0; y < map.height; y++)
      for (let x = 0; x < map.width; x++)
        if (map.tileKind(x, y) === TileKind.Path) pathTiles.push(`${x},${y}`);
    const expected = new Set<string>();
    for (let x = 0; x <= 5; x++) expected.add(`${x},2`);
    for (let y = 2; y <= 4; y++) expected.add(`5,${y}`);
    for (let x = 5; x <= 11; x++) expected.add(`${x},4`);
    for (let y = 0; y <= 4; y++) expected.add(`8,${y}`);
    expect(new Set(pathTiles)).toEqual(expected);
  });

  it('knows buildable, blocked, path, and out-of-bounds tiles', () => {
    expect(map.isBuildable(0, 0)).toBe(true);
    expect(map.isBuildable(3, 2)).toBe(false); // path
    expect(map.tileKind(10, 6)).toBe(TileKind.Blocked);
    expect(map.isBuildable(10, 6)).toBe(false);
    expect(map.tileKind(-1, 0)).toBe(-1);
    expect(map.tileKind(12, 0)).toBe(-1);
    expect(map.isBuildable(1.5, 0)).toBe(false);
  });

  it('builds one Path per spawn in world units, ending at the base (multiple spawns)', () => {
    expect(map.paths).toHaveLength(2);
    expect(map.paths[0]!.length).toBe(13 * 32);
    expect(map.paths[1]!.length).toBe(7 * 32);
    const out = { x: 0, y: 0 };
    map.paths[1]!.positionAt(0, out);
    expect(out).toEqual({ x: 8.5 * 32, y: 0.5 * 32 });
    for (const p of map.paths) {
      p.positionAt(p.length, out);
      expect(out).toEqual({ x: map.baseX, y: map.baseY });
    }
  });

  it('converts between tiles and world units', () => {
    expect(map.tileCenterX(2)).toBe(80);
    expect(map.worldToTileX(80)).toBe(2);
    expect(map.worldToTileY(31.99)).toBe(0);
    expect(map.worldToTileY(-1)).toBe(-1);
  });
});

describe('SIM-03 map validation', () => {
  const base: MapDefinition = {
    id: 'v',
    name: 'v',
    tileSize: 10,
    rows: ['....', '....'],
    paths: [
      {
        points: [
          [0, 0],
          [3, 0],
        ],
      },
    ],
    base: [3, 0],
  };

  it('accepts a valid map', () => {
    expect(problemsOf(base)).toEqual([]);
  });

  it.each<[string, Partial<MapDefinition>, RegExp]>([
    [
      'diagonal segment',
      {
        paths: [
          {
            points: [
              [0, 1],
              [3, 0],
            ],
          },
        ],
      },
      /diagonal/,
    ],
    [
      'zero-length segment',
      {
        paths: [
          {
            points: [
              [3, 0],
              [3, 0],
            ],
          },
        ],
      },
      /zero length/,
    ],
    [
      'out-of-bounds waypoint',
      {
        paths: [
          {
            points: [
              [0, 5],
              [0, 0],
              [3, 0],
            ],
          },
        ],
      },
      /out of bounds/,
    ],
    [
      'path not ending at base',
      {
        paths: [
          {
            points: [
              [0, 0],
              [2, 0],
            ],
          },
        ],
      },
      /must end at the base/,
    ],
    ['single-point path', { paths: [{ points: [[3, 0]] }] }, /at least 2 points/],
    ['no paths', { paths: [] }, /at least one path/],
    ['ragged rows', { rows: ['....', '...'] }, /row 1 has width 3/],
    ['unknown char', { rows: ['..#.', '....'] }, /unknown tile chars "#"/],
    ['base out of bounds', { base: [9, 9] }, /base \(9, 9\)/],
    ['bad tile size', { tileSize: 0 }, /tileSize/],
  ])('rejects %s', (_name, patch, pattern) => {
    expect(problemsOf({ ...base, ...patch }).join('\n')).toMatch(pattern);
  });

  it('reports all problems at once', () => {
    expect(problemsOf({ ...base, tileSize: -1, rows: ['....', '..?.'] }).length).toBeGreaterThanOrEqual(2);
  });

  it('path tiles override blocked tiles', () => {
    const map = createGameMap({ ...base, rows: ['.xx.', '....'] });
    expect(map.tileKind(1, 0)).toBe(TileKind.Path);
  });
});
