// Spec: RND-05.
import { describe, expect, it } from 'vitest';
import { Camera } from '../../src/app/camera/camera';

function make(): Camera {
  const camera = new Camera({ minZoom: 0.25, maxZoom: 4, margin: 50 });
  camera.setWorldBounds(2000, 1000);
  camera.setViewport(800, 600, 2);
  camera.setZoom(1);
  camera.centerOn(1000, 500);
  return camera;
}

describe('RND-05 camera', () => {
  it('round-trips screen <-> world (invariant 1)', () => {
    const camera = make();
    camera.setZoom(1.7);
    camera.centerOn(733, 420);
    const w = { x: 0, y: 0 };
    const s = { x: 0, y: 0 };
    for (const [sx, sy] of [
      [0, 0],
      [800, 600],
      [123.4, 567.8],
    ]) {
      camera.screenToWorld(sx!, sy!, w);
      camera.worldToScreen(w.x, w.y, s);
      expect(s.x).toBeCloseTo(sx!, 9);
      expect(s.y).toBeCloseTo(sy!, 9);
    }
  });

  it('maps the viewport center to the camera center', () => {
    const camera = make();
    const w = { x: 0, y: 0 };
    camera.screenToWorld(400, 300, w);
    expect(w).toEqual({ x: 1000, y: 500 });
  });

  it('zoomAt keeps the world point under the cursor fixed (invariant 2)', () => {
    const camera = make();
    const before = { x: 0, y: 0 };
    const after = { x: 0, y: 0 };
    camera.screenToWorld(600, 200, before);
    camera.zoomAt(1.5, 600, 200);
    camera.screenToWorld(600, 200, after);
    expect(camera.zoom).toBe(1.5);
    expect(after.x).toBeCloseTo(before.x, 9);
    expect(after.y).toBeCloseTo(before.y, 9);
  });

  it('clamps zoom to [minZoom, maxZoom] and ignores invalid factors (invariant 3)', () => {
    const camera = make();
    camera.zoomAt(100, 400, 300);
    expect(camera.zoom).toBe(4);
    camera.setZoom(0.01);
    expect(camera.zoom).toBe(0.25);
    for (const bad of [0, -2, Number.NaN, Infinity]) {
      camera.zoomAt(bad, 400, 300);
      camera.setZoom(bad);
    }
    expect(camera.zoom).toBe(0.25);
  });

  it('panBy moves content with the pointer', () => {
    const camera = make();
    camera.panBy(100, -50);
    expect(camera.centerX).toBe(900);
    expect(camera.centerY).toBe(550);
  });

  it('clamps the center so the view stays within the map plus margin', () => {
    const camera = make();
    camera.panBy(1e6, 1e6); // drag far to the bottom-right => view moves toward the top-left edge
    expect(camera.visibleMinX).toBeCloseTo(-50);
    expect(camera.visibleMinY).toBeCloseTo(-50);
    camera.panBy(-1e7, -1e7);
    expect(camera.visibleMaxX).toBeCloseTo(2050);
    expect(camera.visibleMaxY).toBeCloseTo(1050);
  });

  it('centers an axis when the map is smaller than the view on that axis', () => {
    const camera = make();
    camera.setZoom(0.5); // visible 1600 x 1200: wider than 1000 + 100 vertically
    camera.panBy(0, 5000);
    expect(camera.centerY).toBe(500);
  });

  it('visible rectangle matches center ± viewport / (2 zoom) (invariant 4)', () => {
    const camera = make();
    camera.setZoom(2);
    camera.centerOn(700, 400);
    expect([camera.visibleMinX, camera.visibleMaxX, camera.visibleMinY, camera.visibleMaxY]).toEqual([
      500, 900, 250, 550,
    ]);
  });

  it('fitToWorld shows the whole map', () => {
    const camera = make();
    camera.fitToWorld();
    expect(camera.zoom).toBe(0.4); // min(800/2000, 600/1000)
    expect(camera.visibleMinX).toBeLessThanOrEqual(0);
    expect(camera.visibleMaxX).toBeGreaterThanOrEqual(2000);
  });

  it('handles a zero viewport without NaN', () => {
    const camera = make();
    camera.setViewport(0, 0, 0);
    camera.fitToWorld();
    camera.zoomAt(2, 0, 0);
    for (const v of [camera.centerX, camera.centerY, camera.visibleMinX, camera.visibleMaxY, camera.zoom]) {
      expect(Number.isFinite(v)).toBe(true);
    }
    expect(camera.devicePixelRatio).toBe(1);
  });
});
