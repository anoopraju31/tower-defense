// Spec: docs/01-architecture/dependency-rules.md (authoritative check of the allowed-import matrix).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname, '../../src');

type Layer = 'core' | 'adapters' | 'render' | 'app' | 'ui' | 'data' | 'composition' | 'main';

/** Row may import column. Mirrors the table in dependency-rules.md. */
const ALLOWED: Record<Layer, readonly Layer[]> = {
  core: ['core'],
  adapters: ['core', 'adapters'],
  render: ['core', 'render'],
  app: ['core', 'app'],
  ui: ['core', 'app', 'ui'],
  data: ['core', 'data'],
  composition: ['core', 'adapters', 'render', 'app', 'ui', 'data', 'composition'],
  main: ['core', 'adapters', 'render', 'app', 'ui', 'data', 'composition'],
};

/** Layers that may import bare package specifiers (runtime deps). Core must stay dependency-free. */
const MAY_IMPORT_PACKAGES: ReadonlySet<Layer> = new Set<Layer>([
  'composition',
  'main',
  'app',
  'ui',
  'render',
]);

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listTsFiles(full));
    else if (name.endsWith('.ts')) out.push(full);
  }
  return out;
}

export function layerOf(absPath: string): Layer | null {
  const rel = relative(SRC, absPath).split(sep);
  if (rel[0] === '..' || rel.length === 0) return null;
  if (rel.length === 1) return rel[0] === 'main.ts' ? 'main' : null;
  const top = rel[0] as Layer;
  return top in ALLOWED ? top : null;
}

const IMPORT_RE =
  /(?:import|export)\s+(?:type\s+)?(?:[^'"`;]*?\sfrom\s+)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;

export function importsOf(source: string): string[] {
  const specs: string[] = [];
  for (const m of source.matchAll(IMPORT_RE)) {
    const spec = m[1] ?? m[2];
    if (spec) specs.push(spec);
  }
  return specs;
}

interface Violation {
  file: string;
  spec: string;
  reason: string;
}

function findViolations(): Violation[] {
  const violations: Violation[] = [];
  for (const file of listTsFiles(SRC)) {
    const from = layerOf(file);
    const rel = relative(SRC, file);
    if (!from) {
      violations.push({ file: rel, spec: '-', reason: 'file is not inside a known layer folder' });
      continue;
    }
    for (const spec of importsOf(readFileSync(file, 'utf8'))) {
      if (!spec.startsWith('.')) {
        if (!MAY_IMPORT_PACKAGES.has(from)) {
          violations.push({ file: rel, spec, reason: `${from} may not import packages` });
        }
        continue;
      }
      const to = layerOf(resolve(dirname(file), spec));
      if (!to) {
        violations.push({ file: rel, spec, reason: 'import resolves outside src/' });
      } else if (!ALLOWED[from].includes(to)) {
        violations.push({ file: rel, spec, reason: `${from} -> ${to} is forbidden` });
      }
    }
  }
  return violations;
}

describe('dependency-rules: allowed-import matrix', () => {
  it('has no violations in src/', () => {
    expect(findViolations()).toEqual([]);
  });

  it('import scanner finds static, type-only, re-export, side-effect, and dynamic imports', () => {
    const src = [
      `import { a } from './a';`,
      `import type { B } from "../b";`,
      `export { c } from './c';`,
      `export * from './d';`,
      `import './e';`,
      `const f = await import('./f');`,
      `import {\n  g,\n  h,\n} from './gh';`,
    ].join('\n');
    expect(importsOf(src)).toEqual(['./a', '../b', './c', './d', './e', './f', './gh']);
  });

  it('classifies layers by top-level folder', () => {
    expect(layerOf(join(SRC, 'core', 'ports', 'rng.ts'))).toBe('core');
    expect(layerOf(join(SRC, 'render', 'canvas2d', 'x.ts'))).toBe('render');
    expect(layerOf(join(SRC, 'main.ts'))).toBe('main');
    expect(layerOf(join(SRC, 'stray.ts'))).toBeNull();
  });

  it('matrix forbids core from importing any outer layer, and nobody imports main', () => {
    expect(ALLOWED.core).toEqual(['core']);
    for (const layer of Object.keys(ALLOWED) as Layer[]) {
      expect(ALLOWED[layer]).not.toContain('main');
    }
  });

  it('only composition and main may import adapters or render (single composition root)', () => {
    const importers = (Object.keys(ALLOWED) as Layer[]).filter(
      (l) =>
        l !== 'adapters' &&
        l !== 'render' &&
        (ALLOWED[l].includes('adapters') || ALLOWED[l].includes('render')),
    );
    expect(importers.sort()).toEqual(['composition', 'main']);
  });
});
