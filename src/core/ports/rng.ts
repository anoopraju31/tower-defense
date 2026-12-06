// Spec: SIM-11 (written before Phase 1).

/**
 * Seeded pseudo-random generator. The only source of randomness in the core (Math.random is lint-banned there).
 *
 * Contract:
 * - Same seed => same sequence, on every platform (integer arithmetic only).
 * - `getState`/`setState` round-trip exactly, so a world snapshot can be restored and replayed.
 */
export interface Rng {
  /** Uniform float in [0, 1). */
  next(): number;
  /** Uniform integer in [0, maxExclusive). */
  nextInt(maxExclusive: number): number;
  /** Uniform float in [min, max). */
  range(min: number, max: number): number;
  getState(): number;
  setState(state: number): void;
}
