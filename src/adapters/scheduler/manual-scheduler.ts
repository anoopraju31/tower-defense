// Spec: SIM-01, SIM-11. Deterministic FrameScheduler for tests, headless runs, and refresh-rate emulation.
import type { FrameCallback, FrameScheduler } from '../../core/ports/clock';

export class ManualScheduler implements FrameScheduler {
  private readonly pending = new Map<number, FrameCallback>();
  private nextHandle = 1;
  /** Current time in ms; frames are delivered with this timestamp. */
  now = 0;

  request(callback: FrameCallback): number {
    const handle = this.nextHandle++;
    this.pending.set(handle, callback);
    return handle;
  }

  cancel(handle: number): void {
    this.pending.delete(handle);
  }

  get pendingCount(): number {
    return this.pending.size;
  }

  /** Advances time by `ms` and delivers one frame to every callback pending at that moment. */
  frame(ms: number): void {
    this.now += ms;
    const callbacks = [...this.pending.values()];
    this.pending.clear();
    for (const cb of callbacks) cb(this.now);
  }

  /** Delivers `count` frames spaced by `1000 / hz` ms (emulates a display refresh rate). */
  runAtHz(hz: number, count: number): void {
    const ms = 1000 / hz;
    for (let i = 0; i < count; i++) this.frame(ms);
  }
}
