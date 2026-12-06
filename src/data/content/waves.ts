// Spec: DATA-04. Generates the campaign's waves from a few constants (pure, deterministic, no RNG).
import type { WaveDef, WaveGroupDef, WaveKind, WaveSetDef } from '../../core/content/types';

export interface WaveGeneratorParams {
  readonly count: number;
  /** budget(w) = round(budgetBase * budgetGrowth^(w-1) + budgetLinear * w), in threat points. */
  readonly budgetBase: number;
  readonly budgetGrowth: number;
  readonly budgetLinear: number;
  /** hpScale(w) = hpGrowth^(w-1). */
  readonly hpGrowth: number;
  readonly firstWaveDelayTicks: number;
  readonly breakTicks: number;
  readonly earlyCallBonusPerSecond: number;
  /** clearBonus(w) = clearBonusBase + clearBonusPerWave * w. */
  readonly clearBonusBase: number;
  readonly clearBonusPerWave: number;
}

export const DEFAULT_WAVE_PARAMS: WaveGeneratorParams = {
  count: 50,
  budgetBase: 10,
  budgetGrowth: 1.07,
  budgetLinear: 2,
  hpGrowth: 1.045,
  firstWaveDelayTicks: 600,
  breakTicks: 600,
  earlyCallBonusPerSecond: 2,
  clearBonusBase: 20,
  clearBonusPerWave: 3,
};

/**
 * Threat cost per enemy (how much budget one spawn uses). Roughly hp / 30, counting split children, with armor and
 * speed pushing it up, so a budget point means about the same difficulty whatever the mix.
 */
export const THREAT: Readonly<Record<string, number>> = {
  grunt: 1,
  runner: 0.8,
  tank: 5.5,
  swarmer: 0.3,
  splitter: 3.2,
  boss: 60,
};

/** Ticks between spawns of one group (shrinks a little with the wave number). */
const INTERVAL: Readonly<Record<string, number>> = {
  grunt: 36,
  runner: 24,
  tank: 70,
  swarmer: 10,
  splitter: 50,
  boss: 180,
};

/** First wave each enemy may appear in (normal waves). */
const UNLOCK: ReadonlyArray<readonly [string, number]> = [
  ['grunt', 1],
  ['runner', 3],
  ['tank', 6],
  ['swarmer', 8],
  ['splitter', 12],
];

const GROUP_GAP_TICKS = 60;

export function budget(w: number, p: WaveGeneratorParams = DEFAULT_WAVE_PARAMS): number {
  return Math.round(p.budgetBase * Math.pow(p.budgetGrowth, w - 1) + p.budgetLinear * w);
}

export function waveKind(w: number): WaveKind {
  if (w % 10 === 0) return 'boss';
  if (w % 5 === 0) return w % 20 === 5 ? 'swarm' : 'armored'; // 5, 25, 45: swarm; 15, 35: armored
  return 'normal';
}

/** Budget shares per enemy for wave `w`. Shares sum to the wave's budget. */
function composition(w: number, total: number): Array<[string, number]> {
  const unlocked = UNLOCK.filter(([, from]) => w >= from).map(([id]) => id);
  switch (waveKind(w)) {
    case 'swarm':
      return w >= 8
        ? [
            ['swarmer', total * 0.7],
            ['runner', total * 0.3],
          ]
        : [['runner', total]];
    case 'armored':
      return [
        ['tank', total * 0.7],
        ['grunt', total * 0.3],
      ];
    case 'boss': {
      const bosses = w / 10;
      const escorts = Math.max(0, total - bosses * THREAT.boss!);
      return [
        ['boss', bosses * THREAT.boss!],
        ['tank', escorts * 0.4],
        ['runner', escorts * 0.6],
      ];
    }
    case 'normal': {
      // Every unlocked enemy appears; a rotating "theme" enemy gets triple weight so waves feel different.
      const theme = unlocked[w % unlocked.length]!;
      const weights = unlocked.map((id): [string, number] => [id, id === theme ? 3 : 1]);
      const sum = weights.reduce((acc, [, weight]) => acc + weight, 0);
      return weights.map(([id, weight]): [string, number] => [id, (total * weight) / sum]);
    }
  }
}

export function generateWave(w: number, p: WaveGeneratorParams = DEFAULT_WAVE_PARAMS): WaveDef {
  const pace = Math.max(0.5, 1 - 0.01 * w);
  const groups: WaveGroupDef[] = [];
  let delay = 0;
  for (const [enemy, share] of composition(w, budget(w, p))) {
    const count = Math.max(1, Math.floor(share / THREAT[enemy]!));
    const intervalTicks = Math.round(INTERVAL[enemy]! * pace);
    groups.push({ enemy, count, intervalTicks, delayTicks: delay, path: -1 });
    delay += (count - 1) * intervalTicks + GROUP_GAP_TICKS;
  }
  return {
    kind: waveKind(w),
    hpScale: Math.pow(p.hpGrowth, w - 1),
    clearBonus: p.clearBonusBase + p.clearBonusPerWave * w,
    groups,
  };
}

export function generateWaves(overrides: Partial<WaveGeneratorParams> = {}): WaveSetDef {
  const p = { ...DEFAULT_WAVE_PARAMS, ...overrides };
  const waves: WaveDef[] = [];
  for (let w = 1; w <= p.count; w++) waves.push(generateWave(w, p));
  return {
    firstWaveDelayTicks: p.firstWaveDelayTicks,
    breakTicks: p.breakTicks,
    earlyCallBonusPerSecond: p.earlyCallBonusPerSecond,
    waves,
  };
}
