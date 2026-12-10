/**
 * Reusable cleaning recipes.
 *
 * Security model: recipes are DATA, never code. Import validates a strict
 * per-operation whitelist (types, keys, primitive value bounds). Unknown
 * operations or keys are rejected. Nothing is ever evaluated or executed.
 */
import type { CleaningOp, CleaningOpType, Recipe, RecipeValidation } from './recipe-types';

const MAX_TEXT = 10_000;
const MAX_OPS = 200;
const MAX_NAME = 120;
const MAX_DESC = 500;
const MAX_FILE_BYTES = 1_048_576;
const MAX_ARRAY = 100;

const OP_KEYS: Record<CleaningOpType, string[]> = {
  removeDuplicates: ['type', 'columns'],
  trim: ['type', 'columns'],
  normalizeSpaces: ['type', 'columns'],
  changeCase: ['type', 'mode', 'columns'],
  removeEmptyRows: ['type'],
  removeEmptyColumns: ['type'],
  findReplace: ['type', 'find', 'replace', 'columns', 'caseSensitive', 'wholeCell'],
  fillMissing: ['type', 'value', 'columns'],
  dropMissingRows: ['type', 'columns'],
  fillMissingNumeric: ['type', 'strategy', 'value', 'columns'],
  standardizeDates: ['type', 'columns', 'outputFormat'],
  validateEmail: ['type', 'columns', 'action'],
  validateNumbers: ['type', 'columns', 'action'],
  convertColumn: ['type', 'columns', 'targetType', 'numberFormat', 'dateFormat'],
  renameColumn: ['type', 'from', 'to'],
  reorderColumns: ['type', 'order'],
  splitColumn: ['type', 'column', 'separator', 'into'],
  mergeColumns: ['type', 'columns', 'separator', 'into', 'keepOriginal'],
  removeColumns: ['type', 'columns'],
  selectColumns: ['type', 'columns'],
  removeRowsByValue: ['type', 'column', 'value', 'caseSensitive'],
  replaceMissingInColumn: ['type', 'column', 'value'],
};

const ENUMS: Record<string, string[]> = {
  mode: ['upper', 'lower', 'title', 'sentence'],
  strategy: ['mean', 'median', 'zero', 'value'],
  outputFormat: ['iso', 'dmy', 'mdy'],
  action: ['reportOnly', 'clearInvalid', 'dropInvalidRows'],
  targetType: ['number', 'text', 'date'],
  numberFormat: ['plain', 'trim-commas'],
  dateFormat: ['iso', 'dmy', 'mdy'],
};

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function checkString(v: unknown, max = MAX_TEXT): v is string {
  return typeof v === 'string' && v.length <= max;
}

function checkStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.length <= MAX_ARRAY && v.every((x) => checkString(x, 1000));
}

/** Validate one operation object strictly. Returns error list (empty = ok). */
export function validateOpObject(obj: unknown): string[] {
  const errors: string[] = [];
  if (!isPlainObject(obj)) return ['op must be an object'];
  const type = obj.type;
  const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
  if (typeof type !== 'string' || !has(OP_KEYS, type)) {
    return [`unknown op type: ${String(type)}`];
  }
  const allowed = OP_KEYS[type as CleaningOpType];
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) errors.push(`${type}: unknown key "${key}"`);
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      errors.push(`${type}: forbidden key "${key}"`);
    }
  }
  for (const [key, val] of Object.entries(obj)) {
    if (key === 'type') continue;
    if (has(ENUMS, key)) {
      if (typeof val !== 'string' || !ENUMS[key]!.includes(val)) {
        errors.push(`${type}.${key} must be one of ${ENUMS[key]!.join('|')}`);
      }
      continue;
    }
    if (key === 'columns' || key === 'order' || key === 'into') {
      if (!checkStringArray(val)) errors.push(`${type}.${key} must be a string array (≤${MAX_ARRAY})`);
      continue;
    }
    if (key === 'caseSensitive' || key === 'wholeCell' || key === 'keepOriginal') {
      if (typeof val !== 'boolean') errors.push(`${type}.${key} must be boolean`);
      continue;
    }
    // everything else must be a bounded string
    if (!checkString(val)) errors.push(`${type}.${key} must be a string (≤${MAX_TEXT})`);
  }
  // required keys per type
  const required: Partial<Record<CleaningOpType, string[]>> = {
    changeCase: ['mode'],
    findReplace: ['find', 'replace'],
    fillMissing: ['value', 'columns'],
    fillMissingNumeric: ['strategy', 'columns'],
    standardizeDates: ['columns', 'outputFormat'],
    validateEmail: ['columns', 'action'],
    validateNumbers: ['columns', 'action'],
    convertColumn: ['columns', 'targetType'],
    renameColumn: ['from', 'to'],
    reorderColumns: ['order'],
    splitColumn: ['column', 'separator', 'into'],
    mergeColumns: ['columns', 'separator', 'into', 'keepOriginal'],
    removeColumns: ['columns'],
    selectColumns: ['columns'],
    removeRowsByValue: ['column', 'value'],
    replaceMissingInColumn: ['column', 'value'],
  };
  for (const key of has(required, type as string) ? required[type as CleaningOpType]! : []) {
    if (!(key in obj)) errors.push(`${type}: missing required "${key}"`);
  }
  return errors;
}

export function validateRecipeObject(obj: unknown): RecipeValidation {
  const errors: string[] = [];
  if (!isPlainObject(obj)) return { ok: false, errors: ['recipe must be a JSON object'] };
  if (obj.version !== 1) errors.push('unsupported version (expected 1)');
  if (!checkString(obj.name, MAX_NAME) || (obj.name as string).trim() === '') {
    errors.push(`name must be a non-empty string (≤${MAX_NAME})`);
  }
  if (obj.description !== undefined && !checkString(obj.description, MAX_DESC)) {
    errors.push(`description must be a string (≤${MAX_DESC})`);
  }
  if (!Array.isArray(obj.ops) || obj.ops.length > MAX_OPS) {
    errors.push(`ops must be an array (≤${MAX_OPS})`);
  } else {
    obj.ops.forEach((op, i) => {
      const opErrors = validateOpObject(op);
      for (const e of opErrors) errors.push(`ops[${i}]: ${e}`);
    });
  }
  if (errors.length > 0) return { ok: false, errors };

  // Rebuild a clean object with only whitelisted fields (drops extras safely).
  const ops = (obj.ops as Record<string, unknown>[]).map((op) => {
    const clean: Record<string, unknown> = {};
    for (const key of OP_KEYS[op.type as CleaningOpType]) {
      if (key in op) clean[key] = op[key];
    }
    return clean as unknown as CleaningOp;
  });

  const recipe: Recipe = {
    version: 1,
    name: obj.name as string,
    ...(typeof obj.description === 'string' ? { description: obj.description } : {}),
    ops,
  };
  return { ok: true, recipe };
}

export function parseRecipeText(text: string): RecipeValidation {
  if (typeof text !== 'string' || text.length > MAX_FILE_BYTES) {
    return { ok: false, errors: ['recipe file is too large (max 1 MB)'] };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['recipe is not valid JSON'] };
  }
  return validateRecipeObject(parsed);
}

export function createRecipe(name: string, ops: CleaningOp[], description?: string): Recipe {
  return { version: 1, name, description, ops };
}

export function serializeRecipe(recipe: Recipe): string {
  return JSON.stringify(recipe, null, 2);
}
