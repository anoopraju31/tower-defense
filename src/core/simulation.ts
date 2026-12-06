// Spec: SIM-04 §Simulation. The core's facade: the only place the world advances.
import type { Pipeline } from './systems/pipeline';
import type { World } from './world/world';

export class Simulation {
  constructor(
    readonly world: World,
    private readonly pipeline: Pipeline,
  ) {}

  /** Advances one tick. Does nothing once the game is won or lost (SIM-04 edge cases). */
  step(): void {
    if (this.world.status !== 'playing') return;
    this.pipeline.tick(this.world);
  }
}
