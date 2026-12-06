// Spec: DATA-01. The shipped content, validated and resolved. Called once by the composition root.
import type { ContentTables, RawContent } from '../../core/content/types';
import { buildContent } from '../../core/content/validate';
import { ENEMIES, TOWERS } from './catalog';
import { generateWaves } from './waves';

export const GAME_CONTENT: RawContent = { towers: TOWERS, enemies: ENEMIES, waves: generateWaves() };

/** Throws ContentValidationError (listing every problem) if the shipped data is invalid. */
export function loadGameContent(): ContentTables {
  return buildContent(GAME_CONTENT);
}
