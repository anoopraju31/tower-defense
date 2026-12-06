// Spec: SIM-06 §Contract. One stateless strategy per targeting mode; ties go to the lowest EntityId.
import type { TargetCandidates, TargetingMode, TargetingStrategy } from '../ports/targeting';

/** Returns the index of the minimum (or maximum, if `maximize`) of `key`, ties broken by lowest id. -1 if empty. */
function pickBy(c: TargetCandidates, key: Float32Array, maximize: boolean): number {
  let best = -1;
  let bestKey = 0;
  let bestId = 0;
  for (let i = 0; i < c.count; i++) {
    const k = key[i]!;
    const id = c.ids[i]!;
    if (best === -1 || (maximize ? k > bestKey : k < bestKey) || (k === bestKey && id < bestId)) {
      best = i;
      bestKey = k;
      bestId = id;
    }
  }
  return best;
}

export const FirstStrategy: TargetingStrategy = {
  mode: 'first',
  pick: (c) => pickBy(c, c.remaining, false),
};

export const LastStrategy: TargetingStrategy = {
  mode: 'last',
  pick: (c) => pickBy(c, c.remaining, true),
};

export const StrongestStrategy: TargetingStrategy = {
  mode: 'strongest',
  pick: (c) => pickBy(c, c.hp, true),
};

export const ClosestStrategy: TargetingStrategy = {
  mode: 'closest',
  pick: (c) => pickBy(c, c.dist2, false),
};

export const TARGETING_STRATEGIES: Readonly<Record<TargetingMode, TargetingStrategy>> = {
  first: FirstStrategy,
  last: LastStrategy,
  strongest: StrongestStrategy,
  closest: ClosestStrategy,
};

export const TARGETING_MODES: readonly TargetingMode[] = ['first', 'last', 'strongest', 'closest'];
