// PLACEHOLDER content for Phases 1-2 so the game is visible and playable. Replaced by the validated catalogs
// (DATA-01..03) in steps 3.1-3.3. Ranges are in world units (tile = 32).
import type { EnemyTypeDef, TowerTypeDef } from '../core/content/types';

export const PLACEHOLDER_TOWERS: readonly TowerTypeDef[] = [
  {
    id: 'rapid',
    name: 'Rapid',
    tiers: [
      { cost: 50, damage: 4, range: 96, cooldownTicks: 12, projectileSpeed: 520 },
      { cost: 45, damage: 6, range: 108, cooldownTicks: 10, projectileSpeed: 560 },
      { cost: 90, damage: 9, range: 120, cooldownTicks: 8, projectileSpeed: 600 },
    ],
  },
  {
    id: 'cannon',
    name: 'Cannon',
    tiers: [
      { cost: 90, damage: 16, range: 144, cooldownTicks: 45, projectileSpeed: 380 },
      { cost: 80, damage: 26, range: 156, cooldownTicks: 40, projectileSpeed: 400 },
      { cost: 150, damage: 40, range: 172, cooldownTicks: 36, projectileSpeed: 420 },
    ],
  },
];

export const PLACEHOLDER_ENEMIES: readonly EnemyTypeDef[] = [
  { id: 'grunt', name: 'Grunt', hp: 20, speed: 48, radius: 9, reward: 4, score: 10, leakDamage: 1 },
  { id: 'runner', name: 'Runner', hp: 10, speed: 90, radius: 7, reward: 3, score: 8, leakDamage: 1 },
  { id: 'tank', name: 'Tank', hp: 120, speed: 28, radius: 13, reward: 15, score: 40, leakDamage: 3 },
];
