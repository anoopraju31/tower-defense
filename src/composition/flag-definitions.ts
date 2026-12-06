// The flag catalog. Every optimization in Phase 6 is a value of one of these flags; the baseline value never goes away.
// Spec: PERF-04 (full catalog spec, written before Phase 5), PERF-05 (optimization ladder), roadmap.md Phase 6.
import { booleanFlag, enumFlag, integerFlag } from './flags';
import type { FlagValuesOf } from './flags';

export const FLAG_DEFINITIONS = {
  renderer: enumFlag({
    category: 'optimization',
    description: 'Renderer implementation (ADR-005).',
    options: ['canvas2d', 'canvas2d-opt', 'webgl2'],
    default: 'canvas2d',
    baseline: 'canvas2d',
    optimized: 'webgl2',
    steps: { canvas2d: '2.1', 'canvas2d-opt': '6.5', webgl2: '6.6' },
    live: true,
  }),
  store: enumFlag({
    category: 'optimization',
    description: 'Entity store layout and matching systems (ADR-003).',
    options: ['objects', 'soa'],
    default: 'objects',
    baseline: 'objects',
    optimized: 'soa',
    steps: { objects: '1.2', soa: '6.1' },
    live: true,
  }),
  index: enumFlag({
    category: 'optimization',
    description: 'Spatial index used for targeting, splash, and culling (ADR-004).',
    options: ['brute', 'grid'],
    default: 'brute',
    baseline: 'brute',
    optimized: 'grid',
    steps: { brute: '1.5', grid: '6.2' },
    live: true,
  }),
  targeting: enumFlag({
    category: 'optimization',
    description: 'Retargeting policy: every tick vs staggered with sticky targets.',
    options: ['every-tick', 'staggered'],
    default: 'every-tick',
    baseline: 'every-tick',
    optimized: 'staggered',
    steps: { 'every-tick': '1.6', staggered: '6.3' },
    live: true,
  }),
  projectiles: enumFlag({
    category: 'optimization',
    description: 'Projectile collision: test all enemies vs own target only, AoE via index.',
    options: ['all-enemies', 'own-target'],
    default: 'all-enemies',
    baseline: 'all-enemies',
    optimized: 'own-target',
    steps: { 'all-enemies': '1.7', 'own-target': '6.4' },
    live: true,
  }),
  effects: enumFlag({
    category: 'optimization',
    description: 'Visual effects allocation: unbounded vs ring buffers with adaptive caps.',
    options: ['unbounded', 'budget'],
    default: 'unbounded',
    baseline: 'unbounded',
    optimized: 'budget',
    steps: { unbounded: '7.1', budget: '6.7' },
    live: true,
  }),
  scenario: enumFlag({
    category: 'setting',
    description:
      'What to load: sandbox (endless stream, build freely) or showcase (pre-built towers, for screenshots and demos). Waves arrive in 3.5; stress scenarios in 5.2.',
    options: ['sandbox', 'showcase'],
    default: 'sandbox',
    live: false,
  }),
  perf: booleanFlag({
    description: 'Show the PerfOverlay (FPS, p95, % frames > 33 ms, counts, per-system timings).',
    default: false,
    live: true,
  }),
  seed: integerFlag({
    description: 'Seed for the simulation RNG (SIM-11). Changing it restarts the game.',
    default: 1,
    min: 0,
    max: 0x7fffffff,
    live: false,
  }),
} as const;

export type FlagDefinitions = typeof FLAG_DEFINITIONS;
export type FlagKey = keyof FlagDefinitions & string;
export type FlagValues = FlagValuesOf<FlagDefinitions>;
