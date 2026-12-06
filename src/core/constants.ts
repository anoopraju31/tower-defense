// Spec: SIM-01. Fixed simulation rate. Gameplay time is measured in ticks; never change SIM_DT for speed control.
export const SIM_HZ = 60;
/** Seconds per tick. */
export const SIM_DT = 1 / SIM_HZ;
/** Milliseconds per tick. */
export const TICK_MS = 1000 / SIM_HZ;

/** "No entity" sentinel for EntityId fields (glossary: EntityId). */
export const NO_ENTITY = -1;

/** Collision radius of a projectile, world units (SIM-07). */
export const PROJECTILE_RADIUS = 3;
