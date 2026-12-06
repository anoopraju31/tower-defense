// Spec: SIM-01 (written before Phase 1), ADR-002.

/**
 * Monotonic time in milliseconds. Used by the loop and metrics adapters, NEVER by simulation systems
 * (gameplay time is ticks). Tests inject a manual clock.
 */
export interface Clock {
  now(): number;
}

/**
 * Abstraction over requestAnimationFrame so the single game loop can run headless.
 * Adapters: RafScheduler (browser), ManualScheduler (tests, refresh-rate emulation).
 */
export interface FrameScheduler {
  /** Schedule `callback` for the next frame with that frame's timestamp in ms. Returns a handle for `cancel`. */
  request(callback: FrameCallback): number;
  cancel(handle: number): void;
}

export type FrameCallback = (timestampMs: number) => void;
