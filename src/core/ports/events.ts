// Spec: APP-02 (written before Phase 1), ADR-006.
import type { EntityId, EnemyTypeId, TowerTypeId } from './ids';

/**
 * Facts emitted by the core during ticks, flushed to subscribers once per frame by the app layer.
 * Only gameplay-relevant, low-frequency facts are events; per-entity high-frequency data (positions, projectile
 * spawns) is read from stores or counted by Metrics instead.
 */
export type GameEvent =
  | TowerPlaced
  | TowerUpgraded
  | TowerSold
  | EnemyKilled
  | EnemyLeaked
  | WaveStarted
  | WaveCleared
  | GameWon
  | GameLost;

interface EventBase {
  /** Tick on which the fact happened. */
  readonly tick: number;
}

export interface TowerPlaced extends EventBase {
  readonly type: 'TowerPlaced';
  readonly towerId: EntityId;
  readonly towerType: TowerTypeId;
  readonly tileX: number;
  readonly tileY: number;
  readonly cost: number;
}

export interface TowerUpgraded extends EventBase {
  readonly type: 'TowerUpgraded';
  readonly towerId: EntityId;
  readonly tier: number;
  readonly cost: number;
}

export interface TowerSold extends EventBase {
  readonly type: 'TowerSold';
  readonly towerId: EntityId;
  readonly refund: number;
}

export interface EnemyKilled extends EventBase {
  readonly type: 'EnemyKilled';
  readonly enemyId: EntityId;
  readonly enemyType: EnemyTypeId;
  readonly reward: number;
  readonly x: number;
  readonly y: number;
}

export interface EnemyLeaked extends EventBase {
  readonly type: 'EnemyLeaked';
  readonly enemyId: EntityId;
  readonly damage: number;
  readonly healthAfter: number;
}

export interface WaveStarted extends EventBase {
  readonly type: 'WaveStarted';
  /** 1-based wave number. */
  readonly wave: number;
  readonly calledEarly: boolean;
  readonly earlyBonus: number;
}

export interface WaveCleared extends EventBase {
  readonly type: 'WaveCleared';
  readonly wave: number;
}

export interface GameWon extends EventBase {
  readonly type: 'GameWon';
  readonly score: number;
}

export interface GameLost extends EventBase {
  readonly type: 'GameLost';
  readonly wave: number;
  readonly score: number;
}

export type GameEventType = GameEvent['type'];

/** Core-side output: systems and command handlers emit into this; the app drains it after ticking. */
export interface EventSink {
  emit(event: GameEvent): void;
}

/** App/UI-side subscription. Handlers run once per frame during the flush, never mid-tick. */
export interface EventSource {
  subscribe<T extends GameEventType>(
    type: T,
    handler: (event: Extract<GameEvent, { type: T }>) => void,
  ): Unsubscribe;
}

export type Unsubscribe = () => void;
