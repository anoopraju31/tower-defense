// Spec: RND-02. The deliberately naive Canvas2D renderer (flag renderer=canvas2d). Every BASELINE choice below is
// what step 6.5 (RND-03) measures and removes; do not optimize this file.
import { TileKind } from '../../core/map/map-types';
import type { CameraView, RenderOverlay, Renderer, RenderStats } from '../../core/ports/renderer';
import type { ReadonlyWorld } from '../../core/world/world';
import { lerp } from '../interpolate';
import { colorAt, PALETTE } from '../palette';

/** The subset of HTMLCanvasElement the renderer needs (lets tests pass a recording fake). */
export interface Canvas2DSurface {
  width: number;
  height: number;
  getContext(contextId: '2d'): CanvasRenderingContext2D | null;
}

const TOWER_RADIUS_TILES = 0.36;
const BARREL_LENGTH_TILES = 0.45;
const PROJECTILE_DRAW_RADIUS = 3;
/** How long hitscan beams and pulse rings stay visible. */
const FLASH_TICKS = 8;

export class Canvas2DBaselineRenderer implements Renderer {
  readonly kind = 'canvas2d' as const;
  readonly stats: RenderStats = { drawCalls: 0, drawnEntities: 0, culledEntities: 0 };
  private readonly ctx: CanvasRenderingContext2D;

  constructor(private readonly surface: Canvas2DSurface) {
    const ctx = surface.getContext('2d');
    if (!ctx) throw new Error('Canvas2D context unavailable');
    this.ctx = ctx;
  }

  resize(cssWidth: number, cssHeight: number, devicePixelRatio: number): void {
    this.surface.width = Math.max(0, Math.round(cssWidth * devicePixelRatio));
    this.surface.height = Math.max(0, Math.round(cssHeight * devicePixelRatio));
  }

  render(world: ReadonlyWorld, camera: CameraView, alpha: number, overlay: RenderOverlay): void {
    const stats = this.stats;
    stats.drawCalls = 0;
    stats.drawnEntities = 0;
    stats.culledEntities = 0; // BASELINE: no culling, ever.
    if (this.surface.width === 0 || this.surface.height === 0) return;

    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.background;
    ctx.fillRect(0, 0, this.surface.width, this.surface.height);
    stats.drawCalls++;

    const dpr = camera.devicePixelRatio;
    const scale = camera.zoom * dpr;
    ctx.setTransform(
      scale,
      0,
      0,
      scale,
      (camera.viewportCssWidth / 2 - camera.centerX * camera.zoom) * dpr,
      (camera.viewportCssHeight / 2 - camera.centerY * camera.zoom) * dpr,
    );

    this.drawMap(world);
    this.drawOverlay(world, overlay);
    this.drawTowers(world, alpha);
    this.drawEnemies(world, alpha);
    this.drawProjectiles(world, alpha);
    this.drawShotFlashes(world, alpha);
  }

  dispose(): void {
    // Nothing to release: no offscreen buffers or listeners.
  }

  /** BASELINE: every tile, every frame, one fillRect each (static layer in 6.5). */
  private drawMap(world: ReadonlyWorld): void {
    const ctx = this.ctx;
    const map = world.map;
    const size = map.tileSize;
    for (let ty = 0; ty < map.height; ty++) {
      for (let tx = 0; tx < map.width; tx++) {
        const kind = map.tiles[ty * map.width + tx];
        ctx.fillStyle =
          kind === TileKind.Path
            ? PALETTE.path
            : kind === TileKind.Blocked
              ? PALETTE.blocked
              : (tx + ty) % 2 === 0
                ? PALETTE.grassA
                : PALETTE.grassB;
        ctx.fillRect(tx * size, ty * size, size, size);
        this.stats.drawCalls++;
      }
    }
    const bx = map.baseTileX * size;
    const by = map.baseTileY * size;
    ctx.fillStyle = PALETTE.base;
    ctx.fillRect(bx - size * 0.25, by - size * 0.25, size * 1.5, size * 1.5);
    ctx.fillStyle = PALETTE.baseCore;
    ctx.fillRect(bx + size * 0.15, by + size * 0.15, size * 0.7, size * 0.7);
    this.stats.drawCalls += 2;
  }

  private drawOverlay(world: ReadonlyWorld, overlay: RenderOverlay): void {
    const ctx = this.ctx;
    const map = world.map;
    const selected = overlay.selectedTowerId >= 0 ? world.towers.get(overlay.selectedTowerId) : undefined;
    if (selected) this.rangeCircle(selected.x, selected.y, selected.range);

    if (map.inBounds(overlay.hoverTileX, overlay.hoverTileY)) {
      const size = map.tileSize;
      ctx.fillStyle = overlay.hoverValid ? PALETTE.hoverValid : PALETTE.hoverInvalid;
      ctx.fillRect(overlay.hoverTileX * size, overlay.hoverTileY * size, size, size);
      this.stats.drawCalls++;
      if (overlay.previewRange > 0) {
        this.rangeCircle(
          map.tileCenterX(overlay.hoverTileX),
          map.tileCenterY(overlay.hoverTileY),
          overlay.previewRange,
        );
      }
    }
  }

  private rangeCircle(x: number, y: number, r: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.rangeFill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.rangeStroke;
    ctx.stroke();
    this.stats.drawCalls += 2;
  }

  /** BASELINE: per tower, body + barrel with style changes in between (batching by type in 6.5). */
  private drawTowers(world: ReadonlyWorld, alpha: number): void {
    const ctx = this.ctx;
    const size = world.map.tileSize;
    const towers = world.towers.items;
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i]!;
      ctx.beginPath();
      ctx.arc(t.x, t.y, size * TOWER_RADIUS_TILES, 0, Math.PI * 2);
      ctx.fillStyle = colorAt(PALETTE.towers, t.type);
      ctx.fill();
      // Tier pips: one small square per tier above 1.
      for (let k = 1; k < t.tier; k++) {
        ctx.fillStyle = PALETTE.towerBarrel;
        ctx.fillRect(t.x - size * 0.3 + (k - 1) * size * 0.2, t.y + size * 0.3, size * 0.12, size * 0.12);
        this.stats.drawCalls++;
      }
      const target = t.targetId >= 0 ? world.enemies.get(t.targetId) : undefined;
      let angle = -Math.PI / 2;
      if (target)
        angle = Math.atan2(
          lerp(target.prevY, target.y, alpha) - t.y,
          lerp(target.prevX, target.x, alpha) - t.x,
        );
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(
        t.x + Math.cos(angle) * size * BARREL_LENGTH_TILES,
        t.y + Math.sin(angle) * size * BARREL_LENGTH_TILES,
      );
      ctx.lineWidth = size * 0.16;
      ctx.lineCap = 'round';
      ctx.strokeStyle = PALETTE.towerBarrel;
      ctx.stroke();
      this.stats.drawCalls += 2;
      this.stats.drawnEntities++;
    }
  }

  /** BASELINE: one path + fill per enemy, plus a 2-rect health bar if damaged (atlas + batching in 6.5). */
  private drawEnemies(world: ReadonlyWorld, alpha: number): void {
    const ctx = this.ctx;
    const enemies = world.enemies.items;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i]!;
      const x = lerp(e.prevX, e.x, alpha);
      const y = lerp(e.prevY, e.y, alpha);
      ctx.beginPath();
      ctx.arc(x, y, e.radius, 0, Math.PI * 2);
      ctx.fillStyle = colorAt(PALETTE.enemies, e.type);
      ctx.fill();
      this.stats.drawCalls++;
      if (e.slowTicks > 0 || e.burnTicks > 0) {
        // Status pips (SIM-08): blue = slowed, orange = burning.
        ctx.fillStyle = e.burnTicks > 0 ? PALETTE.shell : PALETTE.pulse;
        ctx.fillRect(x - 2, y - 2, 4, 4);
        this.stats.drawCalls++;
      }
      if (e.armor > 0) {
        // Armored enemies get a steel rim.
        ctx.lineWidth = 2;
        ctx.strokeStyle = PALETTE.armor;
        ctx.stroke();
        this.stats.drawCalls++;
      }
      this.stats.drawnEntities++;
      if (e.hp < e.maxHp) {
        const w = e.radius * 2;
        const top = y - e.radius - 6;
        ctx.fillStyle = PALETTE.healthBack;
        ctx.fillRect(x - e.radius, top, w, 3);
        ctx.fillStyle = PALETTE.healthFront;
        ctx.fillRect(x - e.radius, top, w * Math.max(0, e.hp / e.maxHp), 3);
        this.stats.drawCalls += 2;
      }
    }
  }

  private drawProjectiles(world: ReadonlyWorld, alpha: number): void {
    const ctx = this.ctx;
    const projectiles = world.projectiles.items;
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i]!;
      const shell = world.content.towers[p.towerType]!.behavior === 'splash';
      ctx.beginPath();
      ctx.arc(
        lerp(p.prevX, p.x, alpha),
        lerp(p.prevY, p.y, alpha),
        shell ? PROJECTILE_DRAW_RADIUS * 1.7 : PROJECTILE_DRAW_RADIUS,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = shell ? PALETTE.shell : PALETTE.projectile;
      ctx.fill();
      this.stats.drawCalls++;
      this.stats.drawnEntities++;
    }
  }

  /**
   * Instant attacks have no projectile: draw a fading beam (hitscan) or expanding ring (pulse) for a few ticks after
   * `firedTick`. Derived from tower state; no effect entities until RND-07.
   */
  private drawShotFlashes(world: ReadonlyWorld, alpha: number): void {
    const ctx = this.ctx;
    const towers = world.towers.items;
    const types = world.content.towers;
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i]!;
      if (t.firedTick < 0) continue;
      // The shot happened during tick `firedTick`; world.tick is the next tick to simulate.
      const age = (world.tick - 1 - t.firedTick + alpha) / FLASH_TICKS;
      if (age < 0 || age >= 1) continue;
      const behavior = types[t.type]!.behavior;
      if (behavior !== 'hitscan' && behavior !== 'pulse') continue;
      ctx.globalAlpha = 1 - age;
      ctx.beginPath();
      if (behavior === 'hitscan') {
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(t.shotX, t.shotY);
        ctx.lineWidth = 2;
        ctx.strokeStyle = PALETTE.beam;
      } else {
        ctx.arc(t.x, t.y, t.range * (0.3 + 0.7 * age), 0, Math.PI * 2);
        ctx.lineWidth = 3;
        ctx.strokeStyle = PALETTE.pulse;
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      this.stats.drawCalls++;
    }
  }
}
