// Spec: APP-02 §Events. Delivers core events to app/UI subscribers once per frame, in emission order.
import type { EventQueue } from '../../core/world/event-queue';
import type { EventSource, GameEvent, GameEventType, Unsubscribe } from '../../core/ports/events';

type AnyHandler = (event: GameEvent) => void;

export class EventBus implements EventSource {
  private readonly handlers = new Map<GameEventType, Set<AnyHandler>>();

  subscribe<T extends GameEventType>(
    type: T,
    handler: (event: Extract<GameEvent, { type: T }>) => void,
  ): Unsubscribe {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    const h = handler as AnyHandler;
    set.add(h);
    return () => {
      set.delete(h);
    };
  }

  /** Drains the core's event queue to subscribers. Called once per frame, after ticking. */
  flush(queue: Pick<EventQueue, 'drain'>): void {
    queue.drain((event) => {
      const set = this.handlers.get(event.type);
      if (set) for (const handler of set) handler(event);
    });
  }

  clear(): void {
    this.handlers.clear();
  }
}
