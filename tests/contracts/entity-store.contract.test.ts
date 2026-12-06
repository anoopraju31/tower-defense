// Spec: SIM-02 §Invariants. Contract suite run against EVERY EntityStore implementation (add SoaStore in 6.1).
import { describe, expect, it } from 'vitest';
import type { EntityStore } from '../../src/core/ports/entity-store';
import { ObjectStore } from '../../src/core/world/object-store';
import { makeEnemyRecord } from '../../src/core/world/records';

const implementations: Array<[name: string, make: (capacity: number) => EntityStore]> = [
  ['ObjectStore', (capacity) => new ObjectStore(capacity, makeEnemyRecord)],
];

describe.each(implementations)('SIM-02 EntityStore contract: %s', (_name, make) => {
  function checkDenseInvariant(store: EntityStore): void {
    for (let i = 0; i < store.count; i++) expect(store.denseIndexOf(store.idAt(i))).toBe(i);
  }

  it('starts empty', () => {
    const store = make(4);
    expect(store.count).toBe(0);
    expect(store.capacity).toBe(4);
  });

  it('creates unique ids and tracks them', () => {
    const store = make(8);
    const ids = [store.create(), store.create(), store.create()];
    expect(new Set(ids).size).toBe(3);
    expect(store.count).toBe(3);
    for (const id of ids) expect(store.has(id)).toBe(true);
    checkDenseInvariant(store);
  });

  it('returns -1 at capacity without changing state (invariant 3)', () => {
    const store = make(2);
    store.create();
    store.create();
    expect(store.create()).toBe(-1);
    expect(store.count).toBe(2);
  });

  it('removes entities and keeps dense indexes consistent (invariant 1)', () => {
    const store = make(16);
    const ids = Array.from({ length: 10 }, () => store.create());
    expect(store.remove(ids[3]!)).toBe(true);
    expect(store.remove(ids[0]!)).toBe(true);
    expect(store.remove(ids[9]!)).toBe(true);
    expect(store.count).toBe(7);
    expect(store.has(ids[3]!)).toBe(false);
    expect(store.denseIndexOf(ids[3]!)).toBe(-1);
    checkDenseInvariant(store);
    const remaining = new Set(Array.from({ length: store.count }, (_, i) => store.idAt(i)));
    expect(remaining).toEqual(new Set([1, 2, 4, 5, 6, 7, 8].map((i) => ids[i])));
  });

  it('remove of unknown or already-removed id returns false', () => {
    const store = make(4);
    const id = store.create();
    expect(store.remove(999)).toBe(false);
    expect(store.remove(id)).toBe(true);
    expect(store.remove(id)).toBe(false);
  });

  it('never reuses an id before clear (invariant 2)', () => {
    const store = make(4);
    const seen = new Set<number>();
    for (let i = 0; i < 50; i++) {
      const id = store.create();
      expect(seen.has(id)).toBe(false);
      seen.add(id);
      store.remove(id);
    }
  });

  it('frees capacity on remove', () => {
    const store = make(1);
    const id = store.create();
    store.remove(id);
    expect(store.create()).not.toBe(-1);
  });

  it('idAt out of range throws', () => {
    expect(() => make(2).idAt(0)).toThrow(RangeError);
  });

  it('clear empties the store', () => {
    const store = make(4);
    store.create();
    store.create();
    store.clear();
    expect(store.count).toBe(0);
    expect(store.create()).not.toBe(-1);
  });
});
