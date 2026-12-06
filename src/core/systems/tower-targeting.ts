// Spec: SIM-06 §TowerTargetingSystem (baseline: flag `targeting=every-tick`).
import { NO_ENTITY } from '../constants';
import type { TargetCandidates } from '../ports/targeting';
import type { System } from '../ports/system';
import { TARGETING_STRATEGIES } from '../targeting/strategies';
import type { World } from '../world/world';
import { SystemIds } from './system-ids';

function makeCandidates(size: number): TargetCandidates {
  return {
    count: 0,
    ids: new Int32Array(size),
    remaining: new Float32Array(size),
    hp: new Float32Array(size),
    dist2: new Float32Array(size),
  };
}

export class TowerTargetingSystem implements System {
  readonly id = SystemIds.TowerTargeting;
  readonly name = 'TowerTargeting';
  private queryIds = new Int32Array(256);
  private candidates = makeCandidates(256);

  update(world: World): void {
    const towers = world.towers.items;
    const enemies = world.enemies;
    const paths = world.map.paths;
    for (let t = 0; t < towers.length; t++) {
      const tower = towers[t]!;
      // BASELINE: full retarget every tick for every tower (staggered + sticky in step 6.3).
      let n = world.spatial.queryCircle(tower.x, tower.y, tower.range, this.queryIds);
      if (n > this.queryIds.length) {
        // BASELINE: grow and re-query (allocates).
        this.queryIds = new Int32Array(n * 2);
        this.candidates = makeCandidates(n * 2);
        n = world.spatial.queryCircle(tower.x, tower.y, tower.range, this.queryIds);
      }
      const c = this.candidates;
      let count = 0;
      for (let i = 0; i < n; i++) {
        // BASELINE: Map lookup per candidate (direct slot access with SoA in step 6.1).
        const e = enemies.get(this.queryIds[i]!);
        if (!e || !e.alive) continue;
        const dx = e.x - tower.x;
        const dy = e.y - tower.y;
        c.ids[count] = e.id;
        c.remaining[count] = paths[e.path]!.length - e.progress;
        c.hp[count] = e.hp;
        c.dist2[count] = dx * dx + dy * dy;
        count++;
      }
      c.count = count;
      const pick = TARGETING_STRATEGIES[tower.mode].pick(c);
      tower.targetId = pick >= 0 ? c.ids[pick]! : NO_ENTITY;
    }
  }
}
