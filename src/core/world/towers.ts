// Spec: SIM-02, APP-02. Tower creation and tier stats; used by command handlers (1.8) and tests.
import { NO_ENTITY } from '../constants';
import type { TowerTier } from '../content/types';
import type { TowerRecord } from './records';
import type { World } from './world';

export function applyTier(tower: TowerRecord, tier: number, def: TowerTier): void {
  tower.tier = tier;
  tower.damage = def.damage;
  tower.range = def.range;
  tower.cooldownTicks = def.cooldownTicks;
  tower.projectileSpeed = def.projectileSpeed;
}

/**
 * Creates a tier-1 tower on a tile and marks the tile occupied. No validation and no money change: callers
 * (command handlers) validate first. Returns undefined when the store is full.
 */
export function createTower(
  world: World,
  typeIndex: number,
  tileX: number,
  tileY: number,
): TowerRecord | undefined {
  const def = world.content.towers[typeIndex];
  if (!def) throw new RangeError(`Unknown tower type index ${typeIndex}`);
  const tower = world.towers.add();
  if (!tower) return undefined;
  tower.type = typeIndex;
  tower.tileX = tileX;
  tower.tileY = tileY;
  tower.x = world.map.tileCenterX(tileX);
  tower.y = world.map.tileCenterY(tileY);
  tower.cooldownLeft = 0;
  tower.targetId = NO_ENTITY;
  tower.mode = 'first';
  tower.firedTick = -1;
  tower.invested = def.tiers[0]!.cost;
  applyTier(tower, 1, def.tiers[0]!);
  world.towerAt[tileY * world.map.width + tileX] = tower.id;
  return tower;
}
