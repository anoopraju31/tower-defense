# RND-01: Renderer contract

- **ID:** RND-01
- **Status:** Accepted
- **Implements requirements:** Q2, Q3, P6 (from 6.5)
- **Built in step(s):** 2.1 (port finalized, baseline adapter), 6.5, 6.6
- **Related:** ADR-005, RND-02..07, `src/core/ports/renderer.ts`

## Purpose

One interface every renderer implements (Canvas2D baseline, Canvas2D optimized, WebGL2), so they can be swapped by
flag and compared on the same build.

## Contract

```ts
interface Renderer {
  readonly kind: RendererKind; // 'canvas2d' | 'canvas2d-opt' | 'webgl2'
  readonly stats: RenderStats; // { drawCalls, drawnEntities, culledEntities }, mutated per frame
  resize(cssWidth, cssHeight, devicePixelRatio): void;
  render(world: ReadonlyWorld, camera: CameraView, alpha: number, overlay: RenderOverlay): void;
  dispose(): void;
}

interface RenderOverlay {
  // UI state the renderer visualizes, read-only for it
  readonly hoverTileX: number; // -1 when the pointer is not over the map
  readonly hoverTileY: number;
  readonly hoverValid: boolean; // placement preview is legal (validated by core rules)
  readonly previewRange: number; // world units; 0 = no placement preview
  readonly selectedTowerId: EntityId; // -1 = none
}
```

- Concrete renderers get their canvas through the constructor (composition root). The port has no DOM types.
- `stats` is reset at the start of each `render` and filled during it.
- Draw order (all renderers): map → base → overlay under entities (range circles, hover tile) → towers → enemies →
  health bars → projectiles.

> **Port change (step 2.1):** `render` gained the `overlay` parameter. Placement preview, range circles, and selection
> are part of the picture, and the renderer must not read app/UI modules (dependency rules). Logged in `change-log.md`.

## Invariants

1. `render` never mutates the world, camera, or overlay.
2. Entity positions are interpolated with `alpha` (RND-06).
3. With the same inputs, all renderers draw the same things in the same places (visual parity; colors from one palette).
4. After `resize`, the backing store is `round(css × dpr)` device pixels and drawing stays crisp.
5. A renderer that cannot initialize (e.g. no WebGL2) throws from its constructor; the composition root falls back.

## Edge cases

| Case                                              | Expected behavior                  |
| ------------------------------------------------- | ---------------------------------- |
| Zero-size viewport (hidden tab, collapsed layout) | `render` returns early, stats zero |
| Selected tower no longer exists                   | no selection drawn                 |
| Hover tile out of bounds                          | no hover drawn                     |

## Performance budget

See RND-02 (baseline, unbudgeted by design) and PERF-01 (final: render ≤ 6 ms/frame at the stress scenario).

## Tests

| Test                                                                | Kind                                  | File                                     |
| ------------------------------------------------------------------- | ------------------------------------- | ---------------------------------------- |
| Baseline renderer draw counts, interpolation, overlay, early return | unit with a recording fake 2D context | `tests/render/canvas2d-baseline.test.ts` |

## Open questions

- None.
