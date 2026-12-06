# Hot-path rules

A **hot path** runs per entity per tick, or per entity per frame. At the stress scenario that is ~6,100 entities × 60 Hz.
One allocation per entity per tick is ~366,000 allocations per second, which guarantees GC pauses over 33 ms.

## Which files

Any file named `*.hot.ts`. The suffix is the tag: ESLint applies the rules below to those files only.

- Phases 1–4 (baseline): naive code lives in normal files and **may** allocate. That is the point of the baseline.
- Phase 6+: every optimized system, store, index, and renderer inner loop lives in a `*.hot.ts` file.

## Rules (mechanically enforced in `*.hot.ts`)

| #   | Rule                                                                    | Banned syntax                                                                                                                          | ESLint rule                                |
| --- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| H1  | No allocating array methods                                             | `.map .filter .forEach .reduce .reduceRight .some .every .find .findIndex .flatMap .flat .slice .concat .splice .sort .from .of` calls | `no-restricted-syntax`                     |
| H2  | No spread                                                               | `...x` in calls, arrays, objects                                                                                                       | `no-restricted-syntax`                     |
| H3  | No closures                                                             | arrow functions; function expressions (class methods are allowed)                                                                      | `no-restricted-syntax`                     |
| H4  | No template strings                                                     | `` `...${x}` ``                                                                                                                        | `no-restricted-syntax`                     |
| H5  | No iterator protocol                                                    | `for...of`, `for...in`                                                                                                                 | `no-restricted-syntax`                     |
| H6  | No object/array literals or `new` outside constructors and module scope | `{}`, `[]`, `new X()` inside methods or functions (except `throw new Error`)                                                           | `no-restricted-syntax`                     |
| H7  | No string concatenation for keys                                        | use numeric ids                                                                                                                        | review                                     |
| H8  | No `delete` / adding properties after construction                      | keeps hidden classes stable                                                                                                            | `no-restricted-syntax` (`delete`) + review |

Module-scope constants and constructors are where buffers are pre-allocated. Scratch buffers are owned by the system
instance and reused every tick.

## Patterns

```ts
// Good: caller-owned output buffer, count returned
const n = index.queryCircle(x, y, r, this.scratchIds);
for (let i = 0; i < n; i++) {
  const id = this.scratchIds[i]; /* ... */
}

// Bad: allocates an array and a closure every call
index
  .query(x, y, r)
  .filter((e) => e.hp > 0)
  .forEach(hit);
```

- Loop with indexed `for` and cache `length`/`count` in a local.
- Keep numeric types monomorphic: do not mix `undefined` into number arrays; use `-1` as "none".
- Return results by writing into caller-owned typed arrays; return counts as numbers.
- Strategies are chosen once per batch (see `solid-mapping.md`), not per entity.

## Verification

- `tests/architecture/lint-rules.test.ts` lints a known-bad `*.hot.ts` snippet and asserts every rule fires.
- Phase 6 benchmarks record heap before/after; the soak test (PERF-06) checks the heap stays flat.
