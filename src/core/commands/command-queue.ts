// Spec: APP-02. Bounded FIFO of validated commands waiting for the next tick boundary.
import type { Command } from '../ports/commands';

export class CommandQueue {
  private items: Command[] = [];

  constructor(readonly capacity = 256) {}

  get size(): number {
    return this.items.length;
  }

  /** Returns false when full. */
  push(command: Command): boolean {
    if (this.items.length >= this.capacity) return false;
    this.items.push(command);
    return true;
  }

  drain(apply: (command: Command) => void): void {
    const items = this.items;
    this.items = [];
    for (const command of items) apply(command);
  }

  clear(): void {
    this.items.length = 0;
  }
}
