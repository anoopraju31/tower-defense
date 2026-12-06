// Spec: RND-05. Pan/zoom camera. Pure TypeScript (no DOM): screen = (world - center) * zoom + viewport / 2.
import type { CameraView } from '../../core/ports/renderer';

export interface CameraOptions {
  readonly minZoom?: number;
  readonly maxZoom?: number;
  /** World units the view may extend beyond the map edges. */
  readonly margin?: number;
}

export interface MutablePoint {
  x: number;
  y: number;
}

export class Camera implements CameraView {
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly margin: number;

  centerX = 0;
  centerY = 0;
  zoom = 1;
  viewportCssWidth = 0;
  viewportCssHeight = 0;
  devicePixelRatio = 1;
  visibleMinX = 0;
  visibleMinY = 0;
  visibleMaxX = 0;
  visibleMaxY = 0;

  private worldWidth = 0;
  private worldHeight = 0;
  private readonly scratch: MutablePoint = { x: 0, y: 0 };

  constructor(options: CameraOptions = {}) {
    this.minZoom = options.minZoom ?? 0.35;
    this.maxZoom = options.maxZoom ?? 3;
    this.margin = options.margin ?? 64;
  }

  setWorldBounds(width: number, height: number): void {
    this.worldWidth = width;
    this.worldHeight = height;
    this.update();
  }

  setViewport(cssWidth: number, cssHeight: number, devicePixelRatio: number): void {
    this.viewportCssWidth = Math.max(0, cssWidth);
    this.viewportCssHeight = Math.max(0, cssHeight);
    this.devicePixelRatio = devicePixelRatio > 0 ? devicePixelRatio : 1;
    this.update();
  }

  /** Moves the view so content follows a pointer drag of (dx, dy) CSS pixels. */
  panBy(dxCss: number, dyCss: number): void {
    this.centerX -= dxCss / this.zoom;
    this.centerY -= dyCss / this.zoom;
    this.update();
  }

  /** Zooms by `factor`, keeping the world point under (screenX, screenY) fixed (invariant 2). */
  zoomAt(factor: number, screenX: number, screenY: number): void {
    if (!(factor > 0) || !Number.isFinite(factor)) return;
    const anchor = this.scratch;
    this.screenToWorld(screenX, screenY, anchor);
    this.zoom = this.clampZoom(this.zoom * factor);
    this.centerX = anchor.x - (screenX - this.viewportCssWidth / 2) / this.zoom;
    this.centerY = anchor.y - (screenY - this.viewportCssHeight / 2) / this.zoom;
    this.update();
  }

  setZoom(zoom: number): void {
    if (!(zoom > 0) || !Number.isFinite(zoom)) return;
    this.zoom = this.clampZoom(zoom);
    this.update();
  }

  centerOn(x: number, y: number): void {
    this.centerX = x;
    this.centerY = y;
    this.update();
  }

  /** Largest zoom that shows the whole map (clamped), centered. No-op without a viewport. */
  fitToWorld(): void {
    if (this.viewportCssWidth === 0 || this.viewportCssHeight === 0 || this.worldWidth === 0) return;
    this.zoom = this.clampZoom(
      Math.min(this.viewportCssWidth / this.worldWidth, this.viewportCssHeight / this.worldHeight),
    );
    this.centerX = this.worldWidth / 2;
    this.centerY = this.worldHeight / 2;
    this.update();
  }

  screenToWorld(sx: number, sy: number, out: MutablePoint): void {
    out.x = (sx - this.viewportCssWidth / 2) / this.zoom + this.centerX;
    out.y = (sy - this.viewportCssHeight / 2) / this.zoom + this.centerY;
  }

  worldToScreen(wx: number, wy: number, out: MutablePoint): void {
    out.x = (wx - this.centerX) * this.zoom + this.viewportCssWidth / 2;
    out.y = (wy - this.centerY) * this.zoom + this.viewportCssHeight / 2;
  }

  private clampZoom(zoom: number): number {
    return Math.min(this.maxZoom, Math.max(this.minZoom, zoom));
  }

  /** Clamps the center (RND-05 §Clamping) and recomputes the visible rectangle (invariant 4). */
  private update(): void {
    const halfW = this.viewportCssWidth / (2 * this.zoom);
    const halfH = this.viewportCssHeight / (2 * this.zoom);
    this.centerX = clampAxis(this.centerX, halfW, this.worldWidth, this.margin);
    this.centerY = clampAxis(this.centerY, halfH, this.worldHeight, this.margin);
    this.visibleMinX = this.centerX - halfW;
    this.visibleMaxX = this.centerX + halfW;
    this.visibleMinY = this.centerY - halfH;
    this.visibleMaxY = this.centerY + halfH;
  }
}

function clampAxis(center: number, halfSpan: number, worldSpan: number, margin: number): number {
  if (worldSpan <= 0) return center;
  if (2 * halfSpan >= worldSpan + 2 * margin) return worldSpan / 2;
  return Math.min(worldSpan + margin - halfSpan, Math.max(-margin + halfSpan, center));
}
