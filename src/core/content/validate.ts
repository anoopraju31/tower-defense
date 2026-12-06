// Spec: DATA-01. Validates raw content (typed TS data or JSON-like `unknown`) and resolves it into ContentTables.
// Load time only: clarity over speed. Every problem is reported, with a path such as `towers[1] (cannon).tiers[0].cost`.
import { EMPTY_WAVE_SET } from '../waves/wave-state';
import type { CompiledWave, WaveSet, WaveSpawn } from '../waves/wave-state';
import { ATTACK_KINDS } from './types';
import type { ContentTables, EnemyType, RawContent, TowerTier, TowerType, WaveSetDef } from './types';

export class ContentValidationError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`Invalid content (${problems.length} problem(s)):\n  ${problems.join('\n  ')}`);
    this.name = 'ContentValidationError';
  }
}

const ID_PATTERN = /^[a-z][a-z0-9-]*$/;

type Rule = 'positive' | 'non-negative' | 'int-non-negative' | 'int-positive' | 'unit' | 'open-unit';
const RULE_TEXT: Record<Rule, string> = {
  positive: 'a number > 0',
  'non-negative': 'a number >= 0',
  'int-non-negative': 'an integer >= 0',
  'int-positive': 'an integer >= 1',
  unit: 'a number in [0, 1]',
  'open-unit': 'a number in (0, 1)',
};

function passes(value: number, rule: Rule): boolean {
  switch (rule) {
    case 'positive':
      return value > 0;
    case 'non-negative':
      return value >= 0;
    case 'int-non-negative':
      return Number.isInteger(value) && value >= 0;
    case 'int-positive':
      return Number.isInteger(value) && value >= 1;
    case 'unit':
      return value >= 0 && value <= 1;
    case 'open-unit':
      return value > 0 && value < 1;
  }
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

class Checker {
  readonly problems: string[] = [];

  fail(path: string, message: string): void {
    this.problems.push(`${path}: ${message}`);
  }

  /** Checks `obj[key]` is a finite number satisfying `rule`. Missing is a problem unless `optional`. */
  num(obj: Obj, key: string, path: string, rule: Rule, optional = false): void {
    const v = obj[key];
    if (v === undefined && optional) return;
    if (typeof v !== 'number' || !Number.isFinite(v))
      this.fail(`${path}.${key}`, `must be ${RULE_TEXT[rule]}`);
    else if (!passes(v, rule)) this.fail(`${path}.${key}`, `must be ${RULE_TEXT[rule]} (got ${v})`);
  }

  str(obj: Obj, key: string, path: string): void {
    if (typeof obj[key] !== 'string' || obj[key] === '')
      this.fail(`${path}.${key}`, 'must be a non-empty string');
  }

  bool(obj: Obj, key: string, path: string): void {
    if (obj[key] !== undefined && typeof obj[key] !== 'boolean')
      this.fail(`${path}.${key}`, 'must be a boolean');
  }

  /** Checks a list of `{ id }` objects: array, ids valid and unique. Returns the valid entries with their labels. */
  list(raw: Obj, key: string): Array<{ item: Obj; path: string }> {
    const value = raw[key];
    if (!Array.isArray(value) || value.length === 0) {
      this.fail(key, 'must be a non-empty array');
      return [];
    }
    const seen = new Set<string>();
    const out: Array<{ item: Obj; path: string }> = [];
    value.forEach((item: unknown, i) => {
      if (!isObj(item)) {
        this.fail(`${key}[${i}]`, 'must be an object');
        return;
      }
      const id = item.id;
      const path = `${key}[${i}]${typeof id === 'string' ? ` (${id})` : ''}`;
      if (typeof id !== 'string' || !ID_PATTERN.test(id))
        this.fail(`${path}.id`, 'must match ^[a-z][a-z0-9-]*$');
      else if (seen.has(id)) this.fail(`${path}.id`, `duplicate id "${id}"`);
      else seen.add(id);
      this.str(item, 'name', path);
      out.push({ item, path });
    });
    return out;
  }
}

function checkEnemies(c: Checker, raw: Obj): void {
  const enemies = c.list(raw, 'enemies');
  const ids = new Set(enemies.map((e) => e.item.id));
  const splitInto = new Map<string, string>();
  for (const { item, path } of enemies) {
    c.num(item, 'hp', path, 'positive');
    c.num(item, 'speed', path, 'positive');
    c.num(item, 'radius', path, 'positive');
    c.num(item, 'reward', path, 'int-non-negative');
    c.num(item, 'score', path, 'int-non-negative');
    c.num(item, 'leakDamage', path, 'int-non-negative');
    c.num(item, 'armor', path, 'non-negative', true);
    c.num(item, 'slowResist', path, 'unit', true);
    c.bool(item, 'boss', path);
    if (item.split !== undefined) {
      if (!isObj(item.split)) c.fail(`${path}.split`, 'must be an object { into, count }');
      else {
        c.num(item.split, 'count', `${path}.split`, 'int-positive');
        const into = item.split.into;
        if (typeof into !== 'string' || !ids.has(into))
          c.fail(`${path}.split.into`, `unknown enemy "${String(into)}"`);
        else if (typeof item.id === 'string') splitInto.set(item.id, into);
      }
    }
  }
  // Split chains must end (DATA-01 invariant 6).
  for (const start of splitInto.keys()) {
    const visited = new Set<string>([start]);
    let current = splitInto.get(start);
    while (current !== undefined) {
      if (visited.has(current)) {
        c.fail(`enemies (${start}).split`, `split chain is cyclic (${[...visited, current].join(' -> ')})`);
        break;
      }
      visited.add(current);
      current = splitInto.get(current);
    }
  }
}

function checkTowers(c: Checker, raw: Obj): void {
  for (const { item, path } of c.list(raw, 'towers')) {
    const behavior = item.behavior;
    if (typeof behavior !== 'string' || !(ATTACK_KINDS as readonly string[]).includes(behavior)) {
      c.fail(`${path}.behavior`, `"${String(behavior)}" is not one of ${ATTACK_KINDS.join(', ')}`);
    }
    const tiers = item.tiers;
    if (!Array.isArray(tiers) || tiers.length === 0) {
      c.fail(`${path}.tiers`, 'must be a non-empty array');
      continue;
    }
    tiers.forEach((tier: unknown, i) => {
      const tp = `${path}.tiers[${i}]`;
      if (!isObj(tier)) {
        c.fail(tp, 'must be an object');
        return;
      }
      c.num(tier, 'cost', tp, 'int-positive');
      c.num(tier, 'damage', tp, 'positive');
      c.num(tier, 'range', tp, 'positive');
      c.num(tier, 'cooldownTicks', tp, 'int-positive');
      const needsProjectile = behavior === 'projectile' || behavior === 'splash';
      c.num(tier, 'projectileSpeed', tp, 'positive', !needsProjectile);
      c.num(tier, 'splashRadius', tp, 'positive', behavior !== 'splash');
      c.bool(tier, 'armorPiercing', tp);
      for (const effect of ['slow', 'burn'] as const) {
        const e = tier[effect];
        if (e === undefined) continue;
        if (!isObj(e)) {
          c.fail(`${tp}.${effect}`, 'must be an object');
          continue;
        }
        c.num(
          e,
          effect === 'slow' ? 'factor' : 'dps',
          `${tp}.${effect}`,
          effect === 'slow' ? 'open-unit' : 'positive',
        );
        c.num(e, 'ticks', `${tp}.${effect}`, 'int-positive');
      }
    });
  }
}

const WAVE_KINDS = ['normal', 'swarm', 'armored', 'boss'];

function checkWaves(c: Checker, raw: Obj, minWaves: number): void {
  const set = raw.waves;
  if (set === undefined) {
    if (minWaves > 0) c.fail('waves', `required (at least ${minWaves} waves)`);
    return;
  }
  if (!isObj(set)) {
    c.fail('waves', 'must be an object');
    return;
  }
  c.num(set, 'firstWaveDelayTicks', 'waves', 'int-non-negative');
  c.num(set, 'breakTicks', 'waves', 'int-non-negative');
  c.num(set, 'earlyCallBonusPerSecond', 'waves', 'non-negative');
  const list = set.waves;
  if (!Array.isArray(list)) {
    c.fail('waves.waves', 'must be an array');
    return;
  }
  if (list.length < minWaves) c.fail('waves.waves', `needs at least ${minWaves} waves (got ${list.length})`);
  const enemyIds = new Set(
    Array.isArray(raw.enemies) ? raw.enemies.map((e: unknown) => isObj(e) && e.id) : [],
  );
  list.forEach((wave: unknown, i) => {
    const wp = `waves.waves[${i}] (wave ${i + 1})`;
    if (!isObj(wave)) {
      c.fail(wp, 'must be an object');
      return;
    }
    if (!WAVE_KINDS.includes(wave.kind as string))
      c.fail(`${wp}.kind`, `must be one of ${WAVE_KINDS.join(', ')}`);
    c.num(wave, 'hpScale', wp, 'positive');
    c.num(wave, 'clearBonus', wp, 'int-non-negative');
    const groups = wave.groups;
    if (!Array.isArray(groups) || groups.length === 0) {
      c.fail(`${wp}.groups`, 'must be a non-empty array (every wave spawns at least one enemy)');
      return;
    }
    groups.forEach((group: unknown, g) => {
      const gp = `${wp}.groups[${g}]`;
      if (!isObj(group)) {
        c.fail(gp, 'must be an object');
        return;
      }
      if (typeof group.enemy !== 'string' || !enemyIds.has(group.enemy)) {
        c.fail(`${gp}.enemy`, `unknown enemy "${String(group.enemy)}"`);
      }
      c.num(group, 'count', gp, 'int-positive');
      c.num(group, 'intervalTicks', gp, 'int-non-negative');
      c.num(group, 'delayTicks', gp, 'int-non-negative');
      if (group.path !== undefined && (!Number.isInteger(group.path) || (group.path as number) < -1)) {
        c.fail(`${gp}.path`, 'must be an integer >= -1');
      }
    });
  });
}

export interface ContentOptions {
  /** Minimum number of waves (F2). Default 50; tests that do not need the campaign pass 0. */
  readonly minWaves?: number;
}

/** Every problem with `raw`, or an empty list when it is valid (DATA-01 invariant 1). */
export function validateContent(raw: unknown, options: ContentOptions = {}): string[] {
  const c = new Checker();
  if (!isObj(raw)) return ['content: must be an object'];
  checkEnemies(c, raw);
  checkTowers(c, raw);
  checkWaves(c, raw, options.minWaves ?? 50);
  return c.problems;
}

/** Turns wave groups into one sorted spawn list per wave (SIM-09). */
export function compileWaves(def: WaveSetDef, enemyIndex: ReadonlyMap<string, number>): WaveSet {
  const waves: CompiledWave[] = def.waves.map((wave, i) => {
    const entries: WaveSpawn[] = [];
    for (const group of wave.groups) {
      for (let k = 0; k < group.count; k++) {
        entries.push({
          offset: group.delayTicks + k * group.intervalTicks,
          enemy: enemyIndex.get(group.enemy)!,
          path: group.path ?? -1,
        });
      }
    }
    entries.sort((a, b) => a.offset - b.offset); // stable: ties keep group order
    return Object.freeze({
      number: i + 1,
      kind: wave.kind,
      hpScale: wave.hpScale,
      clearBonus: wave.clearBonus,
      entries: Object.freeze(entries),
    });
  });
  return Object.freeze({
    firstWaveDelayTicks: def.firstWaveDelayTicks,
    breakTicks: def.breakTicks,
    earlyCallBonusPerSecond: def.earlyCallBonusPerSecond,
    waves: Object.freeze(waves),
  });
}

/** Validates, then resolves defaults and references. Throws ContentValidationError listing every problem. */
export function buildContent(raw: RawContent, options: ContentOptions = {}): ContentTables {
  const problems = validateContent(raw, options);
  if (problems.length > 0) throw new ContentValidationError(problems);

  const enemyIndex = new Map(raw.enemies.map((e, i) => [e.id, i]));
  const enemies: EnemyType[] = raw.enemies.map((e) =>
    Object.freeze({
      id: e.id,
      name: e.name,
      hp: e.hp,
      speed: e.speed,
      radius: e.radius,
      reward: e.reward,
      score: e.score,
      leakDamage: e.leakDamage,
      armor: e.armor ?? 0,
      slowResist: e.slowResist ?? 0,
      splitInto: e.split ? enemyIndex.get(e.split.into)! : -1,
      splitCount: e.split ? e.split.count : 0,
      boss: e.boss ?? false,
    }),
  );
  const towers: TowerType[] = raw.towers.map((t) =>
    Object.freeze({
      id: t.id,
      name: t.name,
      behavior: t.behavior,
      tiers: Object.freeze(
        t.tiers.map((tier): TowerTier =>
          Object.freeze({
            cost: tier.cost,
            damage: tier.damage,
            range: tier.range,
            cooldownTicks: tier.cooldownTicks,
            projectileSpeed: tier.projectileSpeed ?? 0,
            splashRadius: tier.splashRadius ?? 0,
            slowFactor: tier.slow?.factor ?? 0,
            slowTicks: tier.slow?.ticks ?? 0,
            burnDps: tier.burn?.dps ?? 0,
            burnTicks: tier.burn?.ticks ?? 0,
            armorPiercing: tier.armorPiercing ?? false,
          }),
        ),
      ),
    }),
  );
  return Object.freeze({
    towers: Object.freeze(towers),
    enemies: Object.freeze(enemies),
    towerIndex: new Map(raw.towers.map((t, i) => [t.id, i])),
    enemyIndex,
    waves: raw.waves ? compileWaves(raw.waves, enemyIndex) : EMPTY_WAVE_SET,
  });
}
