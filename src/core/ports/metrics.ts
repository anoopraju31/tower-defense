// Spec: PERF-01 (written before Phase 5).
import type { CounterId, SystemId } from './ids';

/**
 * Allocation-free instrumentation sink. The pipeline calls `systemBegin/End` around each system; the adapter reads
 * the clock itself, so the core stays clock-free. `NullMetrics` makes every call a no-op.
 *
 * Contract: numeric ids only (no strings in hot paths); calls are paired and never nested for the same id.
 */
export interface Metrics {
  frameBegin(): void;
  frameEnd(): void;
  systemBegin(id: SystemId): void;
  systemEnd(id: SystemId): void;
  /** Record a per-frame counter value (entity counts, draw calls, dropped ticks). Last write in a frame wins. */
  count(id: CounterId, value: number): void;
}
