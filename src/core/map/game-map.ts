// Spec: SIM-03 §Runtime. Tile grid + precomputed paths, built once from a MapDefinition.
import { Path } from './path';
import { TileKind } from './map-types';
import type { MapDefinition } from './map-types';

export class MapValidationError extends Error {
  constructor(
    readonly mapId: string,
    readonly problems: readonly string[],
  ) {
    super(`Map "${mapId}" is invalid:\n- ${problems.join('\n- ')}`);
    this.name = 'MapValidationError';
  }
}

export class GameMap {
  readonly id: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly tileSize: number;
  readonly widthWorld: number;
  readonly heightWorld: number;
  /** TileKind per tile, row-major (`ty * width + tx`). */
  readonly tiles: Uint8Array;
  readonly paths: readonly Path[];
  readonly baseTileX: number;
  readonly baseTileY: number;
  readonly baseX: number;
  readonly baseY: number;

  /** Use `createGameMap`, which validates. */
  constructor(def: MapDefinition, tiles: Uint8Array) {
    this.id = def.id;
    this.name = def.name;
    this.height = def.rows.length;
    this.width = def.rows[0]!.length;
    this.tileSize = def.tileSize;
    this.widthWorld = this.width * this.tileSize;
    this.heightWorld = this.height * this.tileSize;
    this.tiles = tiles;
    this.baseTileX = def.base[0];
    this.baseTileY = def.base[1];
    this.baseX = this.tileCenterX(def.base[0]);
    this.baseY = this.tileCenterY(def.base[1]);
    this.paths = def.paths.map(
      (p) => new Path(p.points.map(([tx, ty]) => [this.tileCenterX(tx), this.tileCenterY(ty)] as const)),
    );
  }

  inBounds(tx: number, ty: number): boolean {
    return (
      Number.isInteger(tx) &&
      Number.isInteger(ty) &&
      tx >= 0 &&
      ty >= 0 &&
      tx < this.width &&
      ty < this.height
    );
  }

  /** TileKind, or -1 when out of bounds. */
  tileKind(tx: number, ty: number): TileKind | -1 {
    return this.inBounds(tx, ty) ? (this.tiles[ty * this.width + tx] as TileKind) : -1;
  }

  isBuildable(tx: number, ty: number): boolean {
    return this.tileKind(tx, ty) === TileKind.Buildable;
  }

  tileCenterX(tx: number): number {
    return (tx + 0.5) * this.tileSize;
  }

  tileCenterY(ty: number): number {
    return (ty + 0.5) * this.tileSize;
  }

  worldToTileX(x: number): number {
    return Math.floor(x / this.tileSize);
  }

  worldToTileY(y: number): number {
    return Math.floor(y / this.tileSize);
  }
}

/** Validates `def` (collecting every problem) and builds the runtime map. Throws MapValidationError. */
export function createGameMap(def: MapDefinition): GameMap {
  const problems: string[] = [];
  const height = def.rows.length;
  const width = height > 0 ? def.rows[0]!.length : 0;

  if (!(def.tileSize > 0)) problems.push(`tileSize must be > 0 (got ${def.tileSize})`);
  if (height === 0 || width === 0) problems.push('map must have at least one row and column');
  def.rows.forEach((row, y) => {
    if (row.length !== width) problems.push(`row ${y} has width ${row.length}, expected ${width}`);
    const bad = row.replace(/[.x]/g, '');
    if (bad.length > 0) problems.push(`row ${y} has unknown tile chars "${bad}" (allowed: . x)`);
  });

  const inBounds = (tx: number, ty: number) =>
    Number.isInteger(tx) && Number.isInteger(ty) && tx >= 0 && ty >= 0 && tx < width && ty < height;
  const [bx, by] = def.base;
  if (!inBounds(bx, by)) problems.push(`base (${bx}, ${by}) is out of bounds`);
  if (def.paths.length === 0) problems.push('map needs at least one path');

  const tiles = new Uint8Array(width * height);
  if (problems.length === 0) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        tiles[y * width + x] = def.rows[y]![x] === 'x' ? TileKind.Blocked : TileKind.Buildable;
      }
    }
  }

  def.paths.forEach((path, p) => {
    const pts = path.points;
    if (pts.length < 2) {
      problems.push(`path ${p} needs at least 2 points`);
      return;
    }
    const last = pts[pts.length - 1]!;
    if (last[0] !== bx || last[1] !== by) problems.push(`path ${p} must end at the base (${bx}, ${by})`);
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i]!;
      if (!inBounds(x, y)) {
        problems.push(`path ${p} point ${i} (${x}, ${y}) is out of bounds`);
        continue;
      }
      if (i === 0) continue;
      const [px, py] = pts[i - 1]!;
      if (px !== x && py !== y) {
        problems.push(`path ${p} segment ${i - 1}->${i} is diagonal; segments must be axis-aligned`);
      } else if (px === x && py === y) {
        problems.push(`path ${p} segment ${i - 1}->${i} has zero length`);
      } else if (inBounds(px, py)) {
        // Rasterize the segment's tiles as Path (invariant 4).
        const dx = Math.sign(x - px);
        const dy = Math.sign(y - py);
        for (let tx = px, ty = py; ; tx += dx, ty += dy) {
          if (inBounds(tx, ty)) tiles[ty * width + tx] = TileKind.Path;
          if (tx === x && ty === y) break;
        }
      }
    }
  });

  if (problems.length > 0) throw new MapValidationError(def.id, problems);
  return new GameMap(def, tiles);
}
