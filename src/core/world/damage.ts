// Spec: SIM-07 §Damage, SIM-10. The single place enemies take damage and die.
import type { EnemyRecord } from './records';
import { spawnEnemyAt } from './spawn';
import type { World } from './world';

/** Armor never reduces a hit below this fraction of its damage (DATA-03 invariant 1). */
export const MIN_DAMAGE_FRACTION = 0.25;
/** Distance between split children along the path, world units. */
export const SPLIT_SPACING = 8;

/** Damage after armor: `max(amount - armor, 25% of amount)`, or the full amount when piercing. */
export function effectiveDamage(amount: number, armor: number, pierce: boolean): number {
  if (pierce || armor <= 0) return amount;
  return Math.max(amount - armor, amount * MIN_DAMAGE_FRACTION);
}

/**
 * Applies damage; on the killing blow pays reward and score, emits EnemyKilled, and splits, exactly once
 * (SIM-07 invariant 1). `pierce`: armor piercing (sniper, burn).
 */
export function damageEnemy(world: World, enemy: EnemyRecord, amount: number, pierce = false): void {
  if (!enemy.alive) return;
  enemy.hp -= effectiveDamage(amount, enemy.armor, pierce);
  if (enemy.hp > 0) return;
  enemy.alive = false;
  world.economy.money += enemy.reward;
  world.economy.score += enemy.score;
  const def = world.content.enemies[enemy.type]!;
  world.events.emit({
    type: 'EnemyKilled',
    tick: world.tick,
    enemyId: enemy.id,
    enemyType: def.id,
    reward: enemy.reward,
    x: enemy.x,
    y: enemy.y,
  });
  if (def.splitInto >= 0) split(world, enemy, def.splitInto, def.splitCount, enemy.maxHp / def.hp);
}

/** Children appear behind the parent on its path, inherit its wave and hp scale. A full store skips them. */
function split(world: World, parent: EnemyRecord, into: number, count: number, hpScale: number): void {
  for (let i = 0; i < count; i++) {
    const progress = Math.max(0, parent.progress - SPLIT_SPACING * i);
    spawnEnemyAt(world, into, parent.path, progress, hpScale, parent.wave);
  }
}
