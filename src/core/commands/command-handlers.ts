// Spec: APP-02 §Validation rules. Pure validation + mutation for player commands.
import { NO_ENTITY } from '../constants';
import type { Command, CommandRejection, CommandResult } from '../ports/commands';
import type { World } from '../world/world';
import { startNextWave } from '../waves/wave-state';
import { applyTier, createTower } from '../world/towers';

const OK: CommandResult = { ok: true };
const reject = (reason: CommandRejection): CommandResult => ({ ok: false, reason });

/** Validates without mutating. Status (`not-playing`) is checked by Simulation.submit. */
export function validateCommand(world: World, command: Command): CommandResult {
  switch (command.type) {
    case 'PlaceTower': {
      const typeIndex = world.content.towerIndex.get(command.towerType);
      if (typeIndex === undefined) return reject('unknown-tower-type');
      const { tileX, tileY } = command;
      if (!world.map.inBounds(tileX, tileY)) return reject('out-of-bounds');
      if (!world.map.isBuildable(tileX, tileY)) return reject('tile-not-buildable');
      if (world.towerAt[tileY * world.map.width + tileX] !== NO_ENTITY) return reject('tile-occupied');
      if (world.economy.money < world.content.towers[typeIndex]!.tiers[0]!.cost)
        return reject('insufficient-funds');
      if (world.towers.count >= world.towers.capacity) return reject('tower-limit');
      return OK;
    }
    case 'UpgradeTower': {
      const tower = world.towers.get(command.towerId);
      if (!tower) return reject('unknown-tower');
      const next = world.content.towers[tower.type]!.tiers[tower.tier];
      if (!next) return reject('max-tier');
      if (world.economy.money < next.cost) return reject('insufficient-funds');
      return OK;
    }
    case 'SellTower':
    case 'SetTargetingMode':
      return world.towers.has(command.towerId) ? OK : reject('unknown-tower');
    case 'CallNextWave':
      if (world.waves.started >= world.waves.set.waves.length) return reject('no-more-waves');
      if (world.waves.spawning) return reject('wave-spawning');
      return OK;
  }
}

/** Re-validates against the current state, then applies and emits events. Called only between ticks. */
export function applyCommand(world: World, command: Command): CommandResult {
  const result = validateCommand(world, command);
  if (!result.ok) return result;
  const { economy, events } = world;

  switch (command.type) {
    case 'PlaceTower': {
      const typeIndex = world.content.towerIndex.get(command.towerType)!;
      const cost = world.content.towers[typeIndex]!.tiers[0]!.cost;
      const tower = createTower(world, typeIndex, command.tileX, command.tileY);
      if (!tower) return reject('tower-limit');
      economy.money -= cost;
      events.emit({
        type: 'TowerPlaced',
        tick: world.tick,
        towerId: tower.id,
        towerType: command.towerType,
        tileX: command.tileX,
        tileY: command.tileY,
        cost,
      });
      return OK;
    }
    case 'UpgradeTower': {
      const tower = world.towers.get(command.towerId)!;
      const next = world.content.towers[tower.type]!.tiers[tower.tier]!;
      economy.money -= next.cost;
      tower.invested += next.cost;
      applyTier(tower, tower.tier + 1, next);
      events.emit({
        type: 'TowerUpgraded',
        tick: world.tick,
        towerId: tower.id,
        tier: tower.tier,
        cost: next.cost,
      });
      return OK;
    }
    case 'SellTower': {
      const tower = world.towers.get(command.towerId)!;
      const refund = Math.floor((tower.invested * world.config.sellRefundPercent) / 100);
      economy.money += refund;
      world.towerAt[tower.tileY * world.map.width + tower.tileX] = NO_ENTITY;
      world.towers.remove(tower.id);
      events.emit({ type: 'TowerSold', tick: world.tick, towerId: command.towerId, refund });
      return OK;
    }
    case 'SetTargetingMode': {
      world.towers.get(command.towerId)!.mode = command.mode;
      return OK;
    }
    case 'CallNextWave':
      startNextWave(world, true);
      return OK;
  }
}
