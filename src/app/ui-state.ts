// Spec: APP-03, RND-01. App-side UI state: what the player is doing. Also the renderer's overlay (read-only there).
import type { TowerTypeId } from '../core/ports/ids';
import type { RenderOverlay } from '../core/ports/renderer';

export interface UiState extends RenderOverlay {
  /** Tower type being placed, or null when not in build mode. */
  buildType: TowerTypeId | null;
  selectedTowerId: number;
  hoverTileX: number;
  hoverTileY: number;
  hoverValid: boolean;
  previewRange: number;
}

export function createUiState(): UiState {
  return {
    buildType: null,
    selectedTowerId: -1,
    hoverTileX: -1,
    hoverTileY: -1,
    hoverValid: false,
    previewRange: 0,
  };
}
