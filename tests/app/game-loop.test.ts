// Spec: SIM-01 (game loop).
import { describe, expect, it } from 'vitest';
import { ManualScheduler } from '../../src/adapters/scheduler/manual-scheduler';
import { GameLoop } from '../../src/app/loop/game-loop';
import type { FrameInfo } from '../../src/app/loop/game-loop';
import { TICK_MS } from '../../src/core/constants';

function setup(options: { maxStepsPerFrame?: number; maxFrameMs?: number } = {}) {
  const scheduler = new ManualScheduler();
  let ticks = 0;
  const frames: { alpha: number; ticks: number; droppedMs: number }[] = [];
  const loop = new GameLoop({
    scheduler,
    onTick: () => ticks++,
    onFrame: (alpha, info: FrameInfo) => frames.push({ alpha, ticks: info.ticks, droppedMs: info.droppedMs }),
    ...options,
  });
  loop.start();
  scheduler.frame(0); // first frame establishes the time base
  return { scheduler, loop, frames, ticks: () => ticks };
}

describe('SIM-01 game loop', () => {
  it.each([60, 120, 144, 75, 30])('runs exactly 120 ticks for 2 s of frames at %i Hz (invariant 3)', (hz) => {
    const { scheduler, ticks } = setup();
    scheduler.runAtHz(hz, hz * 2);
    expect(ticks()).toBe(120);
  });

  it('keeps exactly one pending frame callback; stop cancels it (invariant 1)', () => {
    const { scheduler, loop } = setup();
    loop.start();
    expect(scheduler.pendingCount).toBe(1);
    loop.stop();
    expect(scheduler.pendingCount).toBe(0);
    expect(loop.running).toBe(false);
  });

  it('pause stops ticks but frames keep rendering with frozen alpha (invariant 4)', () => {
    const { scheduler, loop, frames, ticks } = setup();
    scheduler.frame(TICK_MS * 1.5);
    expect(ticks()).toBe(1);
    const alphaBefore = frames.at(-1)!.alpha;
    loop.paused = true;
    const framesBefore = frames.length;
    scheduler.runAtHz(60, 60);
    expect(ticks()).toBe(1);
    expect(frames.length).toBe(framesBefore + 60);
    expect(frames.at(-1)!.alpha).toBeCloseTo(alphaBefore);
    loop.paused = false;
    scheduler.runAtHz(60, 60);
    expect(ticks()).toBe(61);
  });

  it('speed multiplies ticks per real second without changing tick length (invariant 5)', () => {
    const { scheduler, loop, ticks } = setup();
    loop.speed = 2;
    scheduler.runAtHz(60, 60);
    expect(ticks()).toBe(120);
    loop.speed = 0.5;
    scheduler.runAtHz(60, 60);
    expect(ticks()).toBe(150);
  });

  it('rejects invalid speeds', () => {
    const { loop } = setup();
    for (const bad of [0, -1, Number.NaN, Infinity, 9]) expect(() => (loop.speed = bad)).toThrow(RangeError);
    expect(loop.speed).toBe(1);
  });

  it('caps ticks per frame and reports dropped time instead of spiralling (invariant 6)', () => {
    const { scheduler, frames, ticks } = setup({ maxStepsPerFrame: 4 });
    scheduler.frame(TICK_MS * 10); // 10 ticks worth in one frame
    expect(ticks()).toBe(4);
    const last = frames.at(-1)!;
    expect(last.ticks).toBe(4);
    expect(last.droppedMs).toBeCloseTo(TICK_MS * 6, 6);
    expect(last.alpha).toBeLessThan(1);
    scheduler.frame(TICK_MS); // next normal frame: no backlog
    expect(ticks()).toBe(5);
  });

  it('clamps very long frames (tab switch) to maxFrameMs', () => {
    const { scheduler, frames, ticks } = setup({ maxFrameMs: 100, maxStepsPerFrame: 100 });
    scheduler.frame(10_000);
    expect(ticks()).toBe(6); // floor(100 / 16.67)
    expect(frames.at(-1)!.droppedMs).toBeCloseTo(9_900 + (100 - 6 * TICK_MS), 6);
  });

  it('treats backwards timestamps as zero elapsed', () => {
    const { scheduler, ticks } = setup();
    scheduler.frame(-50);
    expect(ticks()).toBe(0);
  });

  it('alpha is the fraction of a tick left in the accumulator, in [0, 1)', () => {
    const { scheduler, frames } = setup();
    scheduler.frame(TICK_MS * 0.25);
    expect(frames.at(-1)!.alpha).toBeCloseTo(0.25);
    scheduler.frame(TICK_MS * 0.5);
    expect(frames.at(-1)!.alpha).toBeCloseTo(0.75);
    scheduler.frame(TICK_MS * 0.5);
    expect(frames.at(-1)!.alpha).toBeCloseTo(0.25);
    for (const f of frames) {
      expect(f.alpha).toBeGreaterThanOrEqual(0);
      expect(f.alpha).toBeLessThan(1);
    }
  });

  it('stop then start does not jump time', () => {
    const { scheduler, loop, ticks } = setup();
    loop.stop();
    scheduler.frame(5_000);
    loop.start();
    scheduler.frame(5_000); // first frame after restart: time base only
    expect(ticks()).toBe(0);
    scheduler.frame(TICK_MS);
    expect(ticks()).toBe(1);
  });

  it('stepOnce runs exactly one tick even while paused', () => {
    const { loop, ticks } = setup();
    loop.paused = true;
    loop.stepOnce();
    expect(ticks()).toBe(1);
    expect(loop.totalTicks).toBe(1);
  });
});
