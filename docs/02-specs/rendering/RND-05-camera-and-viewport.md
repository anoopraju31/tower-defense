# RND-05: Camera and viewport

- **ID:** RND-05
- **Status:** Accepted
- **Implements requirements:** P6 (culling rectangle), Q1
- **Built in step(s):** 2.2
- **Related:** RND-01, APP-03, `CameraView` in `src/core/ports/renderer.ts`

## Purpose

Show part of a map that is larger than the screen, with pan and zoom, and convert between screen and world coordinates.
Provide the visible world rectangle that optimized renderers cull against.

## Contract

`Camera` (`src/app/camera/camera.ts`) implements `CameraView`. Pure TypeScript (no DOM), unit-testable.

```ts
new Camera({ minZoom = 0.35, maxZoom = 3, margin = 64 });
setWorldBounds(width, height); // world units
setViewport(cssWidth, cssHeight, dpr);
panBy(dxCss, dyCss); // drag: content follows the pointer
zoomAt(factor, screenX, screenY); // wheel: world point under the cursor stays fixed
setZoom(zoom); // clamped
centerOn(x, y);
fitToWorld(); // largest zoom that shows the whole map, clamped
screenToWorld(sx, sy, out) / worldToScreen(wx, wy, out);
```

Coordinates: **screen** = CSS pixels relative to the canvas top-left; **world** = simulation units;
`screen = (world − center) × zoom + viewport/2`. Device pixels = CSS × dpr (renderers only).

**Clamping** (after every change): per axis, if the visible span ≥ world span + 2 × margin, center on the world;
otherwise clamp the center so the view stays within `[−margin, world + margin]`.

**Visible rectangle** = `center ± viewport / (2 × zoom)`, recomputed after every change.

`observeCanvasSize(canvas, onResize)` (`src/app/view/canvas-size.ts`): ResizeObserver on the canvas element reporting
CSS size and `devicePixelRatio`; also re-reports when DPR changes (window moved between monitors).

## Invariants

1. `worldToScreen(screenToWorld(p)) = p` (round trip, within 1e-9).
2. `zoomAt(f, sx, sy)` keeps `screenToWorld(sx, sy)` unchanged (unless clamping moves the view).
3. `minZoom ≤ zoom ≤ maxZoom`.
4. The visible rectangle always matches the transform used by renderers.

## Edge cases

| Case                        | Expected behavior                                            |
| --------------------------- | ------------------------------------------------------------ |
| Viewport 0×0                | no NaN; visible rect degenerates to the center               |
| Zoom factor ≤ 0 or NaN      | ignored                                                      |
| Map smaller than the screen | centered, no panning off-map                                 |
| DPR 1.5 / 2 / 3             | world coordinates unchanged; only backing-store size differs |

## Performance budget

O(1) per call, no allocation (caller-owned `out` points).

## Tests

| Test                                                                       | Kind | File                       |
| -------------------------------------------------------------------------- | ---- | -------------------------- |
| round trip, zoom about cursor, clamping, visible rect, fit, invalid inputs | unit | `tests/app/camera.test.ts` |

## Open questions

- Pinch-zoom on touch devices: deferred to 7.4 (QoL).
