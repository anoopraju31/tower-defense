// Spec: DATA-04 §Balance criteria. Bots play the real simulation through commands only (no world mutation).
import type { Command } from '../../src/core/ports/commands';
import type { Simulation } from '../../src/core/simulation';
import type { World } from '../../src/core/world/world';

export interface Bot {
  readonly name: string;
  /** Commands to submit now. Called every DECISION_INTERVAL ticks. */
  decide(world: World): Command[];
}

const DECISION_INTERVAL = 15;
const PATH_SAMPLE_SPACING = 8;

/** Path sample points (all paths), used to score how much path a tile's range covers. */
function pathSamples(world: World): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const p = { x: 0, y: 0 };
  for (const path of world.map.paths) {
    for (let d = 0; d <= path.length; d += PATH_SAMPLE_SPACING) {
      path.positionAt(d, p);
      out.push([p.x, p.y]);
    }
  }
  return out;
}

interface Slot {
  readonly tileX: number;
  readonly tileY: number;
  readonly coverage: number;
}

/** Buildable tiles sorted by path coverage within `range` (best first; ties by row-major order). */
function rankTiles(world: World, range: number, samples: Array<[number, number]>): Slot[] {
  const map = world.map;
  const slots: Slot[] = [];
  for (let ty = 0; ty < map.height; ty++) {
    for (let tx = 0; tx < map.width; tx++) {
      if (!map.isBuildable(tx, ty)) continue;
      const cx = map.tileCenterX(tx);
      const cy = map.tileCenterY(ty);
      let coverage = 0;
      for (const [x, y] of samples) if ((x - cx) ** 2 + (y - cy) ** 2 <= range * range) coverage++;
      if (coverage > 0) slots.push({ tileX: tx, tileY: ty, coverage });
    }
  }
  return slots.sort((a, b) => b.coverage - a.coverage);
}

function freeSlot(world: World, slots: readonly Slot[]): Slot | undefined {
  return slots.find((s) => world.towerAt[s.tileY * world.map.width + s.tileX] === -1);
}

/** Calls the next wave as soon as the field is empty (earns the early bonus, shortens the game). */
function callWhenClear(world: World): Command[] {
  const w = world.waves;
  if (
    !w.spawning &&
    w.nextStartTick > world.tick &&
    w.started < w.set.waves.length &&
    world.enemies.count === 0
  ) {
    return [{ type: 'CallNextWave' }];
  }
  return [];
}

/**
 * Bot A, balanced: mixed tower types on the tiles that cover the most path, keeps upgrades level with building,
 * calls waves early when the field is clear.
 */
export function balancedBot(world: World): Bot {
  const samples = pathSamples(world);
  const types = world.content.towers;
  const slotsByType = new Map(types.map((t) => [t.id, rankTiles(world, t.tiers[0]!.range, samples)]));
  const ORDER = [
    'rapid',
    'rapid',
    'frost',
    'cannon',
    'sniper',
    'cannon',
    'rapid',
    'frost',
    'sniper',
    'cannon',
  ];
  let built = 0;
  let upgrades = 0;
  return {
    name: 'balanced',
    decide(w) {
      const out = callWhenClear(w);
      const money = w.economy.money;
      const nextType = ORDER[built % ORDER.length]!;
      const typeIndex = w.content.towerIndex.get(nextType)!;
      const buildCost = types[typeIndex]!.tiers[0]!.cost;
      // Upgrade candidates: lowest tier first, then oldest.
      const upgradable = w.towers.items
        .filter((t) => t.tier < types[t.type]!.tiers.length)
        .sort((a, b) => a.tier - b.tier || a.id - b.id);
      const upgrade = upgradable[0];
      const wantUpgrade = built >= 6 && upgrade !== undefined && upgrades < built;
      if (wantUpgrade) {
        if (money >= types[upgrade.type]!.tiers[upgrade.tier]!.cost) {
          upgrades++;
          out.push({ type: 'UpgradeTower', towerId: upgrade.id });
        }
        return out;
      }
      if (money >= buildCost) {
        const slot = freeSlot(w, slotsByType.get(nextType)!);
        if (slot) {
          built++;
          out.push({ type: 'PlaceTower', towerType: nextType, tileX: slot.tileX, tileY: slot.tileY });
        }
      }
      return out;
    },
  };
}

/** Bot B, naive: rapid towers only, at most 6, never upgrades, takes the first tiles next to the path it finds. */
export function naiveBot(world: World): Bot {
  const samples = pathSamples(world);
  const nearPath = rankTiles(world, 40, samples).sort((a, b) => a.tileY - b.tileY || a.tileX - b.tileX);
  return {
    name: 'naive',
    decide(w) {
      if (w.towers.count >= 6) return [];
      const cost = w.content.towers[w.content.towerIndex.get('rapid')!]!.tiers[0]!.cost;
      const slot = freeSlot(w, nearPath);
      if (w.economy.money < cost || !slot) return [];
      return [{ type: 'PlaceTower', towerType: 'rapid', tileX: slot.tileX, tileY: slot.tileY }];
    },
  };
}

export interface GameResult {
  readonly bot: string;
  readonly status: World['status'];
  readonly wave: number;
  readonly health: number;
  readonly money: number;
  readonly score: number;
  readonly ticks: number;
  readonly towers: number;
  /** Health at the end of each started wave (index = wave - 1). */
  readonly healthByWave: number[];
}

/** Plays until won or lost (or `maxTicks`). Deterministic for a given seed. */
export function playGame(sim: Simulation, bot: Bot, maxTicks = 60 * 60 * 60): GameResult {
  const world = sim.world;
  const healthByWave: number[] = [];
  while (world.status === 'playing' && world.tick < maxTicks) {
    if (world.tick % DECISION_INTERVAL === 0) for (const c of bot.decide(world)) sim.submit(c);
    sim.step();
    if (world.waves.started > 0) healthByWave[world.waves.started - 1] = world.economy.health;
  }
  return {
    bot: bot.name,
    status: world.status,
    wave: world.waves.started,
    health: world.economy.health,
    money: world.economy.money,
    score: world.economy.score,
    ticks: world.tick,
    towers: world.towers.count,
    healthByWave,
  };
}
