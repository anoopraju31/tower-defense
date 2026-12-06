// Spec: APP-02 §Events (EventBus) and §App (CommandBus).
import { describe, expect, it, vi } from 'vitest';
import { CommandBus } from '../../src/app/commands/command-bus';
import { EventBus } from '../../src/app/events/event-bus';
import type { GameEvent } from '../../src/core/ports/events';
import { EventQueue } from '../../src/core/world/event-queue';

const cleared = (wave: number): GameEvent => ({ type: 'WaveCleared', tick: wave, wave });
const won: GameEvent = { type: 'GameWon', tick: 9, score: 100 };

describe('APP-02 EventBus', () => {
  it('delivers each event once, in order, to subscribers of its type (invariant 5)', () => {
    const bus = new EventBus();
    const queue = new EventQueue();
    const seen: string[] = [];
    bus.subscribe('WaveCleared', (e) => seen.push(`cleared ${e.wave}`));
    bus.subscribe('GameWon', (e) => seen.push(`won ${e.score}`));
    queue.emit(cleared(1));
    queue.emit(won);
    queue.emit(cleared(2));
    bus.flush(queue);
    bus.flush(queue);
    expect(seen).toEqual(['cleared 1', 'won 100', 'cleared 2']);
  });

  it('unsubscribe stops delivery, including mid-flush', () => {
    const bus = new EventBus();
    const queue = new EventQueue();
    const handler = vi.fn();
    const unsubscribe = bus.subscribe('WaveCleared', (e) => {
      handler(e);
      unsubscribe();
    });
    queue.emit(cleared(1));
    queue.emit(cleared(2));
    bus.flush(queue);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('events with no subscribers are dropped silently', () => {
    const bus = new EventBus();
    const queue = new EventQueue();
    queue.emit(won);
    expect(() => bus.flush(queue)).not.toThrow();
    expect(queue.size).toBe(0);
  });
});

describe('APP-02 CommandBus', () => {
  it('forwards to the target and remembers the last result', () => {
    const submit = vi
      .fn()
      .mockReturnValueOnce({ ok: true })
      .mockReturnValueOnce({ ok: false, reason: 'max-tier' });
    const bus = new CommandBus({ submit });
    expect(bus.dispatch({ type: 'CallNextWave' })).toEqual({ ok: true });
    expect(bus.dispatch({ type: 'UpgradeTower', towerId: 1 })).toEqual({ ok: false, reason: 'max-tier' });
    expect(bus.lastResult).toEqual({ ok: false, reason: 'max-tier' });
    expect(submit).toHaveBeenCalledTimes(2);
  });
});
