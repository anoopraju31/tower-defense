// Spec: SIM-07 §Hit, SIM-10. The single place enemies take damage and die (reused by AttackBehaviors in 3.2).
import type { EnemyRecord } from './records';
import type { World } from './world';

/**
 * Applies damage; on the killing blow pays reward and score and emits EnemyKilled exactly once (invariant 1).
 * `pierce`: armor piercing (sniper, burn). Armor itself arrives in step 3.3.
 */
export function damageEnemy(world: World, enemy: EnemyRecord, amount: number, pierce = false): void {
  void pierce;
  if (!enemy.alive) return;
  enemy.hp -= amount;
  if (enemy.hp > 0) return;
  enemy.alive = false;
  world.economy.money += enemy.reward;
  world.economy.score += enemy.score;
  world.events.emit({
    type: 'EnemyKilled',
    tick: world.tick,
    enemyId: enemy.id,
    enemyType: world.content.enemies[enemy.type]!.id,
    reward: enemy.reward,
    x: enemy.x,
    y: enemy.y,
  });
}
