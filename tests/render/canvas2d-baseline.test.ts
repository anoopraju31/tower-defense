// Spec: RND-01, RND-02, RND-06.
import { describe, expect, it } from 'vitest';
import type { CameraView, RenderOverlay } from '../../src/core/ports/renderer';
import { spawnEnemy } from '../../src/core/world/spawn';
import { createTower } from '../../src/core/world/towers';
import { Canvas2DBaselineRenderer } from '../../src/render/canvas2d/canvas2d-baseline-renderer';
import { lerp } from '../../src/render/interpolate';
import { makeTestWorld } from '../helpers/fixtures';
import { createRecordingSurface } from './recording-context';

const camera: CameraView = {
  centerX: 192,
  centerY: 128,
  zoom: 2,
  viewportCssWidth: 800,
  viewportCssHeight: 600,
  devicePixelRatio: 1.5,
  visibleMinX: -8,
  visibleMinY: -22,
  visibleMaxX: 392,
  visibleMaxY: 278,
};
const NO_OVERLAY: RenderOverlay = {
  hoverTileX: -1,
  hoverTileY: -1,
  hoverValid: false,
  previewRange: 0,
  selectedTowerId: -1,
};

function setup() {
  const rec = createRecordingSurface();
  const renderer = new Canvas2DBaselineRenderer(rec.surface);
  renderer.resize(800, 600, 1.5);
  const { world } = makeTestWorld();
  return { rec, renderer, world };
}

describe('RND-06 lerp', () => {
  it('blends prev -> current by alpha', () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
    expect(lerp(5, 5, 0.9)).toBe(5);
  });
});

describe('RND-02 Canvas2D baseline renderer', () => {
  it('sizes the backing store in device pixels (RND-01 invariant 4)', () => {
    const { rec } = setup();
    expect([rec.surface.width, rec.surface.height]).toEqual([1200, 900]);
  });

  it('applies the camera transform: scale = zoom * dpr, translate = (viewport/2 - center*zoom) * dpr', () => {
    const { rec, renderer, world } = setup();
    renderer.render(world, camera, 0, NO_OVERLAY);
    const transforms = rec.calls.filter((c) => c.method === 'setTransform');
    expect(transforms.at(-1)!.args).toEqual([3, 0, 0, 3, (400 - 384) * 1.5, (300 - 256) * 1.5]);
  });

  it('redraws every map tile each frame: one fillRect per tile (BASELINE)', () => {
    const { rec, renderer, world } = setup();
    renderer.render(world, camera, 0, NO_OVERLAY);
    const tiles = world.map.width * world.map.height;
    const first = rec.count('fillRect');
    rec.reset();
    renderer.render(world, camera, 0, NO_OVERLAY);
    expect(rec.count('fillRect')).toBe(first);
    expect(first).toBe(1 + tiles + 2); // clear + tiles + base (2 rects)
  });

  it('draws one arc per enemy and projectile, with no culling even far off-screen', () => {
    const { rec, renderer, world } = setup();
    for (let i = 0; i < 5; i++) spawnEnemy(world, 0, 0);
    const far = spawnEnemy(world, 0, 0)!;
    far.x = far.prevX = 1e6;
    for (let i = 0; i < 3; i++)
      Object.assign(world.projectiles.add()!, { x: 50, y: 50, prevX: 50, prevY: 50 });
    renderer.render(world, camera, 0.5, NO_OVERLAY);
    expect(rec.count('arc')).toBe(6 + 3);
    expect(renderer.stats.drawnEntities).toBe(9);
    expect(renderer.stats.culledEntities).toBe(0);
    expect(renderer.stats.drawCalls).toBeGreaterThan(world.map.width * world.map.height + 9);
  });

  it('draws enemies at interpolated positions (RND-06)', () => {
    const { rec, renderer, world } = setup();
    const e = spawnEnemy(world, 0, 0)!;
    e.prevX = 100;
    e.x = 110;
    e.prevY = 40;
    e.y = 60;
    renderer.render(world, camera, 0.25, NO_OVERLAY);
    const arc = rec.calls.find((c) => c.method === 'arc')!;
    expect(arc.args.slice(0, 3)).toEqual([102.5, 45, e.radius]);
  });

  it('health bar only for damaged enemies: two rects, front width proportional to hp', () => {
    const { rec, renderer, world } = setup();
    spawnEnemy(world, 0, 0);
    renderer.render(world, camera, 0, NO_OVERLAY);
    const healthy = rec.count('fillRect');
    rec.reset();
    const hurt = spawnEnemy(world, 0, 0)!;
    hurt.hp = hurt.maxHp / 4;
    renderer.render(world, camera, 0, NO_OVERLAY);
    expect(rec.count('fillRect')).toBe(healthy + 2);
    const bar = rec.calls.filter((c) => c.method === 'fillRect').at(-1)!;
    expect(bar.args[2]).toBeCloseTo((hurt.radius * 2) / 4);
  });

  it('towers: body + barrel aimed at the interpolated target', () => {
    const { rec, renderer, world } = setup();
    const t = createTower(world, 0, 3, 3)!;
    const e = spawnEnemy(world, 0, 0)!;
    e.prevX = e.x = t.x + 50;
    e.prevY = e.y = t.y;
    t.targetId = e.id;
    renderer.render(world, camera, 0, NO_OVERLAY);
    const lineTo = rec.calls.find((c) => c.method === 'lineTo')!;
    expect(lineTo.args[0] as number).toBeGreaterThan(t.x);
    expect(lineTo.args[1] as number).toBeCloseTo(t.y, 9);
  });

  it('overlay: hover tile colored by validity, preview range circle, selected tower range', () => {
    const { rec, renderer, world } = setup();
    const t = createTower(world, 0, 3, 3)!;
    renderer.render(world, camera, 0, {
      hoverTileX: 1,
      hoverTileY: 1,
      hoverValid: true,
      previewRange: 96,
      selectedTowerId: t.id,
    });
    const arcs = rec.calls.filter((c) => c.method === 'arc').map((c) => c.args[2]);
    expect(arcs).toContain(96); // preview
    expect(arcs).toContain(t.range); // selection
    // The map tile at (32, 32) is drawn first; the hover highlight is the last fill at that position.
    const hover = rec.calls
      .filter((c) => c.method === 'fillRect' && c.args[0] === 32 && c.args[1] === 32)
      .at(-1)!;
    expect(String(hover.fillStyle)).toContain('127, 217, 98');
  });

  it('skips the hover when out of bounds and the selection when the tower is gone', () => {
    const { rec, renderer, world } = setup();
    renderer.render(world, camera, 0, {
      hoverTileX: 99,
      hoverTileY: 0,
      hoverValid: true,
      previewRange: 96,
      selectedTowerId: 42,
    });
    expect(rec.count('arc')).toBe(0);
  });

  it('returns early with zero stats for a zero-size viewport', () => {
    const { rec, renderer, world } = setup();
    renderer.resize(0, 0, 1);
    rec.reset();
    renderer.render(world, camera, 0, NO_OVERLAY);
    expect(rec.calls).toHaveLength(0);
    expect(renderer.stats).toEqual({ drawCalls: 0, drawnEntities: 0, culledEntities: 0 });
  });

  it('never mutates the world (RND-01 invariant 1)', () => {
    const { renderer, world } = setup();
    spawnEnemy(world, 0, 0);
    createTower(world, 0, 3, 3);
    const before = JSON.stringify({ e: world.enemies.items, t: world.towers.items, eco: world.economy });
    renderer.render(world, camera, 0.7, NO_OVERLAY);
    expect(JSON.stringify({ e: world.enemies.items, t: world.towers.items, eco: world.economy })).toBe(
      before,
    );
  });
});
