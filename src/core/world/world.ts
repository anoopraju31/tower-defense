// Spec: SIM-02 (written before Phase 1). Interface only in step 0.2; the concrete World arrives in step 1.2.
import type { EntityStore } from '../ports/entity-store';
import type { EventSink } from '../ports/events';
import type { Rng } from '../ports/rng';
import type { SpatialIndex } from '../ports/spatial-index';

/**
 * Simulation state passed to every system. Fields listed here are the ones fixed by the architecture; economy,
 * map, and wave state are added by their specs (SIM-03, SIM-09, SIM-10) in Phase 1 and 3.
 */
export interface World {
  /** Ticks simulated since the game started. */
  tick: number;
  readonly enemies: EntityStore;
  readonly towers: EntityStore;
  readonly projectiles: EntityStore;
  /** Rebuilt every tick by the SpatialIndexRebuild system from enemy positions. Hot-swappable (flag `index`). */
  spatial: SpatialIndex;
  readonly rng: Rng;
  readonly events: EventSink;
}

/** What renderers and the UI may see: the world, read-only. */
export type ReadonlyWorld = Readonly<World>;
