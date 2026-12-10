/**
 * Shared recipe types (kept separate so recipes.ts validation can reference
 * the op union without importing the full engine).
 */
import type { CleaningOp } from '../types';

export type { CleaningOp, Recipe, RecipeValidation } from '../types';

export type CleaningOpType = CleaningOp['type'];
