// Spec: DATA-01..03. The game's tower and enemy catalogs (raw, validated by buildContent at load).
// Towers complete in 3.2 (DATA-02), enemies in 3.3 (DATA-03); 3.6 tunes the numbers.
// Ranges and radii are world units (tile = 32); speeds are world units per second; cooldowns are ticks (60 Hz).
import type { EnemyTypeDef, TowerTypeDef } from '../../core/content/types';

export const TOWERS: readonly TowerTypeDef[] = [
  {
    // Cheap single-target DPS. Weak against armor.
    id: 'rapid',
    name: 'Rapid',
    behavior: 'projectile',
    tiers: [
      { cost: 50, damage: 5, range: 100, cooldownTicks: 12, projectileSpeed: 520 },
      { cost: 45, damage: 8, range: 110, cooldownTicks: 10, projectileSpeed: 560 },
      { cost: 100, damage: 13, range: 122, cooldownTicks: 8, projectileSpeed: 600 },
    ],
  },
  {
    // Area damage against groups. Tier 3 shells set enemies on fire.
    id: 'cannon',
    name: 'Cannon',
    behavior: 'splash',
    tiers: [
      { cost: 100, damage: 16, range: 130, cooldownTicks: 60, projectileSpeed: 360, splashRadius: 40 },
      { cost: 85, damage: 28, range: 140, cooldownTicks: 54, projectileSpeed: 380, splashRadius: 48 },
      {
        cost: 170,
        damage: 46,
        range: 150,
        cooldownTicks: 48,
        projectileSpeed: 400,
        splashRadius: 56,
        burn: { dps: 8, ticks: 120 },
      },
    ],
  },
  {
    // Hits everything in range at once and slows it.
    id: 'frost',
    name: 'Frost',
    behavior: 'pulse',
    tiers: [
      { cost: 80, damage: 3, range: 88, cooldownTicks: 45, slow: { factor: 0.35, ticks: 90 } },
      { cost: 70, damage: 6, range: 98, cooldownTicks: 42, slow: { factor: 0.45, ticks: 105 } },
      { cost: 140, damage: 11, range: 110, cooldownTicks: 38, slow: { factor: 0.55, ticks: 120 } },
    ],
  },
  {
    // Very long range, slow, huge armor-piercing hits.
    id: 'sniper',
    name: 'Sniper',
    behavior: 'hitscan',
    tiers: [
      { cost: 125, damage: 60, range: 260, cooldownTicks: 90, armorPiercing: true },
      { cost: 120, damage: 110, range: 300, cooldownTicks: 80, armorPiercing: true },
      { cost: 220, damage: 200, range: 340, cooldownTicks: 70, armorPiercing: true },
    ],
  },
];

export const ENEMIES: readonly EnemyTypeDef[] = [
  { id: 'grunt', name: 'Grunt', hp: 20, speed: 48, radius: 9, reward: 4, score: 10, leakDamage: 1 },
  { id: 'runner', name: 'Runner', hp: 10, speed: 90, radius: 7, reward: 3, score: 8, leakDamage: 1 },
  { id: 'tank', name: 'Tank', hp: 120, speed: 28, radius: 13, reward: 15, score: 40, leakDamage: 3 },
];
