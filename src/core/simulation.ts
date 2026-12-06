// Spec: SIM-04 §Simulation, APP-02. The core's facade: the only place the world changes.
import { applyCommand, validateCommand } from './commands/command-handlers';
import { CommandQueue } from './commands/command-queue';
import type { Command, CommandResult, LoggedCommand } from './ports/commands';
import type { Pipeline } from './systems/pipeline';
import type { World } from './world/world';

export class Simulation {
  private readonly queue: CommandQueue;
  private readonly applied: LoggedCommand[] = [];

  constructor(
    readonly world: World,
    private readonly pipeline: Pipeline,
    queueCapacity = 256,
  ) {
    this.queue = new CommandQueue(queueCapacity);
  }

  /** Applied commands with the tick they took effect on (SIM-11 replay log). */
  get log(): readonly LoggedCommand[] {
    return this.applied;
  }

  /** Validates now (for immediate UI feedback) and queues for the next tick boundary. */
  submit(command: Command): CommandResult {
    if (this.world.status !== 'playing') return { ok: false, reason: 'not-playing' };
    const result = validateCommand(this.world, command);
    if (!result.ok) return result;
    if (!this.queue.push(command)) return { ok: false, reason: 'queue-full' };
    return result;
  }

  /** Applies queued commands (FIFO, re-validated), then advances one tick. Frozen once won or lost. */
  step(): void {
    const world = this.world;
    if (world.status !== 'playing') return;
    this.queue.drain((command) => {
      if (applyCommand(world, command).ok) this.applied.push({ tick: world.tick, command });
    });
    this.pipeline.tick(world);
  }
}
