// Spec: SIM-02 §Baseline. Object-per-entity store: the deliberately naive layout (ADR-003).
// BASELINE: one allocation per create, O(n) splice removal; replaced by SoaStore behind flag `store=soa` in step 6.1.
import type { EntityId } from '../ports/ids';
import type { EntityStore } from '../ports/entity-store';

export class ObjectStore<R extends { readonly id: EntityId }> implements EntityStore {
  readonly layout = 'objects' as const;
  /** Live records, dense, in creation order. Systems iterate this directly (layout-specialized). */
  readonly items: R[] = [];
  private readonly byId = new Map<EntityId, R>();
  private nextId = 1;

  constructor(
    readonly capacity: number,
    private readonly makeRecord: (id: EntityId) => R,
  ) {}

  get count(): number {
    return this.items.length;
  }

  create(): EntityId {
    if (this.items.length >= this.capacity) return -1;
    const record = this.makeRecord(this.nextId++);
    this.items.push(record);
    this.byId.set(record.id, record);
    return record.id;
  }

  /** Creates an entity and returns its record, or undefined at capacity. */
  add(): R | undefined {
    const id = this.create();
    return id === -1 ? undefined : this.byId.get(id);
  }

  get(id: EntityId): R | undefined {
    return this.byId.get(id);
  }

  remove(id: EntityId): boolean {
    const record = this.byId.get(id);
    if (!record) return false;
    this.byId.delete(id);
    this.items.splice(this.items.indexOf(record), 1);
    return true;
  }

  has(id: EntityId): boolean {
    return this.byId.has(id);
  }

  denseIndexOf(id: EntityId): number {
    const record = this.byId.get(id);
    return record ? this.items.indexOf(record) : -1;
  }

  idAt(denseIndex: number): EntityId {
    const record = this.items[denseIndex];
    if (!record) throw new RangeError(`Dense index ${denseIndex} out of range [0, ${this.items.length})`);
    return record.id;
  }

  clear(): void {
    this.items.length = 0;
    this.byId.clear();
    this.nextId = 1;
  }
}
