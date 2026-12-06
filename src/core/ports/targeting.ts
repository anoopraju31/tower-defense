// Spec: SIM-06 (written before Phase 1).

export type TargetingMode = 'first' | 'last' | 'strongest' | 'closest';

/**
 * Candidate batch for one tower, filled by the targeting system from a spatial query.
 * Owned and reused by the system; strategies only read it. Columns are parallel; entries `0..count-1` are valid.
 */
export interface TargetCandidates {
  count: number;
  /** EntityIds of the candidates. */
  readonly ids: Int32Array;
  /** Path distance left to the base (path length − progress). Lower = closer to the base. */
  readonly remaining: Float32Array;
  readonly hp: Float32Array;
  /** Squared distance from the tower. */
  readonly dist2: Float32Array;
}

/**
 * Picks one target from a candidate batch. One call per tower per retarget: abstraction at batch level.
 *
 * Contract:
 * - Returns an index in `0..count-1`, or -1 when `count === 0`.
 * - Pure and deterministic: same candidates in the same order give the same index. Ties are broken by the lowest
 *   EntityId so results do not depend on spatial-index iteration order.
 */
export interface TargetingStrategy {
  readonly mode: TargetingMode;
  pick(candidates: TargetCandidates): number;
}
