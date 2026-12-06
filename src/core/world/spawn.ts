// Spec: SIM-02, SIM-07, SIM-09. Creates an enemy of a content type on a path.
import type { World } from './world';
import type { EnemyRecord } from './records';

const scratch = { x: 0, y: 0 };

/** Spawns at the start of the path. Returns undefined when the store is full (refused, never a crash: ADR-003). */
export function spawnEnemy(
  world: World,
  typeIndex: number,
  pathIndex: number,
  hpScale = 1,
  wave = 0,
): EnemyRecord | undefined {
  return spawnEnemyAt(world, typeIndex, pathIndex, 0, hpScale, wave);
}

/** Spawns at a distance along the path (split children). `hpScale` multiplies the type's hp (wave scaling). */
export function spawnEnemyAt(
  world: World,
  typeIndex: number,
  pathIndex: number,
  progress: number,
  hpScale: number,
  wave: number,
): EnemyRecord | undefined {
  const def = world.content.enemies[typeIndex];
  const path = world.map.paths[pathIndex];
  if (!def) throw new RangeError(`Unknown enemy type index ${typeIndex}`);
  if (!path) throw new RangeError(`Unknown path index ${pathIndex}`);
  const enemy = world.enemies.add();
  if (!enemy) return undefined;
  path.positionAt(progress, scratch);
  enemy.type = typeIndex;
  enemy.path = pathIndex;
  enemy.progress = progress;
  enemy.x = enemy.prevX = scratch.x;
  enemy.y = enemy.prevY = scratch.y;
  enemy.hp = enemy.maxHp = def.hp * hpScale;
  enemy.speed = def.speed;
  enemy.radius = def.radius;
  enemy.reward = def.reward;
  enemy.score = def.score;
  enemy.leakDamage = def.leakDamage;
  enemy.armor = def.armor;
  enemy.slowResist = def.slowResist;
  enemy.wave = wave;
  enemy.slow = 0;
  enemy.slowTicks = 0;
  enemy.burnStacks = 0;
  enemy.burnDps = 0;
  enemy.burnTicks = 0;
  enemy.alive = true;
  world.waves.alive[wave]!++; // SIM-09 invariant 4 (decremented by Cleanup)
  return enemy;
}
