// The main map: 64 x 40 tiles of 32 units (2048 x 1280 world units), larger than a typical viewport so the camera
// and culling are meaningful (RND-05). Two spawns (west, south-west) merge before the base on the east side.
import type { MapDefinition } from '../../core/map/map-types';

const WIDTH = 64;
const HEIGHT = 40;

/** Blocked rocks/water as [x, y, w, h] tile rectangles. Path tiles override them. */
const BLOCKED: ReadonlyArray<readonly [number, number, number, number]> = [
  [3, 10, 4, 3],
  [20, 8, 3, 4],
  [33, 12, 4, 3],
  [52, 6, 5, 4],
  [24, 30, 4, 2],
  [56, 30, 4, 4],
  [6, 22, 5, 3],
  [40, 24, 3, 3],
  [30, 36, 6, 2],
  [60, 2, 3, 3],
];

function rows(): string[] {
  const grid = Array.from({ length: HEIGHT }, () => Array.from({ length: WIDTH }, () => '.'));
  for (const [x, y, w, h] of BLOCKED) {
    for (let ty = y; ty < y + h; ty++) for (let tx = x; tx < x + w; tx++) grid[ty]![tx] = 'x';
  }
  return grid.map((r) => r.join(''));
}

export const MEADOW_MAP: MapDefinition = {
  id: 'meadow',
  name: 'Meadow Crossing',
  tileSize: 32,
  rows: rows(),
  paths: [
    {
      points: [
        [0, 5],
        [12, 5],
        [12, 16],
        [28, 16],
        [28, 6],
        [44, 6],
        [44, 20],
        [60, 20],
      ],
    },
    {
      points: [
        [0, 34],
        [18, 34],
        [18, 26],
        [36, 26],
        [36, 34],
        [50, 34],
        [50, 20],
        [60, 20],
      ],
    },
  ],
  base: [60, 20],
};
