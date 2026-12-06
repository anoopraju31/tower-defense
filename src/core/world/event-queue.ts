// Spec: APP-02 §Events, ADR-006. Buffers core events during ticks; the app drains it once per frame.
import type { EventSink, GameEvent } from '../ports/events';

export class EventQueue implements EventSink {
  private buffer: GameEvent[] = [];

  emit(event: GameEvent): void {
    this.buffer.push(event);
  }

  get size(): number {
    return this.buffer.length;
  }

  /** Hands every buffered event to `deliver` in emission order and empties the queue. */
  drain(deliver: (event: GameEvent) => void): void {
    const events = this.buffer;
    this.buffer = [];
    for (const event of events) deliver(event);
  }

  clear(): void {
    this.buffer.length = 0;
  }
}
