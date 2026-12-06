// Composition root: the only module that knows concrete classes (docs/01-architecture/composition-root.md).
import { NullMetrics } from '../adapters/metrics/null-metrics';
import { Mulberry32Rng } from '../adapters/rng/mulberry32';
import { BruteForceIndex } from '../adapters/spatial/brute-force-index';
import { EventBus } from '../app/events/event-bus';
import { GameSession } from '../app/game-session';
import { RafScheduler } from '../app/loop/raf-scheduler';
import { createContentTables } from '../core/content/types';
import { createGameMap } from '../core/map/game-map';
import type { CameraView, RenderOverlay, Renderer } from '../core/ports/renderer';
import type { SpatialIndex } from '../core/ports/spatial-index';
import { Simulation } from '../core/simulation';
import { createBaselineSystems } from '../core/systems/baseline-systems';
import { Pipeline } from '../core/systems/pipeline';
import { EventQueue } from '../core/world/event-queue';
import { createWorld, DEFAULT_WORLD_CONFIG } from '../core/world/world';
import { MEADOW_MAP } from '../data/maps/meadow';
import { PLACEHOLDER_ENEMIES, PLACEHOLDER_TOWERS } from '../data/placeholder-content';
import { sandboxSchedule, SHOWCASE_COMMANDS, SHOWCASE_MONEY } from '../data/scenarios/sandbox';
import { Canvas2DBaselineRenderer } from '../render/canvas2d/canvas2d-baseline-renderer';
import { mountDevReadout } from '../ui/dev-readout';
import { FLAG_DEFINITIONS } from './flag-definitions';
import type { FlagDefinitions, FlagValues } from './flag-definitions';
import { createFlagStore, flagsToSearch, parseFlagsFromSearch, validateDefinitions } from './flags';
import type { FlagStore } from './flags';

export interface BootstrapOptions {
  readonly root: HTMLElement;
  /** `location.search` at boot. */
  readonly search: string;
  /** Called with the new query string when flags change at runtime (keeps the URL shareable). */
  readonly onFlagsUrlChange?: (search: string) => void;
}

export interface AppHandle {
  readonly flags: FlagStore<FlagDefinitions>;
  readonly session: GameSession;
  dispose(): void;
}

// ---- Adapter registry: flag value -> factory. Unimplemented values fall back to the baseline (with a warning). ----

type Factory<T, A extends unknown[] = []> = (...args: A) => T;

const SPATIAL_INDEXES: Partial<Record<FlagValues['index'], Factory<SpatialIndex>>> = {
  brute: () => new BruteForceIndex(),
};

const RENDERERS: Partial<Record<FlagValues['renderer'], Factory<Renderer, [HTMLCanvasElement]>>> = {
  canvas2d: (canvas) => new Canvas2DBaselineRenderer(canvas),
};

function resolve<K extends string, T>(
  flag: string,
  requested: K,
  baseline: K,
  registry: Partial<Record<K, T>>,
  warn: (message: string) => void,
): T {
  const impl = registry[requested];
  if (impl) return impl;
  warn(`${flag}=${requested} is not implemented yet; using ${flag}=${baseline}.`);
  return registry[baseline]!;
}

// -------------------------------------------------------------------------------------------------------------

export function bootstrap(options: BootstrapOptions): AppHandle {
  const definitionProblems = validateDefinitions(FLAG_DEFINITIONS);
  if (definitionProblems.length > 0) {
    throw new Error(`Invalid flag definitions:\n${definitionProblems.join('\n')}`);
  }
  const warn = (message: string) => console.warn(`[flags] ${message}`);
  const parsed = parseFlagsFromSearch(options.search, FLAG_DEFINITIONS);
  parsed.warnings.forEach(warn);
  const flags = createFlagStore(FLAG_DEFINITIONS, parsed.values);
  const unsubscribeUrl = flags.subscribe(() =>
    options.onFlagsUrlChange?.(flagsToSearch(FLAG_DEFINITIONS, flags.snapshot())),
  );

  // ---- DOM ----
  const canvas = document.createElement('canvas');
  canvas.className = 'game-canvas';
  options.root.appendChild(canvas);

  // ---- Simulation ----
  const showcase = flags.get('scenario') === 'showcase';
  const events = new EventQueue();
  const world = createWorld({
    map: createGameMap(MEADOW_MAP),
    content: createContentTables(PLACEHOLDER_TOWERS, PLACEHOLDER_ENEMIES),
    spatial: resolve('index', flags.get('index'), 'brute', SPATIAL_INDEXES, warn)(),
    rng: new Mulberry32Rng(flags.get('seed')),
    events,
    config: showcase ? { ...DEFAULT_WORLD_CONFIG, startingMoney: SHOWCASE_MONEY } : DEFAULT_WORLD_CONFIG,
    schedule: sandboxSchedule(),
  });
  const sim = new Simulation(world, new Pipeline(createBaselineSystems(), new NullMetrics()));
  if (showcase) for (const command of SHOWCASE_COMMANDS) sim.submit(command);

  // ---- Presentation ----
  const renderer = resolve('renderer', flags.get('renderer'), 'canvas2d', RENDERERS, warn)(canvas);
  // Step 2.1: fixed view that fits the whole map. Replaced by the pan/zoom Camera in step 2.2.
  const camera = fitView(world.map.widthWorld, world.map.heightWorld);
  const overlay: RenderOverlay = {
    hoverTileX: -1,
    hoverTileY: -1,
    hoverValid: false,
    previewRange: 0,
    selectedTowerId: -1,
  };
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    camera.update(rect.width, rect.height, window.devicePixelRatio || 1);
    renderer.resize(rect.width, rect.height, window.devicePixelRatio || 1);
  };
  resize();
  window.addEventListener('resize', resize);

  const readout = mountDevReadout(options.root, 'Phase 2 build · ?scenario=showcase for pre-built towers');
  const eventBus = new EventBus();
  const session = new GameSession({
    scheduler: new RafScheduler(),
    sim,
    events,
    eventBus,
    renderer,
    camera,
    overlay,
    afterRender: () =>
      readout.update({
        money: world.economy.money,
        health: world.economy.health,
        score: world.economy.score,
        tick: world.tick,
        enemies: world.enemies.count,
        towers: world.towers.count,
        projectiles: world.projectiles.count,
        status: world.status,
        mode: '',
      }),
  });
  session.start();

  return {
    flags,
    session,
    dispose() {
      session.stop();
      window.removeEventListener('resize', resize);
      unsubscribeUrl();
      readout.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}

/** Temporary 2.1 camera: shows the whole map centered in the viewport. */
function fitView(
  worldWidth: number,
  worldHeight: number,
): CameraView & { update(w: number, h: number, dpr: number): void } {
  const view = {
    centerX: worldWidth / 2,
    centerY: worldHeight / 2,
    zoom: 1,
    viewportCssWidth: 0,
    viewportCssHeight: 0,
    devicePixelRatio: 1,
    visibleMinX: 0,
    visibleMinY: 0,
    visibleMaxX: worldWidth,
    visibleMaxY: worldHeight,
    update(w: number, h: number, dpr: number) {
      view.viewportCssWidth = w;
      view.viewportCssHeight = h;
      view.devicePixelRatio = dpr;
      view.zoom = Math.min(w / worldWidth, h / worldHeight) || 1;
    },
  };
  return view;
}
