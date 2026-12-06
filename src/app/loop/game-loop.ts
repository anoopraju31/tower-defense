// Spec: SIM-01 (game loop), ADR-002. The ONLY frame loop in the game (brief P8).
import { TICK_MS } from '../../core/constants';
import type { FrameScheduler } from '../../core/ports/clock';

/** Allowed UI speeds; the loop accepts any finite speed in (0, MAX_SPEED]. */
export const GAME_SPEEDS = [0.5, 1, 2, 3] as const;
export const MAX_SPEED = 8;

/** Absorbs floating-point error so that e.g. 2 frames of 8.333… ms make exactly 1 tick (SIM-01 step 4). */
const EPSILON_MS = 1e-6;

/** Per-frame information, reused (mutated) every frame: no allocation per frame. */
export interface FrameInfo {
  /** Raw elapsed time since the previous frame, ms (before clamping and speed). */
  frameMs: number;
  /** Ticks run during this frame. */
  ticks: number;
  /** Simulated time discarded this frame by the long-frame clamp or the step cap, ms. */
  droppedMs: number;
  /** Interpolation factor in [0, 1). */
  alpha: number;
}

export interface GameLoopOptions {
  readonly scheduler: FrameScheduler;
  /** Advance the simulation by exactly one tick. */
  readonly onTick: () => void;
  /** Render and update UI. Called every frame, also while paused. */
  readonly onFrame: (alpha: number, info: FrameInfo) => void;
  readonly maxStepsPerFrame?: number;
  readonly maxFrameMs?: number;
}

export class GameLoop {
  private readonly scheduler: FrameScheduler;
  private readonly onTick: () => void;
  private readonly onFrame: (alpha: number, info: FrameInfo) => void;
  private readonly maxStepsPerFrame: number;
  private readonly maxFrameMs: number;
  private readonly info: FrameInfo = { frameMs: 0, ticks: 0, droppedMs: 0, alpha: 0 };

  private handle = -1;
  private lastTimestamp = -1;
  private accumulator = 0;
  private speedValue = 1;
  private ticks = 0;

  /** Pausing stops time entering the accumulator; frames (rendering, UI) continue. */
  paused = false;

  constructor(options: GameLoopOptions) {
    this.scheduler = options.scheduler;
    this.onTick = options.onTick;
    this.onFrame = options.onFrame;
    this.maxStepsPerFrame = options.maxStepsPerFrame ?? 8;
    this.maxFrameMs = options.maxFrameMs ?? 250;
  }

  get running(): boolean {
    return this.handle !== -1;
  }

  get speed(): number {
    return this.speedValue;
  }

  set speed(value: number) {
    if (!Number.isFinite(value) || value <= 0 || value > MAX_SPEED) {
      throw new RangeError(`Game speed must be in (0, ${MAX_SPEED}], got ${value}`);
    }
    this.speedValue = value;
  }

  /** Total ticks run by this loop. */
  get totalTicks(): number {
    return this.ticks;
  }

  start(): void {
    if (this.running) return;
    this.lastTimestamp = -1; // no time jump after stop/start
    this.handle = this.scheduler.request(this.frame);
  }

  stop(): void {
    if (!this.running) return;
    this.scheduler.cancel(this.handle);
    this.handle = -1;
  }

  /** Runs exactly one tick now (debugging, tests, "step" while paused). */
  stepOnce(): void {
    this.onTick();
    this.ticks++;
  }

  private readonly frame = (timestamp: number): void => {
    const info = this.info;
    info.ticks = 0;
    info.droppedMs = 0;
    info.frameMs = 0;

    if (this.lastTimestamp >= 0) {
      const raw = Math.max(0, timestamp - this.lastTimestamp);
      info.frameMs = raw;
      const elapsed = Math.min(raw, this.maxFrameMs);
      if (!this.paused) {
        info.droppedMs += (raw - elapsed) * this.speedValue;
        this.accumulator += elapsed * this.speedValue;
      }
    }
    this.lastTimestamp = timestamp;

    while (this.accumulator >= TICK_MS - EPSILON_MS && info.ticks < this.maxStepsPerFrame) {
      this.onTick();
      this.ticks++;
      info.ticks++;
      this.accumulator -= TICK_MS;
    }
    if (this.accumulator >= TICK_MS) {
      // Step cap hit: drop whole ticks rather than spiral (SIM-01 step 5).
      const dropped = Math.floor(this.accumulator / TICK_MS) * TICK_MS;
      this.accumulator -= dropped;
      info.droppedMs += dropped;
    }
    if (this.accumulator < 0) this.accumulator = 0;

    info.alpha = this.accumulator / TICK_MS;
    // Request first so a throwing onFrame does not kill the loop silently mid-game.
    this.handle = this.scheduler.request(this.frame);
    this.onFrame(info.alpha, info);
  };
}
