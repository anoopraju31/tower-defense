# RND-02: Canvas2D baseline renderer

- **ID:** RND-02
- **Status:** Accepted
- **Implements requirements:** Q2, Q3 (baseline for P2/P3/P6 measurements)
- **Built in step(s):** 2.1
- **Related:** RND-01, RND-03 (its optimized successor), ADR-005

## Purpose

The deliberately naive renderer: correct, readable, and representative of a first implementation. It is the "before"
for every rendering optimization in Phase 6, so it must not be secretly optimized.

## Contract

`Canvas2DBaselineRenderer` (`src/render/canvas2d/canvas2d-baseline-renderer.ts`), `kind = 'canvas2d'`, flag
`renderer=canvas2d`. Constructor: `(canvas: Canvas2DSurface)` where `Canvas2DSurface` is the subset of
`HTMLCanvasElement` it uses (`width`, `height`, `getContext('2d')`), so tests can pass a recording fake.

Each frame, in this order (all `// BASELINE`):

1. Reset transform, clear the whole backing store.
2. Set the camera transform: `scale = zoom × dpr`, `translate = (viewportCss/2 − center × zoom) × dpr`.
3. **Map every frame:** one `fillRect` per tile for all `width × height` tiles (no static layer, no culling).
4. Base: one filled square.
5. Overlay: range circle of the selected tower; hover tile (green valid / red invalid) and preview range.
6. Towers: per tower, a filled circle and a barrel line toward its interpolated target (2 draw calls, style changes).
7. Enemies: per enemy, `beginPath/arc/fill` with its type color; if damaged, a 2-rect health bar.
8. Projectiles: per projectile, `beginPath/arc/fill`.

No culling: everything is drawn even when off-screen. `stats.culledEntities` is always 0. `stats.drawCalls` counts
fill/stroke calls; `stats.drawnEntities` counts towers + enemies + projectiles drawn.

Colors come from `src/render/palette.ts` (shared with later renderers for visual parity).

## Invariants

1. Draw calls ≥ tiles + entities each frame (it is the per-entity baseline).
2. Interpolated position = `prev + (current − prev) × alpha`.
3. Visual order as in RND-01.

## Edge cases

See RND-01.

## Performance budget

None by design: its breaking points are measured in Phase 5 (step 5.5) and shown in the demo.

## Tests

| Test                                                                                                                     | Kind                     | File                                     |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------ | ---------------------------------------- |
| tile count fills, one arc per enemy/projectile, health bar only when damaged, interpolation, no culling, overlay drawing | unit (recording context) | `tests/render/canvas2d-baseline.test.ts` |

## Open questions

- None.
