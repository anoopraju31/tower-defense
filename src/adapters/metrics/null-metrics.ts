// Metrics adapter that records nothing. Used headless and when the PerfOverlay is off (PERF-01).
import type { Metrics } from '../../core/ports/metrics';

export class NullMetrics implements Metrics {
  frameBegin(): void {}
  frameEnd(): void {}
  systemBegin(): void {}
  systemEnd(): void {}
  count(): void {}
}
