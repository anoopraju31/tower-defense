// Spec: SIM-08. Status effect application rules. Called by attacks on hit; ticked by StatusEffectsSystem.
import type { TowerTier } from '../content/types';
import type { EnemyRecord } from './records';

export const MAX_BURN_STACKS = 3;

/** Slow does not stack: the stronger factor (after resist) wins; the duration becomes the longer one. */
export function applySlow(enemy: EnemyRecord, factor: number, ticks: number): void {
  if (!enemy.alive) return;
  const effective = factor * (1 - enemy.slowResist);
  if (effective <= 0) return;
  if (effective > enemy.slow) enemy.slow = effective;
  if (ticks > enemy.slowTicks) enemy.slowTicks = ticks;
}

/** Burn stacks up to MAX_BURN_STACKS; dps per stack is the strongest applied; the duration becomes the longer one. */
export function applyBurn(enemy: EnemyRecord, dps: number, ticks: number): void {
  if (!enemy.alive) return;
  if (enemy.burnStacks < MAX_BURN_STACKS) enemy.burnStacks++;
  if (dps > enemy.burnDps) enemy.burnDps = dps;
  if (ticks > enemy.burnTicks) enemy.burnTicks = ticks;
}

/** Applies a tower tier's on-hit effects (if any) to an enemy that was just hit. */
export function applyTierEffects(enemy: EnemyRecord, tier: TowerTier): void {
  if (tier.slowFactor > 0) applySlow(enemy, tier.slowFactor, tier.slowTicks);
  if (tier.burnDps > 0) applyBurn(enemy, tier.burnDps, tier.burnTicks);
}
