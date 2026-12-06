# SIM-03: Map and paths

- **ID:** SIM-03
- **Status:** Accepted
- **Implements requirements:** F6, F7 (buildable tiles)
- **Built in step(s):** 1.3
- **Related:** SIM-02, RND-05

## Purpose

Describe the playfield (tiles, paths, spawns, base) as data, and turn each path into a polyline that maps
**progress** (distance travelled) to a world position in O(log segments), so enemies store a single number.

## Contract

### Map definition (data, `src/core/map/map-types.ts`)

```ts
interface MapDefinition {
  id: string;
  name: string;
  tileSize: number; // world units per tile
  rows: string[]; // height rows of width chars: '.' buildable, 'x' blocked
  paths: { points: [number, number][] }[]; // waypoints in TILE coordinates; first = spawn, last = base
  base: [number, number]; // base tile
}
```

- Consecutive waypoints must share a row or a column (axis-aligned segments), so path tiles can be rasterized.
- Every path's last waypoint equals `base`. Several paths may share segments and the base (multiple spawn points).
- Path tiles are derived from the waypoints and are never buildable.

### Runtime (`src/core/map/game-map.ts`, `src/core/map/path.ts`)

```ts
class Path {
  readonly xs, ys: Float64Array;     // vertices in world units (tile centers)
  readonly cum: Float64Array;        // cum[i] = distance from vertex 0 to vertex i; cum[0] = 0
  readonly length: number;           // cum[last]
  positionAt(progress: number, out: { x: number; y: number }): void
}
class GameMap {
  readonly width, height, tileSize: number;
  readonly widthWorld, heightWorld: number;
  readonly tiles: Uint8Array;        // TileKind per tile: 0 Buildable, 1 Path, 2 Blocked
  readonly paths: readonly Path[];
  readonly baseX, baseY: number;     // world units
  tileKind(tx, ty): TileKind | -1;   // -1 when out of bounds
  isBuildable(tx, ty): boolean;
  tileCenterX(tx), tileCenterY(ty): number;
  worldToTileX(x), worldToTileY(y): number;  // floor; may be out of bounds
}
createGameMap(def: MapDefinition): GameMap   // throws MapValidationError listing all problems
```

`positionAt`: clamp progress to `[0, length]`; binary-search the segment `i` with `cum[i] <= p < cum[i+1]`; lerp.

## Invariants

1. `cum` is strictly increasing (zero-length segments are rejected by validation).
2. `positionAt(0)` = spawn tile center; `positionAt(length)` = base tile center.
3. For `p` in a segment, the returned point lies on that segment and its distance from the segment start is `p - cum[i]`.
4. Every tile touched by a path segment has kind `Path`.

## Edge cases

| Case                                 | Expected behavior     |
| ------------------------------------ | --------------------- |
| progress < 0 or > length             | clamped               |
| diagonal segment                     | validation error      |
| waypoint out of bounds               | validation error      |
| path not ending at base              | validation error      |
| rows of unequal width / unknown char | validation error      |
| path tile crossing a blocked tile    | allowed; becomes Path |

## Performance budget

`positionAt`: O(log segments), no allocation (caller-owned `out`). Map creation: once per game.

## Tests

| Test                                                           | Kind | File                          |
| -------------------------------------------------------------- | ---- | ----------------------------- |
| cumulative lengths, endpoints, mid-segment positions, clamping | unit | `tests/core/path.test.ts`     |
| tile rasterization, buildability, bounds, multiple spawns      | unit | `tests/core/game-map.test.ts` |
| each validation error                                          | unit | same                          |

## Open questions

- None.
