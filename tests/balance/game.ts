// The shipped game (map, content, config) headless, as the composition root builds it.
import { NullMetrics } from '../../src/adapters/metrics/null-metrics';
import { Mulberry32Rng } from '../../src/adapters/rng/mulberry32';
import { BruteForceIndex } from '../../src/adapters/spatial/brute-force-index';
import { createGameMap } from '../../src/core/map/game-map';
import { Simulation } from '../../src/core/simulation';
import { createBaselineSystems } from '../../src/core/systems/baseline-systems';
import { Pipeline } from '../../src/core/systems/pipeline';
import { EventQueue } from '../../src/core/world/event-queue';
import { createWorld, DEFAULT_WORLD_CONFIG } from '../../src/core/world/world';
import { loadGameContent } from '../../src/data/content';
import { MEADOW_MAP } from '../../src/data/maps/meadow';

export function makeGame(seed: number) {
  const events = new EventQueue();
  const world = createWorld({
    map: createGameMap(MEADOW_MAP),
    content: loadGameContent(),
    spatial: new BruteForceIndex(),
    rng: new Mulberry32Rng(seed),
    events,
    config: DEFAULT_WORLD_CONFIG,
  });
  const sim = new Simulation(world, new Pipeline(createBaselineSystems(), new NullMetrics()));
  // Events are not needed by bots; drain them so the queue does not grow.
  const step = sim.step.bind(sim);
  sim.step = () => {
    step();
    events.drain(() => {});
  };
  return { sim, world };
}
