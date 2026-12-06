// Spec: APP-02 §App. The UI's only write path into the game (ADR-006).
import type { Command, CommandResult, CommandSink } from '../../core/ports/commands';

/** What the bus forwards to: in production the core's Simulation. */
export interface CommandTarget {
  submit(command: Command): CommandResult;
}

export class CommandBus implements CommandSink {
  private last: CommandResult = { ok: true };

  constructor(private readonly target: CommandTarget) {}

  dispatch(command: Command): CommandResult {
    this.last = this.target.submit(command);
    return this.last;
  }

  /** Result of the most recent dispatch (for UI feedback such as "Not enough gold"). */
  get lastResult(): CommandResult {
    return this.last;
  }
}
