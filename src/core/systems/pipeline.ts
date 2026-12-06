// Spec: SIM-04. Runs systems in canonical order, once per tick.
import { SIM_DT } from '../constants';
import type { Metrics } from '../ports/metrics';
import type { System } from '../ports/system';
import type { World } from '../world/world';
import { SYSTEM_ORDER, SystemIds } from './system-ids';
import type { SystemName } from './system-ids';

export class Pipeline {
  private readonly systems: readonly System[];

  constructor(
    systems: readonly System[],
    private readonly metrics: Metrics,
  ) {
    let lastOrder = -1;
    for (const system of systems) {
      const order = SYSTEM_ORDER.indexOf(system.name as SystemName);
      if (order === -1) throw new Error(`Unknown system "${system.name}" (SIM-04)`);
      if (system.id !== SystemIds[system.name as SystemName]) {
        throw new Error(
          `System "${system.name}" has id ${system.id}, expected ${SystemIds[system.name as SystemName]}`,
        );
      }
      if (order <= lastOrder)
        throw new Error(`System "${system.name}" is duplicated or out of order (SIM-04)`);
      lastOrder = order;
    }
    this.systems = systems;
  }

  get systemNames(): readonly string[] {
    return this.systems.map((s) => s.name);
  }

  tick(world: World): void {
    const systems = this.systems;
    const metrics = this.metrics;
    for (let i = 0; i < systems.length; i++) {
      const system = systems[i]!;
      metrics.systemBegin(system.id);
      system.update(world, SIM_DT);
      metrics.systemEnd(system.id);
    }
    world.tick++;
  }
}
