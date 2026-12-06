// Spec: APP-03.
import { describe, expect, it } from 'vitest';
import { Camera } from '../../src/app/camera/camera';
import { CommandBus } from '../../src/app/commands/command-bus';
import { InputController, KEY_PAN_SPEED_PX_PER_S } from '../../src/app/input/input-controller';
import type { InputEvent } from '../../src/app/input/input-events';
import { createUiState } from '../../src/app/ui-state';
import { makeTestSimulation } from '../helpers/fixtures';

// Test map: 12 x 8 tiles of 32 => 384 x 256 world. With zoom 1 and a 384 x 256 viewport, screen == world.
function setup() {
  const { sim, world } = makeTestSimulation({ config: { startingMoney: 1000 } });
  const camera = new Camera({ margin: 0 });
  camera.setWorldBounds(384, 256);
  camera.setViewport(384, 256, 1);
  camera.setZoom(1);
  camera.centerOn(192, 128);
  const bus = new CommandBus(sim);
  const ui = createUiState();
  const controller = new InputController(camera, bus, world, ui);
  const run = (...events: InputEvent[]) => controller.update(events, 16);
  const click = (x: number, y: number, shift = false, button = 0): InputEvent[] => [
    { kind: 'pointer-down', x, y, button, shift },
    { kind: 'pointer-up', x, y, button, shift },
  ];
  const key = (k: string, repeat = false): InputEvent => ({ kind: 'key-down', key: k, shift: false, repeat });
  return { sim, world, camera, bus, ui, controller, run, click, key };
}

describe('APP-03 build mode and placement', () => {
  it('number key enters build mode for that catalog entry; same key exits; repeats are ignored', () => {
    const { ui, run, key } = setup();
    run(key('1'));
    expect(ui.buildType).toBe('rapid');
    run(key('1', true));
    expect(ui.buildType).toBe('rapid');
    run(key('1'));
    expect(ui.buildType).toBeNull();
    run(key('9'));
    expect(ui.buildType).toBeNull(); // beyond the catalog
  });

  it('hover shows the tile, validity from core rules, and the preview range', () => {
    const { ui, run, key } = setup();
    run(key('1'), { kind: 'pointer-move', x: 40, y: 40 });
    expect([ui.hoverTileX, ui.hoverTileY, ui.hoverValid, ui.previewRange]).toEqual([1, 1, true, 96]);
    run({ kind: 'pointer-move', x: 100, y: 80 }); // tile (3, 2) is path
    expect([ui.hoverTileX, ui.hoverTileY, ui.hoverValid]).toEqual([3, 2, false]);
    run({ kind: 'pointer-leave' });
    expect([ui.hoverTileX, ui.previewRange]).toEqual([-1, 0]);
  });

  it('click places through the command bus (applied next tick) and leaves build mode', () => {
    const { sim, world, ui, run, click, key } = setup();
    run(key('1'), ...click(40, 40));
    expect(ui.buildType).toBeNull();
    expect(world.towers.count).toBe(0); // only queued
    sim.step();
    expect(world.towers.items[0]).toMatchObject({ tileX: 1, tileY: 1 });
  });

  it('shift+click keeps build mode; an invalid click keeps build mode too', () => {
    const { sim, world, ui, bus, run, click, key } = setup();
    run(key('1'), ...click(40, 40, true));
    expect(ui.buildType).toBe('rapid');
    run(...click(100, 80)); // path tile
    expect(bus.lastResult).toEqual({ ok: false, reason: 'tile-not-buildable' });
    expect(ui.buildType).toBe('rapid');
    sim.step();
    expect(world.towers.count).toBe(1);
  });

  it('build mode is cleared once the game is over', () => {
    const { world, ui, run, key } = setup();
    run(key('1'));
    world.status = 'lost';
    run();
    expect(ui.buildType).toBeNull();
  });
});

describe('APP-03 selection and cancel', () => {
  it('click on a tower selects it; click on empty ground clears; Escape and right-click cancel', () => {
    const { sim, world, ui, run, click, key } = setup();
    run(key('1'), ...click(40, 40));
    sim.step();
    const id = world.towers.items[0]!.id;
    run(...click(40, 40));
    expect(ui.selectedTowerId).toBe(id);
    run(...click(200, 200));
    expect(ui.selectedTowerId).toBe(-1);
    run(...click(40, 40), key('escape'));
    expect(ui.selectedTowerId).toBe(-1);
    run(...click(40, 40), ...click(40, 40, false, 2));
    expect(ui.selectedTowerId).toBe(-1);
  });

  it('Escape leaves build mode before clearing selection', () => {
    const { ui, run, key } = setup();
    ui.selectedTowerId = 5;
    run(key('2'));
    expect(ui.selectedTowerId).toBe(-1); // entering build mode clears selection
    run(key('escape'));
    expect(ui.buildType).toBeNull();
  });

  it('selection is cleared when the tower disappears (invariant 5)', () => {
    const { sim, world, ui, run, click, key } = setup();
    run(key('1'), ...click(40, 40));
    sim.step();
    ui.selectedTowerId = world.towers.items[0]!.id;
    sim.submit({ type: 'SellTower', towerId: ui.selectedTowerId });
    sim.step();
    run();
    expect(ui.selectedTowerId).toBe(-1);
  });
});

describe('APP-03 camera input', () => {
  it('drag pans and is never a click (invariant 4)', () => {
    const { sim, world, camera, ui, run, key } = setup();
    camera.setZoom(2);
    camera.centerOn(192, 128);
    run(key('1'));
    run(
      { kind: 'pointer-down', x: 100, y: 100, button: 0, shift: false },
      { kind: 'pointer-move', x: 103, y: 100 }, // below threshold: no pan yet
      { kind: 'pointer-move', x: 140, y: 100 },
      { kind: 'pointer-up', x: 140, y: 100, button: 0, shift: false },
    );
    expect(camera.centerX).toBeCloseTo(192 - 40 / 2);
    expect(ui.buildType).toBe('rapid'); // no placement happened
    sim.step();
    expect(world.towers.count).toBe(0);
  });

  it('wheel zooms about the cursor', () => {
    const { camera, run } = setup();
    run({ kind: 'wheel', x: 100, y: 60, deltaY: -200 });
    expect(camera.zoom).toBeCloseTo(Math.exp(0.3));
    const p = { x: 0, y: 0 };
    camera.screenToWorld(100, 60, p);
    expect(p.x).toBeCloseTo(100);
    expect(p.y).toBeCloseTo(60);
  });

  it('held keys pan at a frame-time-based speed; blur releases them (invariant 3)', () => {
    const { camera, controller, key } = setup();
    camera.setZoom(2);
    camera.centerOn(192, 128);
    controller.update([key('d')], 100);
    const step = (KEY_PAN_SPEED_PX_PER_S * 100) / 1000 / 2; // css px / zoom
    expect(camera.centerX).toBeCloseTo(192 + step);
    controller.update([{ kind: 'blur' }], 100);
    const after = camera.centerX;
    controller.update([], 100);
    expect(camera.centerX).toBe(after);
  });

  it('+ and - zoom about the viewport center', () => {
    const { camera, run, key } = setup();
    run(key('+'));
    expect(camera.zoom).toBeCloseTo(1.25);
    run(key('-'), key('-'));
    expect(camera.zoom).toBeCloseTo(0.8);
  });
});

describe('APP-03 Phase 3 keys', () => {
  function withSelectedTower() {
    const ctx = setup();
    ctx.run(ctx.key('1'), ...ctx.click(40, 40));
    ctx.sim.step();
    ctx.run(...ctx.click(40, 40));
    const tower = ctx.world.towers.items[0]!;
    expect(ctx.ui.selectedTowerId).toBe(tower.id);
    return { ...ctx, tower };
  }

  it('U upgrades the selected tower', () => {
    const { sim, run, key, tower } = withSelectedTower();
    run(key('u'));
    sim.step();
    expect(tower.tier).toBe(2);
  });

  it('T cycles the targeting mode', () => {
    const { sim, run, key, tower } = withSelectedTower();
    run(key('t'));
    sim.step();
    expect(tower.mode).toBe('last');
    run(key('t'));
    sim.step();
    run(key('t'));
    sim.step();
    run(key('t'));
    sim.step();
    expect(tower.mode).toBe('first');
  });

  it('X and Delete sell the selected tower; the selection then clears', () => {
    for (const k of ['x', 'delete']) {
      const { sim, world, ui, run, key } = withSelectedTower();
      run(key(k));
      sim.step();
      run();
      expect(world.towers.count).toBe(0);
      expect(ui.selectedTowerId).toBe(-1);
    }
  });

  it('tower keys do nothing without a selection', () => {
    const { bus, run, key } = setup();
    run(key('u'), key('x'), key('t'));
    expect(bus.lastResult).toEqual({ ok: true }); // nothing was dispatched
  });

  it('N and Space dispatch CallNextWave', () => {
    for (const k of ['n', ' ']) {
      const { bus, run, key } = setup();
      run(key(k));
      // The test world has no waves, so the command is dispatched and rejected by the core.
      expect(bus.lastResult).toEqual({ ok: false, reason: 'no-more-waves' });
    }
  });
});
