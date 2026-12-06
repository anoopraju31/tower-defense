// Spec: SIM-02 (written before Phase 1), ADR-003, docs/01-architecture/ports-and-adapters.md.
import type { EntityId } from './ids';

/**
 * How a store keeps its data. Systems and renderers branch on this ONCE per update and then run a loop specialized
 * for that layout, so there is no per-entity virtual dispatch (ports-and-adapters.md "Why stores and systems are
 * swapped together").
 */
export type StoreLayout = 'objects' | 'soa';

/**
 * Lifecycle of one entity kind. Deliberately excludes field access: data layout is implementation-specific.
 *
 * Contract:
 * - Live entities are packed at dense indexes `0..count-1`. Removal may move another entity (swap-remove), so dense
 *   indexes are only valid until the next `remove`. Persist `EntityId`s, never dense indexes.
 * - `create` returns -1 when `count === capacity`; it never throws and never grows past capacity.
 * - `remove` of an id that is not alive is a no-op that returns false.
 * - Systems do not remove entities mid-iteration; they flag them and the Cleanup system removes them (SIM-04).
 */
export interface EntityStore {
  readonly layout: StoreLayout;
  /** Number of live entities. */
  readonly count: number;
  /** Maximum live entities. */
  readonly capacity: number;
  create(): EntityId;
  remove(id: EntityId): boolean;
  has(id: EntityId): boolean;
  /** Dense index of a live entity, or -1. */
  denseIndexOf(id: EntityId): number;
  /** Id at a dense index in `0..count-1`. */
  idAt(denseIndex: number): EntityId;
  /** Remove all entities and reset id allocation (used by restart). */
  clear(): void;
}
