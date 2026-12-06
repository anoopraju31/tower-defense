// Showcase scenario: the normal campaign with a pre-built defense, for screenshots and demos (flag scenario=showcase).
import type { Command } from '../../core/ports/commands';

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
