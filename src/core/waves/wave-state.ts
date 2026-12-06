// Spec: SIM-09. Compiled waves (from DATA-04 content) and the runtime wave state.
import type { WaveKind } from '../content/types';
import type { World } from '../world/world';

/** One scheduled spawn inside a wave. */
export interface WaveSpawn {
  /** Ticks after the wave starts. */
  readonly offset: number;
  /** Index into `content.enemies`. */
  readonly enemy: number;
  /** Index into `map.paths`, or -1 to pick one with the seeded RNG. */
  readonly path: number;
}

export interface CompiledWave {
  /** 1-based. */
  readonly number: number;
  readonly kind: WaveKind;
  readonly hpScale: number;
  readonly clearBonus: number;
  /** Sorted by offset (ties keep group order). */
  readonly entries: readonly WaveSpawn[];
}

export interface WaveSet {
  readonly firstWaveDelayTicks: number;
  readonly breakTicks: number;
  readonly earlyCallBonusPerSecond: number;
  readonly waves: readonly CompiledWave[];
}

export const EMPTY_WAVE_SET: WaveSet = Object.freeze({
  firstWaveDelayTicks: 0,
  breakTicks: 0,
  earlyCallBonusPerSecond: 0,
  waves: Object.freeze([]),
});

/** Score for clearing wave `w` (SIM-10). */
export const WAVE_CLEAR_SCORE_PER_WAVE = 25;

export interface WaveState {
  readonly set: WaveSet;
  /** Waves started so far = current wave number (0 before the first). */
  started: number;
  /** The current wave still has entries to spawn. */
  spawning: boolean;
  activeStartTick: number;
  /** Next entry of the current wave to spawn. */
  cursor: number;
  /** Tick the next wave starts by itself; -1 while spawning or when no wave is left. */
  nextStartTick: number;
  /** Living enemies per wave number (index 0: enemies not spawned by a wave). */
  readonly alive: Int32Array;
  readonly cleared: Uint8Array;
  clearedCount: number;
}

export function createWaveState(set: WaveSet): WaveState {
  const total = set.waves.length;
  return {
    set,
    started: 0,
    spawning: false,
    activeStartTick: 0,
    cursor: 0,
    nextStartTick: total > 0 ? set.firstWaveDelayTicks : -1,
    alive: new Int32Array(total + 1),
    cleared: new Uint8Array(total + 1),
    clearedCount: 0,
  };
}

/** Starts the next wave now (SIM-09). Callers check that one exists and none is spawning. */
export function startNextWave(world: World, calledEarly: boolean): void {
  const waves = world.waves;
  let earlyBonus = 0;
  if (calledEarly && waves.nextStartTick > world.tick) {
    earlyBonus = Math.floor(((waves.nextStartTick - world.tick) / 60) * waves.set.earlyCallBonusPerSecond);
    world.economy.money += earlyBonus;
  }
  waves.started++;
  waves.activeStartTick = world.tick;
  waves.cursor = 0;
  waves.spawning = true;
  waves.nextStartTick = -1;
  world.events.emit({ type: 'WaveStarted', tick: world.tick, wave: waves.started, calledEarly, earlyBonus });
}
