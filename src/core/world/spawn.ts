// Spec: SIM-02, SIM-07. Creates an enemy of a content type at the start of a path.
import type { World } from './world';
import type { EnemyRecord } from './records';

const scratch = { x: 0, y: 0 };

/** Returns the new enemy, or undefined when the store is full (spawn refused, never a crash: ADR-003). */
export function spawnEnemy(world: World, typeIndex: number, pathIndex: number): EnemyRecord | undefined {
  const def = world.content.enemies[typeIndex];
  const path = world.map.paths[pathIndex];
  if (!def) throw new RangeError(`Unknown enemy type index ${typeIndex}`);
  if (!path) throw new RangeError(`Unknown path index ${pathIndex}`);
  const enemy = world.enemies.add();
  if (!enemy) return undefined;
  path.positionAt(0, scratch);
  enemy.type = typeIndex;
  enemy.path = pathIndex;
  enemy.progress = 0;
  enemy.x = enemy.prevX = scratch.x;
  enemy.y = enemy.prevY = scratch.y;
  enemy.hp = enemy.maxHp = def.hp;
  enemy.speed = def.speed;
  enemy.radius = def.radius;
  enemy.reward = def.reward;
  enemy.score = def.score;
  enemy.leakDamage = def.leakDamage;
  enemy.alive = true;
  return enemy;
}
