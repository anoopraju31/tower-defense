// Spec: SIM-03 §Map definition.

/** A map as authored in data. Waypoints and base are in TILE coordinates. */
export interface MapDefinition {
  readonly id: string;
  readonly name: string;
  /** World units per tile. */
  readonly tileSize: number;
  /** `height` rows of `width` chars: '.' buildable, 'x' blocked. Path tiles are derived from `paths`. */
  readonly rows: readonly string[];
  /** Each path runs from its spawn (first point) to the base (last point), with axis-aligned segments. */
  readonly paths: readonly { readonly points: readonly (readonly [number, number])[] }[];
  readonly base: readonly [number, number];
}

export const TileKind = { Buildable: 0, Path: 1, Blocked: 2 } as const;
export type TileKind = (typeof TileKind)[keyof typeof TileKind];

/** A writable 2D point for allocation-free outputs. */
export interface Point {
  x: number;
  y: number;
}
