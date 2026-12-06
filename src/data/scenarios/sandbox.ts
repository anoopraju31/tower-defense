// PLACEHOLDER spawn stream for Phases 1-2 (replaced by waves, SIM-09, in step 3.5).
import type { Command } from '../../core/ports/commands';
import type { SpawnEntry } from '../../core/world/world';

/** A steady mixed stream of enemies on random paths (~45 minutes). */
export function sandboxSchedule(count = 3600): SpawnEntry[] {
  return Array.from({ length: count }, (_, i) => ({
    tick: 120 + i * 45,
    enemy: i % 10 === 9 ? 2 : i % 3 === 1 ? 1 : 0,
    path: -1,
  }));
}

/** Showcase: pre-built defense along both paths of the meadow map, for screenshots and demos. */
export const SHOWCASE_MONEY = 2000;
export const SHOWCASE_COMMANDS: readonly Command[] = (
  [
    ['rapid', 13, 8],
    ['cannon', 11, 15],
    ['frost', 27, 12],
    ['rapid', 29, 10],
    ['cannon', 45, 12],
    ['sniper', 43, 18],
    ['rapid', 19, 30],
    ['cannon', 17, 28],
    ['frost', 35, 30],
    ['rapid', 49, 26],
    ['cannon', 51, 22],
    ['sniper', 56, 24],
  ] as const
).map(([towerType, tileX, tileY]) => ({ type: 'PlaceTower', towerType, tileX, tileY }));
