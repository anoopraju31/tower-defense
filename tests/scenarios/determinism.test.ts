// Spec: SIM-11 (determinism), SIM-01 invariant 3 (refresh-rate independence). Phase 1 gate evidence.
import { describe, expect, it } from 'vitest';
import { ManualScheduler } from '../../src/adapters/scheduler/manual-scheduler';
import { GameLoop } from '../../src/app/loop/game-loop';
import { hashWorld } from '../../src/core/world/world-hash';
import { makeTestSimulation } from '../helpers/fixtures';
import { makeScenario, SCENARIO_MONEY, SCENARIO_SCHEDULE } from '../helpers/scenario';

const TICKS = 2400; // 40 s of game time

function runHeadless(seed: number): { hashes: number[]; final: number } {
  const s = makeScenario(seed);
  const hashes: number[] = [];
  for (let i = 0; i < TICKS; i++) {
    s.tick();
    if (i % 100 === 0) hashes.push(hashWorld(s.world));
  }
  return { hashes, final: hashWorld(s.world) };
}

describe('SIM-11 determinism', () => {
  it('same seed + same commands => identical hash at every checkpoint (invariant 1)', () => {
    expect(runHeadless(1)).toEqual(runHeadless(1));
  });

  it('a different seed changes the outcome where randomness is used (invariant 3)', () => {
    expect(runHeadless(2).final).not.toBe(runHeadless(1).final);
  });

  it('hash is sensitive to tiny state changes', () => {
    const a = makeScenario(1);
    const b = makeScenario(1);
    for (let i = 0; i < 200; i++) {
      a.tick();
      b.tick();
    }
    expect(hashWorld(a.world)).toBe(hashWorld(b.world));
    b.world.enemies.items[0]!.progress += 1e-9;
    expect(hashWorld(a.world)).not.toBe(hashWorld(b.world));
  });

  it.each([
    [60, 1],
    [120, 1],
    [144, 1],
    [144, 3],
    [30, 2],
  ])(
    'GameLoop at %i Hz, speed %ix reaches the same state as headless stepping (invariant 2)',
    (hz, speed) => {
      const s = makeScenario(1);
      const scheduler = new ManualScheduler();
      const loop = new GameLoop({ scheduler, onTick: s.tick, onFrame: () => {}, maxStepsPerFrame: 16 });
      loop.speed = speed;
      loop.start();
      scheduler.frame(0);
      const seconds = TICKS / 60 / speed;
      scheduler.runAtHz(hz, Math.round(seconds * hz));
      expect(loop.totalTicks).toBe(TICKS);
      expect(hashWorld(s.world)).toBe(runHeadless(1).final);
    },
  );

  it('replaying the command log on a fresh world reproduces the game exactly', () => {
    const original = makeScenario(7);
    for (let i = 0; i < TICKS; i++) original.tick();
    const log = original.sim.log;
    expect(log.length).toBeGreaterThan(4);

    const replay = makeTestSimulation({
      seed: 7,
      schedule: SCENARIO_SCHEDULE,
      config: { startingMoney: SCENARIO_MONEY },
    });
    let cursor = 0;
    for (let i = 0; i < TICKS; i++) {
      while (cursor < log.length && log[cursor]!.tick === replay.world.tick) {
        replay.sim.submit(log[cursor]!.command);
        cursor++;
      }
      replay.sim.step();
    }
    expect(cursor).toBe(log.length);
    expect(hashWorld(replay.world)).toBe(hashWorld(original.world));
  });
});
