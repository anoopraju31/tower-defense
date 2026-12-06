// Spec: SIM-09 §WaveSpawnerSystem. Clear check, auto start, then spawning, in that order.
import type { System } from '../ports/system';
import { startNextWave, WAVE_CLEAR_SCORE_PER_WAVE } from '../waves/wave-state';
import { spawnEnemy } from '../world/spawn';
import type { World } from '../world/world';
import { SystemIds } from './system-ids';

export class WaveSpawnerSystem implements System {
  readonly id = SystemIds.WaveSpawner;
  readonly name = 'WaveSpawner';

  update(world: World): void {
    const waves = world.waves;
    const list = waves.set.waves;

    // 1. Clear check (alive counts were updated by last tick's Cleanup).
    for (let w = 1; w <= waves.started; w++) {
      if (waves.cleared[w] || waves.alive[w]! > 0) continue;
      if (w === waves.started && waves.spawning) continue;
      waves.cleared[w] = 1;
      waves.clearedCount++;
      world.economy.money += list[w - 1]!.clearBonus;
      world.economy.score += WAVE_CLEAR_SCORE_PER_WAVE * w;
      world.events.emit({ type: 'WaveCleared', tick: world.tick, wave: w });
    }
    if (list.length > 0 && waves.clearedCount === list.length) {
      world.status = 'won';
      world.events.emit({ type: 'GameWon', tick: world.tick, score: world.economy.score });
      return;
    }

    // 2. Auto start.
    if (!waves.spawning && waves.nextStartTick >= 0 && world.tick >= waves.nextStartTick) {
      startNextWave(world, false);
    }

    // 3. Spawn due entries of the current wave.
    if (!waves.spawning) return;
    const wave = list[waves.started - 1]!;
    const entries = wave.entries;
    while (
      waves.cursor < entries.length &&
      waves.activeStartTick + entries[waves.cursor]!.offset <= world.tick
    ) {
      const entry = entries[waves.cursor]!;
      const path = entry.path >= 0 ? entry.path : world.rng.nextInt(world.map.paths.length);
      spawnEnemy(world, entry.enemy, path, wave.hpScale, wave.number); // full store: skipped, still counted
      waves.cursor++;
    }
    if (waves.cursor === entries.length) {
      waves.spawning = false;
      waves.nextStartTick = waves.started < list.length ? world.tick + waves.set.breakTicks : -1;
    }
  }
}
