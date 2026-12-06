// Spec: glossary "EntityId". Baseline: monotonic integers. SoA (6.1): (generation << 20) | slot.
// Ids are never reused while an entity is alive; -1 means "no entity".
export type EntityId = number;

/** Stable numeric id of a pipeline system (index into per-system metrics arrays). */
export type SystemId = number;

/** Stable numeric id of a metrics counter. Numeric so hot paths never build strings. */
export type CounterId = number;

/** Key of a tower type in content config (e.g. "rapid"). Used by commands and UI, not by hot loops. */
export type TowerTypeId = string;

/** Key of an enemy type in content config (e.g. "grunt"). */
export type EnemyTypeId = string;
