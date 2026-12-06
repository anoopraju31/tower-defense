// Spec: DATA-01..03. The game's tower and enemy catalogs (raw, validated by buildContent at load).
// Step 3.1: the Phase 2 placeholder entries moved here unchanged. Steps 3.2-3.3 complete the catalogs; 3.6 tunes them.
// Ranges and radii are world units (tile = 32); speeds are world units per second; cooldowns are ticks (60 Hz).
import type { EnemyTypeDef, TowerTypeDef } from '../../core/content/types';

export const TOWERS: readonly TowerTypeDef[] = [
  {
    id: 'rapid',
    name: 'Rapid',
    behavior: 'projectile',
    tiers: [
      { cost: 50, damage: 4, range: 96, cooldownTicks: 12, projectileSpeed: 520 },
      { cost: 45, damage: 6, range: 108, cooldownTicks: 10, projectileSpeed: 560 },
      { cost: 90, damage: 9, range: 120, cooldownTicks: 8, projectileSpeed: 600 },
    ],
  },
  {
    id: 'cannon',
    name: 'Cannon',
    behavior: 'projectile',
    tiers: [
      { cost: 90, damage: 16, range: 144, cooldownTicks: 45, projectileSpeed: 380 },
      { cost: 80, damage: 26, range: 156, cooldownTicks: 40, projectileSpeed: 400 },
      { cost: 150, damage: 40, range: 172, cooldownTicks: 36, projectileSpeed: 420 },
    ],
  },
];

export const ENEMIES: readonly EnemyTypeDef[] = [
  { id: 'grunt', name: 'Grunt', hp: 20, speed: 48, radius: 9, reward: 4, score: 10, leakDamage: 1 },
  { id: 'runner', name: 'Runner', hp: 10, speed: 90, radius: 7, reward: 3, score: 8, leakDamage: 1 },
  { id: 'tank', name: 'Tank', hp: 120, speed: 28, radius: 13, reward: 15, score: 40, leakDamage: 3 },
];
