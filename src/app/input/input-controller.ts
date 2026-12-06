// Spec: APP-03. Pure input logic, run once per frame. Changes the world only through the CommandSink (invariant 1).
import { validateCommand } from '../../core/commands/command-handlers';
import type { CommandSink, PlaceTower } from '../../core/ports/commands';
import { TARGETING_MODES } from '../../core/targeting/strategies';
import type { World } from '../../core/world/world';
import type { Camera } from '../camera/camera';
import type { UiState } from '../ui-state';
import type { InputEvent } from './input-events';

export const DRAG_THRESHOLD_PX = 5;
export const KEY_PAN_SPEED_PX_PER_S = 900;
const WHEEL_ZOOM_RATE = 0.0015;
const KEY_ZOOM_FACTOR = 1.25;

const PAN_KEYS: Readonly<Record<string, readonly [number, number]>> = {
  w: [0, -1],
  arrowup: [0, -1],
  s: [0, 1],
  arrowdown: [0, 1],
  a: [-1, 0],
  arrowleft: [-1, 0],
  d: [1, 0],
  arrowright: [1, 0],
};

interface PointerPress {
  readonly button: number;
  readonly startX: number;
  readonly startY: number;
  lastX: number;
  lastY: number;
  dragging: boolean;
}

export class InputController {
  private pointerX = 0;
  private pointerY = 0;
  private pointerInside = false;
  private press: PointerPress | null = null;
  private readonly heldKeys = new Set<string>();
  private readonly point = { x: 0, y: 0 };

  constructor(
    private readonly camera: Camera,
    private readonly commands: CommandSink,
    /** Read for hover validation and tower lookup only; never mutated here. */
    private readonly world: World,
    private readonly ui: UiState,
  ) {}

  update(events: readonly InputEvent[], frameMs: number): void {
    for (const event of events) this.handle(event);
    this.applyKeyPan(frameMs);
    this.refreshHover();
    this.validateSelection();
  }

  private handle(e: InputEvent): void {
    switch (e.kind) {
      case 'pointer-move':
        this.pointerX = e.x;
        this.pointerY = e.y;
        this.pointerInside = true;
        if (this.press) this.dragTo(this.press, e.x, e.y);
        break;
      case 'pointer-down':
        this.pointerX = e.x;
        this.pointerY = e.y;
        this.pointerInside = true;
        this.press = { button: e.button, startX: e.x, startY: e.y, lastX: e.x, lastY: e.y, dragging: false };
        break;
      case 'pointer-up': {
        const press = this.press;
        this.press = null;
        if (!press || press.dragging) break; // invariant 4: a drag is never a click
        if (press.button === 0) this.click(e.x, e.y, e.shift);
        else if (press.button === 2) this.cancel();
        break;
      }
      case 'pointer-leave':
        this.pointerInside = false;
        break;
      case 'wheel':
        this.camera.zoomAt(Math.exp(-e.deltaY * WHEEL_ZOOM_RATE), e.x, e.y);
        break;
      case 'key-down':
        this.keyDown(e.key, e.repeat);
        break;
      case 'key-up':
        this.heldKeys.delete(e.key);
        break;
      case 'blur': // invariant 3: no stuck keys or drags after Alt-Tab
        this.heldKeys.clear();
        this.press = null;
        break;
    }
  }

  private dragTo(press: PointerPress, x: number, y: number): void {
    if (!press.dragging && Math.hypot(x - press.startX, y - press.startY) >= DRAG_THRESHOLD_PX) {
      press.dragging = true;
    }
    if (!press.dragging) return;
    // lastX/Y stay at the press point until the drag starts, so the content stays under the pointer.
    this.camera.panBy(x - press.lastX, y - press.lastY);
    press.lastX = x;
    press.lastY = y;
  }

  private keyDown(key: string, repeat: boolean): void {
    if (key in PAN_KEYS) {
      this.heldKeys.add(key);
      return;
    }
    if (repeat) return;
    if (key >= '1' && key <= '9') {
      const type = this.world.content.towers[Number(key) - 1];
      if (!type) return;
      this.ui.buildType = this.ui.buildType === type.id ? null : type.id;
      if (this.ui.buildType) this.ui.selectedTowerId = -1;
    } else if (key === 'escape') {
      this.cancel();
    } else if (key === 'n' || key === ' ') {
      this.commands.dispatch({ type: 'CallNextWave' });
    } else if (key === 'u' || key === 'x' || key === 'delete' || key === 't') {
      this.selectedTowerCommand(key);
    } else if (key === '+' || key === '=') {
      this.camera.zoomAt(
        KEY_ZOOM_FACTOR,
        this.camera.viewportCssWidth / 2,
        this.camera.viewportCssHeight / 2,
      );
    } else if (key === '-') {
      this.camera.zoomAt(
        1 / KEY_ZOOM_FACTOR,
        this.camera.viewportCssWidth / 2,
        this.camera.viewportCssHeight / 2,
      );
    }
  }

  /** Phase 3 keys (APP-03): upgrade, sell, cycle targeting on the selected tower. */
  private selectedTowerCommand(key: string): void {
    const towerId = this.ui.selectedTowerId;
    const tower = towerId >= 0 ? this.world.towers.get(towerId) : undefined;
    if (!tower) return;
    if (key === 'u') this.commands.dispatch({ type: 'UpgradeTower', towerId });
    else if (key === 't') {
      const next = TARGETING_MODES[(TARGETING_MODES.indexOf(tower.mode) + 1) % TARGETING_MODES.length]!;
      this.commands.dispatch({ type: 'SetTargetingMode', towerId, mode: next });
    } else this.commands.dispatch({ type: 'SellTower', towerId });
  }

  private applyKeyPan(frameMs: number): void {
    if (this.heldKeys.size === 0) return;
    let dx = 0;
    let dy = 0;
    for (const key of this.heldKeys) {
      dx += PAN_KEYS[key]![0];
      dy += PAN_KEYS[key]![1];
    }
    const distance = (KEY_PAN_SPEED_PX_PER_S * Math.min(frameMs, 100)) / 1000;
    // Moving the view right means content moves left.
    this.camera.panBy(-Math.sign(dx) * distance, -Math.sign(dy) * distance);
  }

  private click(x: number, y: number, shift: boolean): void {
    const tile = this.tileAt(x, y);
    if (this.ui.buildType) {
      const result = this.commands.dispatch(this.placeCommand(this.ui.buildType, tile.x, tile.y));
      if (result.ok && !shift) this.ui.buildType = null;
      return;
    }
    const map = this.world.map;
    this.ui.selectedTowerId = map.inBounds(tile.x, tile.y)
      ? this.world.towerAt[tile.y * map.width + tile.x]!
      : -1;
  }

  private cancel(): void {
    if (this.ui.buildType) this.ui.buildType = null;
    else this.ui.selectedTowerId = -1;
  }

  private refreshHover(): void {
    const ui = this.ui;
    if (this.world.status !== 'playing') ui.buildType = null;
    if (!this.pointerInside || !ui.buildType) {
      ui.hoverTileX = ui.hoverTileY = -1;
      ui.hoverValid = false;
      ui.previewRange = 0;
      return;
    }
    const tile = this.tileAt(this.pointerX, this.pointerY);
    if (!this.world.map.inBounds(tile.x, tile.y)) {
      ui.hoverTileX = ui.hoverTileY = -1;
      ui.hoverValid = false;
      ui.previewRange = 0;
      return;
    }
    ui.hoverTileX = tile.x;
    ui.hoverTileY = tile.y;
    // Same rule as the command handler, so preview and outcome never disagree.
    ui.hoverValid = validateCommand(this.world, this.placeCommand(ui.buildType, tile.x, tile.y)).ok;
    const typeIndex = this.world.content.towerIndex.get(ui.buildType);
    ui.previewRange = typeIndex === undefined ? 0 : this.world.content.towers[typeIndex]!.tiers[0]!.range;
  }

  private validateSelection(): void {
    if (this.ui.selectedTowerId >= 0 && !this.world.towers.has(this.ui.selectedTowerId))
      this.ui.selectedTowerId = -1;
  }

  private tileAt(x: number, y: number): { x: number; y: number } {
    this.camera.screenToWorld(x, y, this.point);
    const map = this.world.map;
    this.point.x = map.worldToTileX(this.point.x);
    this.point.y = map.worldToTileY(this.point.y);
    return this.point;
  }

  private placeCommand(towerType: string, tileX: number, tileY: number): PlaceTower {
    return { type: 'PlaceTower', towerType, tileX, tileY };
  }
}
