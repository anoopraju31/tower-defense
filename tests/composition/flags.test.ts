// Spec: docs/01-architecture/composition-root.md (flag resolution), requirements-matrix E5 (baseline always selectable).
import { describe, expect, it, vi } from 'vitest';
import { FLAG_DEFINITIONS } from '../../src/composition/flag-definitions';
import {
  createFlagStore,
  defaultValues,
  enumFlag,
  flagsToSearch,
  integerFlag,
  booleanFlag,
  parseFlagsFromSearch,
  validateDefinitions,
} from '../../src/composition/flags';

const TEST_DEFS = {
  index: enumFlag({
    category: 'optimization',
    description: 'test',
    options: ['brute', 'grid'],
    default: 'brute',
    baseline: 'brute',
    optimized: 'grid',
    steps: { brute: '1.5', grid: '6.2' },
    live: true,
  }),
  perf: booleanFlag({ description: 'test', default: false, live: true }),
  seed: integerFlag({ description: 'test', default: 1, min: 0, max: 1000, live: false }),
} as const;

describe('flag catalog (FLAG_DEFINITIONS)', () => {
  it('is valid: default, baseline, optimized are options; every option has a step', () => {
    expect(validateDefinitions(FLAG_DEFINITIONS)).toEqual([]);
  });

  it('every optimization flag keeps a baseline distinct from its optimized value (baseline is never deleted)', () => {
    for (const def of Object.values(FLAG_DEFINITIONS)) {
      if (def.kind !== 'enum' || def.category !== 'optimization') continue;
      expect(def.options).toContain(def.baseline);
      expect(def.baseline).not.toBe(def.optimized);
    }
  });

  it('defaults to the baseline build', () => {
    for (const def of Object.values(FLAG_DEFINITIONS)) {
      if (def.kind === 'enum' && def.category === 'optimization') expect(def.default).toBe(def.baseline);
    }
  });
});

describe('validateDefinitions', () => {
  it('reports bad definitions', () => {
    const bad = {
      preset: booleanFlag({ description: '', default: false, live: true }),
      Bad_Key: integerFlag({ description: '', default: 5, min: 0, max: 3, live: true }),
      mode: enumFlag({
        category: 'optimization',
        description: '',
        options: ['a', 'b'],
        default: 'a',
        baseline: 'a',
        optimized: 'c' as 'a',
        steps: { a: '1', b: '' },
        live: true,
      }),
    };
    const problems = validateDefinitions(bad);
    expect(problems).toEqual(
      expect.arrayContaining([
        '"preset" is reserved',
        '"Bad_Key" must be lowercase kebab-case',
        'Bad_Key: default 5 outside [0, 3]',
        'mode: optimized "c" is not an option',
        'mode: option "b" has no step',
      ]),
    );
  });
});

describe('parseFlagsFromSearch', () => {
  it('returns defaults for an empty query', () => {
    expect(parseFlagsFromSearch('', TEST_DEFS)).toEqual({
      values: { index: 'brute', perf: false, seed: 1 },
      warnings: [],
    });
  });

  it('parses enum, boolean, and integer values, with or without "?"', () => {
    expect(parseFlagsFromSearch('?index=grid&perf=1&seed=42', TEST_DEFS).values).toEqual({
      index: 'grid',
      perf: true,
      seed: 42,
    });
    expect(parseFlagsFromSearch('perf=false&seed=0', TEST_DEFS).values).toMatchObject({
      perf: false,
      seed: 0,
    });
    expect(parseFlagsFromSearch('perf', TEST_DEFS).values.perf).toBe(true);
  });

  it('ignores unknown keys and invalid values with warnings, never throwing', () => {
    const { values, warnings } = parseFlagsFromSearch('index=quadtree&seed=-5&seed2=1&perf=maybe', TEST_DEFS);
    expect(values).toEqual({ index: 'brute', perf: false, seed: 1 });
    expect(warnings).toHaveLength(4);
    expect(warnings.join('\n')).toMatch(/quadtree/);
    expect(warnings.join('\n')).toMatch(/Unknown flag "seed2"/);
  });

  it('rejects non-integer and out-of-range seeds', () => {
    expect(parseFlagsFromSearch('seed=1.5', TEST_DEFS).values.seed).toBe(1);
    expect(parseFlagsFromSearch('seed=1001', TEST_DEFS).values.seed).toBe(1);
  });

  it('applies presets before explicit params', () => {
    expect(parseFlagsFromSearch('preset=optimized', TEST_DEFS).values.index).toBe('grid');
    expect(parseFlagsFromSearch('preset=optimized&index=brute', TEST_DEFS).values.index).toBe('brute');
    expect(parseFlagsFromSearch('index=grid&preset=baseline', TEST_DEFS).values.index).toBe('grid');
    expect(parseFlagsFromSearch('preset=fast', TEST_DEFS).warnings).toHaveLength(1);
  });

  it('presets do not touch setting flags', () => {
    expect(parseFlagsFromSearch('preset=optimized&scenario=showcase', FLAG_DEFINITIONS).values.scenario).toBe(
      'showcase',
    );
    expect(parseFlagsFromSearch('preset=optimized', FLAG_DEFINITIONS).values.scenario).toBe('standard');
  });

  it('a setting flag needs no baseline, optimized, or steps', () => {
    const defs = {
      level: enumFlag({
        category: 'setting',
        description: '',
        options: ['a', 'b'],
        default: 'b',
        live: false,
      }),
    };
    expect(validateDefinitions(defs)).toEqual([]);
  });

  it('an optimization flag with equal baseline and optimized is invalid', () => {
    const defs = {
      x: enumFlag({
        category: 'optimization',
        description: '',
        options: ['a', 'b'],
        default: 'a',
        baseline: 'a',
        optimized: 'a',
        steps: { a: '1', b: '2' },
        live: true,
      }),
    };
    expect(validateDefinitions(defs)).toContain('x: baseline and optimized must differ');
  });

  it('preset=optimized selects every optimized value in the real catalog', () => {
    const { values, warnings } = parseFlagsFromSearch('preset=optimized', FLAG_DEFINITIONS);
    expect(warnings).toEqual([]);
    expect(values).toMatchObject({
      renderer: 'webgl2',
      store: 'soa',
      index: 'grid',
      targeting: 'staggered',
      projectiles: 'own-target',
      effects: 'budget',
    });
  });
});

describe('flagsToSearch', () => {
  it('omits defaults and round-trips through the parser', () => {
    expect(flagsToSearch(TEST_DEFS, defaultValues(TEST_DEFS))).toBe('');
    const values = { index: 'grid', perf: true, seed: 7 } as const;
    const search = flagsToSearch(TEST_DEFS, { ...values });
    expect(search).toBe('index=grid&perf=1&seed=7');
    expect(parseFlagsFromSearch(search, TEST_DEFS).values).toEqual(values);
  });
});

describe('createFlagStore', () => {
  it('gets, sets, and notifies only on real changes', () => {
    const store = createFlagStore(TEST_DEFS, defaultValues(TEST_DEFS));
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    expect(store.set('index', 'grid')).toBe(true);
    expect(store.get('index')).toBe('grid');
    expect(listener).toHaveBeenCalledWith('index');

    expect(store.set('index', 'grid')).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    store.set('perf', true);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid values without changing state', () => {
    const store = createFlagStore(TEST_DEFS, defaultValues(TEST_DEFS));
    expect(store.set('index', 'quadtree' as 'grid')).toBe(false);
    expect(store.set('seed', 5000)).toBe(false);
    expect(store.set('seed', 2.5)).toBe(false);
    expect(store.snapshot()).toEqual({ index: 'brute', perf: false, seed: 1 });
  });

  it('snapshot is a copy', () => {
    const store = createFlagStore(TEST_DEFS, defaultValues(TEST_DEFS));
    const snap = store.snapshot() as { seed: number };
    snap.seed = 99;
    expect(store.get('seed')).toBe(1);
  });
});
