// Spec: DATA-04 §Balance criteria (Q5, F18). Bots play the shipped game headlessly through commands.
// Each balanced game simulates ~2,300 s of game time (~140k ticks) on the baseline core in a few seconds.
import { describe, expect, it } from 'vitest';
import { balancedBot, naiveBot, playGame } from './bots';
import type { GameResult } from './bots';
import { makeGame } from './game';

const SEEDS = [1, 2, 3];

function play(seed: number, bot: typeof balancedBot): GameResult {
  const { sim, world } = makeGame(seed);
  return playGame(sim, bot(world));
}

describe('DATA-04 balance', () => {
  const balanced = SEEDS.map((seed) => play(seed, balancedBot));
  const naive = SEEDS.map((seed) => play(seed, naiveBot));

  it.each(SEEDS.map((seed, i) => [seed, i]))('bot A (balanced) wins all 50 waves, seed %i', (_seed, i) => {
    const r = balanced[i]!;
    expect(r.status).toBe('won');
    expect(r.wave).toBe(50);
  });

  it.each(SEEDS.map((seed, i) => [seed, i]))('bot B (naive) loses before wave 30, seed %i', (_seed, i) => {
    const r = naive[i]!;
    expect(r.status).toBe('lost');
    expect(r.wave).toBeLessThan(30);
  });

  it('not trivial: bot A takes damage, and only late (difficulty rises over the campaign)', () => {
    for (const r of balanced) {
      expect(r.health).toBeLessThan(20);
      const firstDamage = r.healthByWave.findIndex((h) => h < 20) + 1;
      expect(firstDamage).toBeGreaterThanOrEqual(30);
    }
  });
}, 120_000);
