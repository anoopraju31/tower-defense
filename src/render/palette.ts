// Shared colors for every renderer (RND-01 invariant 3: visual parity). Visual design system in UI-04 (Phase 4/7).
export const PALETTE = {
  background: '#0f1419',
  grassA: '#1d2b22',
  grassB: '#203026',
  path: '#5c4b37',
  blocked: '#2a3038',
  base: '#e6b450',
  baseCore: '#ffd580',
  /** Tower body colors by tower type index. */
  towers: ['#59c2ff', '#ff8f40', '#c2d94c', '#d2a6ff', '#95e6cb'],
  towerBarrel: '#e6e1cf',
  /** Enemy colors by enemy type index. */
  enemies: ['#f07178', '#ffb454', '#a37acc', '#7fd962', '#39bae6', '#ff3333'],
  projectile: '#fff3b0',
  /** Splash shells (larger, warmer). */
  shell: '#ffb454',
  /** Hitscan beam and pulse ring flashes (SIM-07 firedTick). */
  beam: '#d2a6ff',
  pulse: '#9be7ff',
  armor: '#c0c8d0',
  healthBack: 'rgba(0, 0, 0, 0.6)',
  healthFront: '#7fd962',
  rangeFill: 'rgba(89, 194, 255, 0.10)',
  rangeStroke: 'rgba(89, 194, 255, 0.55)',
  hoverValid: 'rgba(127, 217, 98, 0.35)',
  hoverInvalid: 'rgba(240, 113, 120, 0.40)',
  selection: '#ffffff',
} as const;

export function colorAt(list: readonly string[], index: number): string {
  return list[index % list.length]!;
}
