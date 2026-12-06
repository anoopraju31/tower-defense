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
  // Baseline foot soldier.
  { id: 'grunt', name: 'Grunt', hp: 30, speed: 45, radius: 9, reward: 5, score: 10, leakDamage: 1 },
  // Fast and fragile: slow it or out-shoot it.
  { id: 'runner', name: 'Runner', hp: 18, speed: 85, radius: 7, reward: 4, score: 8, leakDamage: 1 },
  // Slow, tough, armored: rapid fire bounces off, snipers pierce.
  {
    id: 'tank',
    name: 'Tank',
    hp: 160,
    speed: 26,
    radius: 13,
    reward: 15,
    score: 40,
    leakDamage: 3,
    armor: 6,
  },
  // Tiny and numerous: area damage.
  { id: 'swarmer', name: 'Swarmer', hp: 8, speed: 70, radius: 5, reward: 1, score: 3, leakDamage: 1 },
  // Bursts into swarmers when killed.
  {
    id: 'splitter',
    name: 'Splitter',
    hp: 70,
    speed: 40,
    radius: 11,
    reward: 8,
    score: 20,
    leakDamage: 2,
    split: { into: 'swarmer', count: 3 },
  },
  // Every 10th wave. Huge, armored, shrugs off most of a slow.
  {
    id: 'boss',
    name: 'Boss',
    hp: 1800,
    speed: 20,
    radius: 20,
    reward: 150,
    score: 500,
    leakDamage: 10,
    armor: 10,
    slowResist: 0.6,
    boss: true,
  },
];
