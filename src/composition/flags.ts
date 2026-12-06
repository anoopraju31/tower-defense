// Feature-flag registry: typed definitions, URL parsing, and a reactive store for runtime toggles.
// Spec: docs/01-architecture/composition-root.md; full flag catalog spec PERF-04 (written before Phase 5).
// Not a hot path: runs on boot and when the debug panel changes a flag.

/**
 * `optimization` flags select between a baseline and optimized implementations (presets apply to them; baseline and
 * optimized are required). `setting` flags are plain choices such as the scenario to load.
 */
export type FlagCategory = 'optimization' | 'setting';

export interface EnumFlagDefinition<O extends string = string> {
  readonly kind: 'enum';
  readonly category: FlagCategory;
  readonly description: string;
  readonly options: readonly O[];
  readonly default: O;
  /** Optimization flags: the naive implementation. Must always stay selectable (AGENTS.md hard constraints). */
  readonly baseline?: O;
  /** Optimization flags: the fully optimized implementation, selected by `?preset=optimized`. */
  readonly optimized?: O;
  /** Roadmap step that delivers each option (shown in the debug panel). */
  readonly steps?: { readonly [K in O]: string };
  /** True if the flag can change at runtime without reload (required for the demo video). */
  readonly live: boolean;
}

export interface BooleanFlagDefinition {
  readonly kind: 'boolean';
  readonly description: string;
  readonly default: boolean;
  readonly live: boolean;
}

export interface IntegerFlagDefinition {
  readonly kind: 'integer';
  readonly description: string;
  readonly default: number;
  readonly min: number;
  readonly max: number;
  readonly live: boolean;
}

export type FlagDefinition = EnumFlagDefinition | BooleanFlagDefinition | IntegerFlagDefinition;
export type FlagDefinitionMap = { readonly [key: string]: FlagDefinition };

export type FlagValueOf<D extends FlagDefinition> =
  D extends EnumFlagDefinition<infer O> ? O : D extends BooleanFlagDefinition ? boolean : number;

export type FlagValuesOf<M extends FlagDefinitionMap> = { -readonly [K in keyof M]: FlagValueOf<M[K]> };

/** Reserved URL parameter: `?preset=baseline|optimized` sets every optimization flag before explicit params. */
export const PRESET_PARAM = 'preset';
export type Preset = 'baseline' | 'optimized';

/** Helper that keeps option literals narrow: `enumFlag({ options: ['a', 'b'], ... })`. */
export function enumFlag<const O extends string>(
  def: Omit<EnumFlagDefinition<O>, 'kind'>,
): EnumFlagDefinition<O> {
  return { kind: 'enum', ...def };
}

export function booleanFlag(def: Omit<BooleanFlagDefinition, 'kind'>): BooleanFlagDefinition {
  return { kind: 'boolean', ...def };
}

export function integerFlag(def: Omit<IntegerFlagDefinition, 'kind'>): IntegerFlagDefinition {
  return { kind: 'integer', ...def };
}

/** Returns a list of problems with a definition map (empty when valid). Checked by tests and at boot. */
export function validateDefinitions(defs: FlagDefinitionMap): string[] {
  const problems: string[] = [];
  for (const [key, def] of Object.entries(defs)) {
    if (key === PRESET_PARAM) problems.push(`"${key}" is reserved`);
    if (!/^[a-z][a-z0-9-]*$/.test(key)) problems.push(`"${key}" must be lowercase kebab-case`);
    if (def.kind === 'enum') {
      if (new Set(def.options).size !== def.options.length) problems.push(`${key}: duplicate options`);
      const optimization = def.category === 'optimization';
      const fields = optimization ? (['default', 'baseline', 'optimized'] as const) : (['default'] as const);
      for (const field of fields) {
        const value = def[field];
        if (value === undefined || !def.options.includes(value)) {
          problems.push(`${key}: ${field} "${String(value)}" is not an option`);
        }
      }
      if (optimization) {
        if (def.baseline === def.optimized) problems.push(`${key}: baseline and optimized must differ`);
        for (const option of def.options) {
          if (!def.steps?.[option]) problems.push(`${key}: option "${option}" has no step`);
        }
      }
    } else if (def.kind === 'integer') {
      if (!Number.isInteger(def.default) || def.default < def.min || def.default > def.max) {
        problems.push(`${key}: default ${def.default} outside [${def.min}, ${def.max}]`);
      }
    }
  }
  return problems;
}

export function defaultValues<M extends FlagDefinitionMap>(defs: M): FlagValuesOf<M> {
  const values: Record<string, string | boolean | number> = {};
  for (const [key, def] of Object.entries(defs)) values[key] = def.default;
  return values as FlagValuesOf<M>;
}

/** Parses one raw string for a flag. Returns undefined when invalid. */
export function parseFlagValue(def: FlagDefinition, raw: string): string | boolean | number | undefined {
  switch (def.kind) {
    case 'enum':
      return (def.options as readonly string[]).includes(raw) ? raw : undefined;
    case 'boolean':
      if (raw === '1' || raw === 'true' || raw === '') return true;
      if (raw === '0' || raw === 'false') return false;
      return undefined;
    case 'integer': {
      if (!/^-?\d+$/.test(raw)) return undefined;
      const n = Number(raw);
      return n >= def.min && n <= def.max ? n : undefined;
    }
  }
}

export interface ParsedFlags<M extends FlagDefinitionMap> {
  readonly values: FlagValuesOf<M>;
  /** Human-readable problems (unknown keys, invalid values). The composition root logs them; they never throw. */
  readonly warnings: string[];
}

/** Parses `location.search` (with or without a leading "?"). Order: defaults <- preset <- explicit params. */
export function parseFlagsFromSearch<M extends FlagDefinitionMap>(search: string, defs: M): ParsedFlags<M> {
  const params = new URLSearchParams(search);
  const values: Record<string, string | boolean | number> = defaultValues(defs);
  const warnings: string[] = [];

  const preset = params.get(PRESET_PARAM);
  if (preset !== null) {
    if (preset === 'baseline' || preset === 'optimized') {
      for (const [key, def] of Object.entries(defs)) {
        const value = def.kind === 'enum' && def.category === 'optimization' ? def[preset] : undefined;
        if (value !== undefined) values[key] = value;
      }
    } else {
      warnings.push(`Unknown preset "${preset}" (expected baseline or optimized); ignored.`);
    }
  }

  for (const [key, raw] of params) {
    if (key === PRESET_PARAM) continue;
    const def = defs[key];
    if (!def) {
      warnings.push(`Unknown flag "${key}"; ignored.`);
      continue;
    }
    const parsed = parseFlagValue(def, raw);
    if (parsed === undefined) {
      warnings.push(`Invalid value "${raw}" for flag "${key}"; using ${String(values[key])}.`);
      continue;
    }
    values[key] = parsed;
  }
  return { values: values as FlagValuesOf<M>, warnings };
}

/** Serializes non-default values back to a query string (no leading "?"), in definition order. */
export function flagsToSearch<M extends FlagDefinitionMap>(defs: M, values: FlagValuesOf<M>): string {
  const params = new URLSearchParams();
  for (const [key, def] of Object.entries(defs)) {
    const value = (values as Record<string, string | boolean | number>)[key];
    if (value === undefined || value === def.default) continue;
    params.set(key, def.kind === 'boolean' ? (value ? '1' : '0') : String(value));
  }
  return params.toString();
}

export type FlagListener<M extends FlagDefinitionMap> = (key: keyof M & string) => void;

/** Reactive flag state for runtime toggling (debug panel, demo). */
export interface FlagStore<M extends FlagDefinitionMap> {
  readonly definitions: M;
  get<K extends keyof M & string>(key: K): FlagValueOf<M[K]>;
  /** Sets a flag if the value is valid for it. Returns false (and changes nothing) otherwise. */
  set<K extends keyof M & string>(key: K, value: FlagValueOf<M[K]>): boolean;
  snapshot(): Readonly<FlagValuesOf<M>>;
  /** Called after a value actually changes. Returns an unsubscribe function. */
  subscribe(listener: FlagListener<M>): () => void;
}

export function createFlagStore<M extends FlagDefinitionMap>(
  defs: M,
  initial: FlagValuesOf<M>,
): FlagStore<M> {
  const values = { ...initial } as Record<string, string | boolean | number>;
  const listeners = new Set<FlagListener<M>>();

  return {
    definitions: defs,
    get: (key) => values[key] as FlagValueOf<M[typeof key]>,
    set(key, value) {
      const def = defs[key];
      if (!def || parseFlagValue(def, String(value)) !== value) return false;
      if (values[key] === value) return true;
      values[key] = value;
      for (const listener of listeners) listener(key);
      return true;
    },
    snapshot: () => ({ ...values }) as FlagValuesOf<M>,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
