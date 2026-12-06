// Spec: SIM-01, RND-01, ADR-006. Runs one frame: input -> ticks -> event flush -> render -> UI.
// Owns the GameLoop; knows only ports (Renderer, FrameScheduler) and core facades, never concrete adapters.
import type { FrameScheduler } from '../core/ports/clock';
import type { CameraView, RenderOverlay, Renderer } from '../core/ports/renderer';
import type { Simulation } from '../core/simulation';
import type { EventQueue } from '../core/world/event-queue';
import type { EventBus } from './events/event-bus';
import { GameLoop } from './loop/game-loop';
import type { FrameInfo } from './loop/game-loop';

export interface GameSessionOptions {
  readonly scheduler: FrameScheduler;
  readonly sim: Simulation;
  readonly events: EventQueue;
  readonly eventBus: EventBus;
  readonly renderer: Renderer;
  readonly camera: CameraView;
  readonly overlay: RenderOverlay;
  /** Before rendering: process input, update camera. Receives real frame time (presentation only). */
  readonly beforeRender?: (info: FrameInfo) => void;
  /** After rendering: DOM UI updates (dirty-checked). */
  readonly afterRender?: (info: FrameInfo) => void;
}

export class GameSession {
  readonly loop: GameLoop;
  private rendererImpl: Renderer;

  constructor(private readonly options: GameSessionOptions) {
    this.rendererImpl = options.renderer;
    this.loop = new GameLoop({
      scheduler: options.scheduler,
      onTick: () => options.sim.step(),
      onFrame: (alpha, info) => this.frame(alpha, info),
    });
  }

  get renderer(): Renderer {
    return this.rendererImpl;
  }

  /** Hot-swap the renderer (flag `renderer`, PERF-04). The caller disposes the old one. */
  set renderer(next: Renderer) {
    this.rendererImpl = next;
  }

  start(): void {
    this.loop.start();
  }

  stop(): void {
    this.loop.stop();
  }

  private frame(alpha: number, info: FrameInfo): void {
    const o = this.options;
    o.beforeRender?.(info);
    o.eventBus.flush(o.events);
    this.rendererImpl.render(o.sim.world, o.camera, alpha, o.overlay);
    o.afterRender?.(info);
  }
}
