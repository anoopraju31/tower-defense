// Spec: SIM-01. Browser FrameScheduler. The only call site of requestAnimationFrame in the game (lint-enforced).
import type { FrameCallback, FrameScheduler } from '../../core/ports/clock';

export class RafScheduler implements FrameScheduler {
  request(callback: FrameCallback): number {
    return requestAnimationFrame(callback);
  }

  cancel(handle: number): void {
    cancelAnimationFrame(handle);
  }
}
