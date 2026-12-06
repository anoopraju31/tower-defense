// Composition root: the only module that knows concrete classes (docs/01-architecture/composition-root.md).
import { NullMetrics } from '../adapters/metrics/null-metrics';
import { Mulberry32Rng } from '../adapters/rng/mulberry32';
import { BruteForceIndex } from '../adapters/spatial/brute-force-index';
import { Camera } from '../app/camera/camera';
import { CommandBus } from '../app/commands/command-bus';
import { EventBus } from '../app/events/event-bus';
import { GameSession } from '../app/game-session';
import { DomInputSource } from '../app/input/dom-input-source';
import { InputController } from '../app/input/input-controller';
import { RafScheduler } from '../app/loop/raf-scheduler';
import { createUiState } from '../app/ui-state';
import { observeCanvasSize } from '../app/view/canvas-size';
import { createContentTables } from '../core/content/types';
import { createGameMap } from '../core/map/game-map';
import type { Renderer } from '../core/ports/renderer';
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
  const camera = new Camera();
  camera.setWorldBounds(world.map.widthWorld, world.map.heightWorld);
  const ui = createUiState();
  let fitted = false;
  const stopObserving = observeCanvasSize(canvas, (width, height, dpr) => {
    camera.setViewport(width, height, dpr);
    renderer.resize(width, height, dpr);
    if (!fitted && width > 0 && height > 0) {
      camera.fitToWorld();
      fitted = true;
    }
  });

  const commandBus = new CommandBus(sim);
  const input = new DomInputSource(canvas, window);
  const controller = new InputController(camera, commandBus, world, ui);
  const towerKeys = world.content.towers.map((t, i) => `${i + 1} ${t.name}`).join(' · ');
  const readout = mountDevReadout(
    options.root,
    `${towerKeys} · click: build/select · Shift+click: keep building · drag/WASD: pan · wheel/+/-: zoom · Esc/right-click: cancel`,
  );
  const eventBus = new EventBus();
  const session = new GameSession({
    scheduler: new RafScheduler(),
    sim,
    events,
    eventBus,
    renderer,
    camera,
    overlay: ui,
    beforeRender: (info) => controller.update(input.drain(), info.frameMs),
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
        mode: ui.buildType
          ? `Building ${ui.buildType}${commandBus.lastResult.ok ? '' : ` (${commandBus.lastResult.reason})`}`
          : ui.selectedTowerId >= 0
            ? `Selected tower #${ui.selectedTowerId}`
            : '',
      }),
  });
  session.start();

  return {
    flags,
    session,
    dispose() {
      session.stop();
      stopObserving();
      input.dispose();
      unsubscribeUrl();
      readout.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
