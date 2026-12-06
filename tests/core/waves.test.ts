// Spec: SIM-09 (runtime), DATA-04 (generator).
import { describe, expect, it } from 'vitest';
import type { WaveDef } from '../../src/core/content/types';
import type { GameEvent } from '../../src/core/ports/events';
import { damageEnemy } from '../../src/core/world/damage';
import type { World } from '../../src/core/world/world';
import { loadGameContent } from '../../src/data/content';
import { ENEMIES } from '../../src/data/content/catalog';
import { budget, generateWaves, THREAT, waveKind } from '../../src/data/content/waves';
import { makeTestSimulation, testWaves } from '../helpers/fixtures';

const W1: WaveDef = {
  kind: 'normal',
  hpScale: 2,
  clearBonus: 11,
  groups: [{ enemy: 'grunt', count: 3, intervalTicks: 10, delayTicks: 0, path: 0 }],
};
const W2: WaveDef = {
  kind: 'normal',
  hpScale: 1,
  clearBonus: 12,
  groups: [{ enemy: 'runner', count: 2, intervalTicks: 5, delayTicks: 0, path: 1 }],
};
const W3: WaveDef = {
  kind: 'boss',
  hpScale: 1,
  clearBonus: 13,
  groups: [{ enemy: 'tank', count: 1, intervalTicks: 0, delayTicks: 0, path: 0 }],
};

function setup(waves: WaveDef[] = [W1, W2, W3], config = {}) {
  const ctx = makeTestSimulation({
    waves: testWaves(waves, { firstWaveDelayTicks: 30, breakTicks: 20, earlyCallBonusPerSecond: 6 }),
    config,
  });
  const log: GameEvent[] = [];
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      ctx.sim.step();
      ctx.events.drain((e) => log.push(e));
    }
  };
  const of = <T extends GameEvent['type']>(type: T) =>
    log.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
  return { ...ctx, log, step, of };
}

function killAll(world: World): void {
  for (const e of world.enemies.items) damageEnemy(world, e, 1e9, true);
}

describe('SIM-09 wave timing and spawning', () => {
  it('the first wave starts after firstWaveDelayTicks; entries spawn at their offsets', () => {
    const { world, step, of } = setup();
    step(30); // ticks 0..29
    expect(of('WaveStarted')).toEqual([]);
    step(1); // tick 30
    expect(of('WaveStarted')).toEqual([
      { type: 'WaveStarted', tick: 30, wave: 1, calledEarly: false, earlyBonus: 0 },
    ]);
    expect(world.enemies.count).toBe(1);
    step(10); // tick 40
    expect(world.enemies.count).toBe(2);
    step(10); // tick 50: last entry
    expect(world.enemies.count).toBe(3);
    expect(world.waves.spawning).toBe(false);
    expect(world.waves.nextStartTick).toBe(50 + 20);
  });

  it('spawned enemies get the wave number and hp scale', () => {
    const { world, step } = setup();
    step(31);
    const e = world.enemies.items[0]!;
    expect([e.wave, e.maxHp, e.hp]).toEqual([1, 20, 20]); // grunt 10 hp x 2
  });

  it('the next wave starts breakTicks after the previous finished spawning, even if enemies remain', () => {
    const { world, step, of } = setup([W1, W2], { startingHealth: 100 });
    step(71); // tick 70
    expect(of('WaveStarted').map((e) => [e.wave, e.tick])).toEqual([
      [1, 30],
      [2, 70],
    ]);
    expect(world.enemies.items.some((e) => e.wave === 1 && e.alive)).toBe(true);
  });

  it('alive[w] always equals living enemies of wave w (invariant 4)', () => {
    const { sim, world, step } = setup([W1, W2, W3], { startingMoney: 1000, startingHealth: 100 });
    sim.submit({ type: 'PlaceTower', towerType: 'rapid', tileX: 4, tileY: 3 });
    for (let i = 0; i < 900; i++) {
      step();
      for (let w = 0; w <= 3; w++) {
        const living = world.enemies.items.filter((e) => e.alive && e.wave === w).length;
        const dead = world.enemies.items.filter((e) => !e.alive && e.wave === w).length; // removed next Cleanup
        expect(world.waves.alive[w]).toBe(living + dead);
      }
    }
  });
});

describe('SIM-09 clearing and victory', () => {
  it('a wave clears once, after spawning finished and none alive: bonus, score, event (invariant 2)', () => {
    const { world, step, of } = setup();
    step(41); // two of three grunts spawned
    killAll(world);
    step(1);
    expect(of('WaveCleared')).toEqual([]); // still spawning
    step(10);
    killAll(world);
    const money = world.economy.money;
    const score = world.economy.score;
    step(2); // tick 52: Cleanup removes them; tick 53: the clear check fires
    expect(of('WaveCleared')).toEqual([{ type: 'WaveCleared', tick: 53, wave: 1 }]);
    expect(world.economy.money).toBe(money + 11);
    expect(world.economy.score).toBe(score + 25);
    step(5);
    expect(of('WaveCleared')).toHaveLength(1);
  });

  it('clearing every wave wins once and freezes the world (invariant 3)', () => {
    const { world, step, of } = setup();
    for (let i = 0; i < 400 && world.status === 'playing'; i++) {
      step();
      killAll(world);
    }
    expect(world.status).toBe('won');
    expect(of('WaveCleared').map((e) => e.wave)).toEqual([1, 2, 3]);
    expect(of('GameWon')).toHaveLength(1);
    const tick = world.tick;
    step(10);
    expect(world.tick).toBe(tick);
  });

  it('overlapping waves clear independently (a later wave may clear first)', () => {
    const slow: WaveDef = { ...W1, groups: [{ ...W1.groups[0]!, count: 1 }] };
    const { world, step, of } = setup([slow, W2, W3], { startingHealth: 100 });
    step(51); // wave 1 spawned at 30, wave 2 starts at 50
    step(6);
    for (const e of world.enemies.items) if (e.wave === 2) damageEnemy(world, e, 1e9);
    step(2);
    expect(of('WaveCleared').map((e) => e.wave)).toEqual([2]);
  });

  it('with no waves at all the game is never won', () => {
    const { world, step } = setup([]);
    step(100);
    expect(world.status).toBe('playing');
  });

  it('GameLost reports the current wave', () => {
    const { world, step, of } = setup([W1, W2, W3], { startingHealth: 1 });
    step(600);
    expect(world.status).toBe('lost');
    expect(of('GameLost')[0]!.wave).toBe(world.waves.started);
    expect(world.waves.started).toBe(3); // short breaks: every wave started before the first leak
  });
});

describe('SIM-09 CallNextWave', () => {
  it('before wave 1: starts it now and pays the early bonus for the remaining delay', () => {
    const { sim, world, step, of } = setup();
    const money = world.economy.money;
    expect(sim.submit({ type: 'CallNextWave' })).toEqual({ ok: true });
    step(1);
    // 30 ticks left at tick 0 = 0.5 s x 6/s = 3.
    expect(of('WaveStarted')).toEqual([
      { type: 'WaveStarted', tick: 0, wave: 1, calledEarly: true, earlyBonus: 3 },
    ]);
    expect(world.economy.money).toBe(money + 3);
  });

  it('is rejected while a wave is spawning, and after the last wave started', () => {
    const { sim, step } = setup([W1, W3]);
    step(31);
    expect(sim.submit({ type: 'CallNextWave' })).toEqual({ ok: false, reason: 'wave-spawning' });
    step(20); // wave 1 finished spawning at tick 50
    expect(sim.submit({ type: 'CallNextWave' })).toEqual({ ok: true });
    step(1);
    expect(sim.submit({ type: 'CallNextWave' })).toEqual({ ok: false, reason: 'no-more-waves' });
  });

  it('calling after the break already ended pays no bonus', () => {
    const { world, step } = setup([W1, W2]);
    step(51);
    world.waves.nextStartTick = world.tick; // due right now
    const money = world.economy.money;
    step(1);
    expect(world.economy.money).toBe(money);
  });
});

describe('DATA-04 generated campaign', () => {
  const set = generateWaves();
  const enemyHp = Object.fromEntries(
    ENEMIES.map((e) => [
      e.id,
      e.hp + (e.split ? e.split.count * ENEMIES.find((c) => c.id === e.split!.into)!.hp : 0),
    ]),
  );
  const effectiveHp = (w: WaveDef) =>
    w.groups.reduce((s, g) => s + g.count * enemyHp[g.enemy]! * w.hpScale, 0);
  const threat = (w: WaveDef) => w.groups.reduce((s, g) => s + g.count * THREAT[g.enemy]! * w.hpScale, 0);

  it('has >= 50 waves, each spawning >= 1 enemy (F2, invariant 1); the shipped content loads them', () => {
    expect(set.waves.length).toBeGreaterThanOrEqual(50);
    for (const w of set.waves) expect(w.groups.reduce((s, g) => s + g.count, 0)).toBeGreaterThan(0);
    expect(loadGameContent().waves.waves.length).toBe(set.waves.length);
  });

  it('boss every 10th wave; swarm at 5, 25, 45; armored at 15, 35', () => {
    const kinds = set.waves.map((w, i) => [i + 1, w.kind] as const).filter(([, k]) => k !== 'normal');
    expect(kinds).toEqual([
      [5, 'swarm'],
      [10, 'boss'],
      [15, 'armored'],
      [20, 'boss'],
      [25, 'swarm'],
      [30, 'boss'],
      [35, 'armored'],
      [40, 'boss'],
      [45, 'swarm'],
      [50, 'boss'],
    ]);
    expect(waveKind(10)).toBe('boss');
    for (const w of [10, 20, 50]) {
      expect(set.waves[w - 1]!.groups.find((g) => g.enemy === 'boss')!.count).toBe(w / 10);
    }
  });

  it('difficulty increases progressively (F18, invariant 2)', () => {
    for (let w = 2; w <= 50; w++) expect(budget(w)).toBeGreaterThan(budget(w - 1));
    const normals = set.waves.filter((w) => w.kind === 'normal');
    for (let i = 1; i < normals.length; i++)
      expect(threat(normals[i]!)).toBeGreaterThanOrEqual(threat(normals[i - 1]!));
    const window = (start: number) =>
      set.waves.slice(start, start + 5).reduce((s, w) => s + effectiveHp(w), 0);
    for (let start = 5; start + 5 <= set.waves.length; start += 5) {
      expect(window(start)).toBeGreaterThan(window(start - 5));
    }
    const hps = set.waves.map(effectiveHp);
    expect(Math.max(...hps)).toBe(hps[49]);
  });

  it('is deterministic (invariant 3)', () => {
    expect(generateWaves()).toEqual(set);
  });
});
