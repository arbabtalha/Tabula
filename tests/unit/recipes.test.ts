import { describe, it, expect } from 'vitest';
import { validateRecipeObject, parseRecipeText, serializeRecipe, createRecipe } from '../../src/lib/recipes';
import type { CleaningOp } from '../../src/types';

const validOps: CleaningOp[] = [
  { type: 'trim' },
  { type: 'changeCase', mode: 'lower', columns: ['email'] },
  { type: 'removeDuplicates', columns: ['id'] },
];

describe('validateRecipeObject', () => {
  it('accepts a valid recipe', () => {
    const r = validateRecipeObject({ version: 1, name: 'my recipe', ops: validOps });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.recipe.ops).toHaveLength(3);
  });

  it('rejects unknown schema versions', () => {
    const r = validateRecipeObject({ version: 2, name: 'x', ops: [] });
    expect(r.ok).toBe(false);
  });

  it('rejects a missing or empty name', () => {
    expect(validateRecipeObject({ version: 1, name: '', ops: [] }).ok).toBe(false);
    expect(validateRecipeObject({ version: 1, ops: [] }).ok).toBe(false);
  });

  it('rejects unknown operation types (no arbitrary code execution)', () => {
    const r = validateRecipeObject({
      version: 1,
      name: 'evil',
      ops: [{ type: 'exec', code: 'alert(1)' }],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.length).toBeGreaterThan(0);
  });

  it('rejects invalid parameters', () => {
    const r = validateRecipeObject({
      version: 1,
      name: 'bad',
      ops: [{ type: 'changeCase', mode: 'scream' }],
    });
    expect(r.ok).toBe(false);
  });

  it('rejects prototype pollution payloads', () => {
    const payload = JSON.parse('{"version":1,"name":"x","ops":[{"type":"trim","__proto__":{"polluted":true}}]}');
    const r = validateRecipeObject(payload);
    // extra keys are rejected or stripped, but must never pollute prototypes
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    if (r.ok) {
      expect(Object.prototype.hasOwnProperty.call(r.recipe.ops[0], '__proto__')).toBe(false);
    }
  });

  it('rejects oversized op lists and oversized strings', () => {
    const many = { version: 1, name: 'big', ops: Array.from({ length: 500 }, () => ({ type: 'trim' })) };
    expect(validateRecipeObject(many).ok).toBe(false);
    const long = {
      version: 1,
      name: 'big',
      ops: [{ type: 'findReplace', find: 'x'.repeat(20000), replace: 'y' }],
    };
    expect(validateRecipeObject(long).ok).toBe(false);
  });
});

describe('parseRecipeText', () => {
  it('parses valid JSON', () => {
    const r = parseRecipeText(JSON.stringify({ version: 1, name: 'r', ops: [{ type: 'trim' }] }));
    expect(r.ok).toBe(true);
  });

  it('rejects invalid JSON without throwing', () => {
    const r = parseRecipeText('{not json');
    expect(r.ok).toBe(false);
  });

  it('rejects non-object JSON', () => {
    expect(parseRecipeText('[1,2,3]').ok).toBe(false);
    expect(parseRecipeText('"str"').ok).toBe(false);
    expect(parseRecipeText('null').ok).toBe(false);
  });

  it('rejects oversized files', () => {
    const big = '{"version":1,"name":"x","ops":[],"pad":"' + 'a'.repeat(2 * 1024 * 1024) + '"}';
    expect(parseRecipeText(big).ok).toBe(false);
  });
});

describe('serializeRecipe / createRecipe', () => {
  it('round-trips a recipe', () => {
    const recipe = createRecipe('clean emails', validOps, 'desc');
    const text = serializeRecipe(recipe);
    const back = parseRecipeText(text);
    expect(back.ok).toBe(true);
    if (back.ok) {
      expect(back.recipe.name).toBe('clean emails');
      expect(back.recipe.ops).toEqual(validOps);
    }
  });
});
