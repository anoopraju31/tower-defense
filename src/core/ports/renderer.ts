// Spec: RND-01 (written before Phase 2), ADR-005.
import type { EntityId } from './ids';
import type { ReadonlyWorld } from '../world/world';

export type RendererKind = 'canvas2d' | 'canvas2d-opt' | 'webgl2';

/**
 * What the renderer needs from the camera (RND-05). Produced by the app layer each frame.
 * World units are simulation coordinates; CSS pixels are layout pixels; device pixels = CSS * dpr.
 */
export interface CameraView {
  /** World-space center of the view. */
  readonly centerX: number;
  readonly centerY: number;
  /** CSS pixels per world unit. */
  readonly zoom: number;
  readonly viewportCssWidth: number;
  readonly viewportCssHeight: number;
  readonly devicePixelRatio: number;
  /** Visible world rectangle (for culling). */
  readonly visibleMinX: number;
  readonly visibleMinY: number;
  readonly visibleMaxX: number;
  readonly visibleMaxY: number;
}

/** Per-frame render counters, mutated in place by the renderer (no per-frame allocation). */
export interface RenderStats {
  drawCalls: number;
  drawnEntities: number;
  culledEntities: number;
}

/** UI state the renderer visualizes (RND-01). Read-only for the renderer; owned by the app layer. */
export interface RenderOverlay {
  /** Hovered tile, or -1 when the pointer is not over the map. */
  readonly hoverTileX: number;
  readonly hoverTileY: number;
  /** Placement preview is legal (validated with the core rules). */
  readonly hoverValid: boolean;
  /** Range of the tower being placed, world units; 0 = no placement preview. */
  readonly previewRange: number;
  /** Selected tower, or -1. */
  readonly selectedTowerId: EntityId;
}

/**
 * Draws one frame from a read-only world. The concrete renderer receives its canvas through its constructor in the
 * composition root, so this port contains no DOM types and the core compiles without the DOM lib.
 *
 * Contract:
 * - `render` never mutates the world.
 * - `alpha` in [0, 1): interpolate each entity between its previous-tick and current-tick position (RND-06).
 * - Cost must not scale with entities outside `camera`'s visible rectangle (brief P6) — met from step 6.5;
 *   the baseline renderer deliberately draws everything.
 * - `dispose` releases GPU/offscreen resources and listeners; the instance is unusable afterwards.
 */
export interface Renderer {
  readonly kind: RendererKind;
  readonly stats: RenderStats;
  resize(cssWidth: number, cssHeight: number, devicePixelRatio: number): void;
  render(world: ReadonlyWorld, camera: CameraView, alpha: number, overlay: RenderOverlay): void;
  dispose(): void;
}
