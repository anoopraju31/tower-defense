// Spec: docs/01-architecture/dependency-rules.md, docs/03-standards/hot-path-rules.md.
// Lints known-bad and known-good snippets with the real eslint.config.js so the rules cannot be silently weakened.
import { ESLint } from 'eslint';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../..');
let eslint: ESLint;

beforeAll(() => {
  eslint = new ESLint({ cwd: ROOT });
});

/** Lints `code` as if it lived at `filePath` (relative to the repo root); returns "ruleId: message" strings. */
async function lint(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: resolve(ROOT, filePath) });
  return (result?.messages ?? []).map((m) => `${m.ruleId ?? 'fatal'}: ${m.message}`);
}

function expectRule(messages: string[], rule: string, fragment: string): void {
  expect(
    messages.some((m) => m.startsWith(`${rule}:`) && m.includes(fragment)),
    messages.join('\n'),
  ).toBe(true);
}

describe('dependency-rules: import boundaries', () => {
  const cases: Array<[file: string, spec: string]> = [
    ['src/core/world.ts', '../render/canvas'],
    ['src/core/systems/movement.ts', '../../app/loop/game-loop'],
    ['src/core/world.ts', '../ui/hud'],
    ['src/core/world.ts', '../adapters/spatial/grid'],
    ['src/core/world.ts', '../data/towers'],
    ['src/core/world.ts', '../composition/root'],
    ['src/app/game.ts', '../render/canvas'],
    ['src/app/game.ts', '../ui/hud'],
    ['src/app/game.ts', '../adapters/spatial/grid'],
    ['src/render/canvas.ts', '../app/camera'],
    ['src/ui/hud.ts', '../render/canvas'],
    ['src/ui/hud.ts', '../adapters/metrics'],
    ['src/adapters/grid.ts', '../app/loop'],
    ['src/data/towers.ts', '../app/commands'],
  ];
  it.each(cases)('%s may not import %s', async (file, spec) => {
    expectRule(
      await lint(file, `import { x } from '${spec}';\nexport { x };\n`),
      'no-restricted-imports',
      'layer',
    );
  });

  it('allows downward imports', async () => {
    const ok = [
      ['src/app/game.ts', '../core/world'],
      ['src/ui/hud.ts', '../app/event-bus'],
      ['src/render/canvas.ts', '../core/ports/renderer'],
      ['src/composition/root.ts', '../render/canvas'],
      ['src/core/systems/movement.ts', '../ports/rng'],
    ];
    for (const [file, spec] of ok) {
      expect(await lint(file!, `import { x } from '${spec}';\nexport { x };\n`)).toEqual([]);
    }
  });
});

describe('dependency-rules: core purity', () => {
  it.each([
    ['document.body', 'document'],
    ['window.innerWidth', 'window'],
    ['performance.now()', 'performance'],
    ['Date.now()', 'Date'],
  ])('bans %s in core', async (expr) => {
    expectRule(await lint('src/core/x.ts', `export const v = ${expr};\n`), 'no-restricted-globals', 'pure');
  });

  it('bans Math.random in core', async () => {
    expectRule(
      await lint('src/core/x.ts', 'export const v = Math.random();\n'),
      'no-restricted-properties',
      'Rng',
    );
  });

  it('allows Math.random outside core (e.g. cosmetic UI)', async () => {
    expect(await lint('src/ui/x.ts', 'export const v = Math.random();\n')).toEqual([]);
  });

  it('ports contain types only', async () => {
    expectRule(
      await lint('src/core/ports/x.ts', 'export class Foo {}\n'),
      'no-restricted-syntax',
      'interfaces and types only',
    );
    expectRule(
      await lint('src/core/ports/x.ts', 'export const FOO = 1;\n'),
      'no-restricted-syntax',
      'interfaces and types only',
    );
    expect(await lint('src/core/ports/x.ts', 'export interface Foo {\n  a: number;\n}\n')).toEqual([]);
  });
});

describe('one loop total: timers', () => {
  it.each(['setTimeout(f, 1)', 'setInterval(f, 1)', 'requestAnimationFrame(f)', 'window.setTimeout(f, 1)'])(
    'bans %s outside the loop module',
    async (call) => {
      const msgs = await lint('src/ui/x.ts', `declare const f: () => void;\n${call};\n`);
      expect(
        msgs.some((m) => m.includes('One loop total')),
        msgs.join('\n'),
      ).toBe(true);
    },
  );

  it('allows requestAnimationFrame inside src/app/loop', async () => {
    expect(
      await lint('src/app/loop/raf.ts', 'declare const f: () => void;\nrequestAnimationFrame(f);\n'),
    ).toEqual([]);
  });
});

describe('hot-path rules (*.hot.ts)', () => {
  const file = 'src/core/systems/x.hot.ts';
  const wrap = (body: string): string =>
    `export class S {\n  update(a: Float32Array, n: number): number {\n    ${body}\n    return n;\n  }\n}\n`;

  it.each([
    ['H1 map', 'a.map((v) => v);', 'H1'],
    ['H1 forEach', 'a.forEach((v) => v);', 'H1'],
    ['H1 slice', 'a.slice(0, 1);', 'H1'],
    ['H1 Array.from', 'Array.from(a);', 'H1'],
    ['H2 spread', 'Math.max(...a);', 'H2'],
    ['H3 arrow', 'const f = (): number => 1; f();', 'H3'],
    ['H3 function expr', 'const f = function (): number { return 1; }; f();', 'H3'],
    ['H4 template', 'const s = `n=${n}`; void s;', 'H4'],
    ['H5 for-of', 'for (const v of a) n += v;', 'H5'],
    ['H6 new', 'const b = new Float32Array(4); void b;', 'H6'],
    ['H6 object', 'const o = { n }; void o;', 'H6'],
    ['H6 array', 'const l = [n]; void l;', 'H6'],
  ])('%s is rejected', async (_name, body, tag) => {
    expectRule(await lint(file, wrap(body)), 'no-restricted-syntax', `${tag}:`);
  });

  it('H8 delete is rejected', async () => {
    const msgs = await lint(file, 'const o: { a?: number } = { a: 1 };\ndelete o.a;\nexport { o };\n');
    expectRule(msgs, 'no-restricted-syntax', 'H8:');
  });

  it('allows pre-allocation in constructors and field initializers, indexed loops, and throw new Error', async () => {
    const good = [
      'export class S {',
      '  private readonly buf = new Float32Array(1024);',
      '  private readonly ids: Int32Array;',
      '  constructor(capacity: number) {',
      '    this.ids = new Int32Array(capacity);',
      '  }',
      '  update(n: number): number {',
      "    if (n > this.buf.length) throw new Error('capacity exceeded');",
      '    let sum = 0;',
      '    for (let i = 0; i < n; i++) sum += this.buf[i] + this.ids[i];',
      '    return sum;',
      '  }',
      '}',
      '',
    ].join('\n');
    expect(await lint(file, good)).toEqual([]);
  });

  it('does not apply hot-path rules to normal (baseline) files', async () => {
    expect(await lint('src/core/systems/x.ts', wrap('a.forEach((v) => v);'))).toEqual([]);
  });
});
