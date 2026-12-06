// Spec: SIM-11 §Hash. FNV-1a (32-bit) over every numeric piece of simulation state. Diagnostic/test tool, not per tick.
import type { World } from './world';

const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);
const STATUS_CODE = { playing: 0, won: 1, lost: 2 } as const;
const MODE_CODE = { first: 0, last: 1, strongest: 2, closest: 3 } as const;

class Fnv1a {
  h = 0x811c9dc5;

  u32(v: number): void {
    let x = v >>> 0;
    for (let i = 0; i < 4; i++) {
      this.h ^= x & 0xff;
      this.h = Math.imul(this.h, 0x01000193) >>> 0;
      x >>>= 8;
    }
  }

  /** Hashes the exact 64-bit pattern, so any float difference changes the hash. */
  f64(v: number): void {
    f64[0] = v;
    this.u32(u32[0]!);
    this.u32(u32[1]!);
  }
}

export function hashWorld(world: World): number {
  const h = new Fnv1a();
  h.u32(world.tick);
  h.u32(STATUS_CODE[world.status]);
  h.f64(world.economy.money);
  h.f64(world.economy.health);
  h.f64(world.economy.score);
  const waves = world.waves;
  h.u32(waves.started);
  h.u32(waves.spawning ? 1 : 0);
  h.u32(waves.activeStartTick);
  h.u32(waves.cursor);
  h.u32(waves.nextStartTick);
  h.u32(waves.clearedCount);
  h.u32(world.rng.getState());

  h.u32(world.enemies.count);
  for (const e of world.enemies.items) {
    h.u32(e.id);
    h.u32(e.type);
    h.u32(e.path);
    h.f64(e.progress);
    h.f64(e.x);
    h.f64(e.y);
    h.f64(e.hp);
    h.u32(e.wave);
    h.f64(e.slow);
    h.u32(e.slowTicks);
    h.u32(e.burnStacks);
    h.f64(e.burnDps);
    h.u32(e.burnTicks);
    h.u32(e.alive ? 1 : 0);
  }
  h.u32(world.towers.count);
  for (const t of world.towers.items) {
    h.u32(t.id);
    h.u32(t.type);
    h.u32(t.tier);
    h.u32(t.tileX);
    h.u32(t.tileY);
    h.u32(t.cooldownLeft);
    h.u32(t.targetId);
    h.u32(MODE_CODE[t.mode]);
    h.f64(t.invested);
    h.u32(t.firedTick);
  }
  h.u32(world.projectiles.count);
  for (const p of world.projectiles.items) {
    h.u32(p.id);
    h.u32(p.targetId);
    h.f64(p.x);
    h.f64(p.y);
    h.f64(p.damage);
    h.u32(p.towerType);
    h.u32(p.tier);
    h.u32(p.alive ? 1 : 0);
  }
  return h.h >>> 0;
}
