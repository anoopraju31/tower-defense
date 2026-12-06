// Spec: APP-02 (written before Phase 1), ADR-006.
import type { EntityId, TowerTypeId } from './ids';
import type { TargetingMode } from './targeting';

/** Player intents. Plain data; validated on dispatch and re-validated when applied at the next tick boundary. */
export type Command = PlaceTower | UpgradeTower | SellTower | SetTargetingMode | CallNextWave;

export interface PlaceTower {
  readonly type: 'PlaceTower';
  readonly towerType: TowerTypeId;
  readonly tileX: number;
  readonly tileY: number;
}

export interface UpgradeTower {
  readonly type: 'UpgradeTower';
  readonly towerId: EntityId;
}

export interface SellTower {
  readonly type: 'SellTower';
  readonly towerId: EntityId;
}

export interface SetTargetingMode {
  readonly type: 'SetTargetingMode';
  readonly towerId: EntityId;
  readonly mode: TargetingMode;
}

export interface CallNextWave {
  readonly type: 'CallNextWave';
}

export type CommandType = Command['type'];

/** Why a command was refused. Player errors are values, never exceptions (coding-conventions.md). */
export type CommandRejection =
  | 'not-playing'
  | 'unknown-tower-type'
  | 'out-of-bounds'
  | 'tile-not-buildable'
  | 'tile-occupied'
  | 'insufficient-funds'
  | 'tower-limit'
  | 'unknown-tower'
  | 'max-tier'
  | 'no-more-waves'
  | 'wave-spawning'
  | 'queue-full';

export type CommandResult = { readonly ok: true } | { readonly ok: false; readonly reason: CommandRejection };

/** Write side of the command bus, as seen by the UI and input layers. */
export interface CommandSink {
  dispatch(command: Command): CommandResult;
}

/** An applied command with the tick it took effect on. A seed plus this log replays a game exactly (SIM-11). */
export interface LoggedCommand {
  readonly tick: number;
  readonly command: Command;
}
