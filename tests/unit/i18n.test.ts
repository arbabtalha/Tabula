import { describe, it, expect } from 'vitest';
import en from '../../src/i18n/locales/en';
import ur from '../../src/i18n/locales/ur';
import ar from '../../src/i18n/locales/ar';
import es from '../../src/i18n/locales/es';
import fr from '../../src/i18n/locales/fr';
import de from '../../src/i18n/locales/de';
import { t, interpolate, isRtl, LANGUAGES } from '../../src/i18n';

const locales = { en, ur, ar, es, fr, de };

describe('i18n catalog integrity', () => {
  it('ships the six required languages', () => {
    expect(Object.keys(LANGUAGES).sort()).toEqual(['ar', 'de', 'en', 'es', 'fr', 'ur']);
  });

  it('every locale has exactly the English key set', () => {
    const enKeys = Object.keys(en).sort();
    for (const [code, dict] of Object.entries(locales)) {
      const keys = Object.keys(dict).sort();
      const missing = enKeys.filter((k) => !keys.includes(k));
      const extra = keys.filter((k) => !enKeys.includes(k));
      expect({ code, missing, extra }).toEqual({ code, missing: [], extra: [] });
    }
  });

  it('no translation value is empty', () => {
    for (const [code, dict] of Object.entries(locales)) {
      for (const [k, v] of Object.entries(dict)) {
        expect({ code, k, v }).toEqual({ code, k, v: expect.stringMatching(/\S/) });
      }
    }
  });

  it('interpolation placeholders match between English and every locale', () => {
    const placeholders = (s: string) => (s.match(/\{(\w+)\}/g) ?? []).sort().join(',');
    const enDict = en as Record<string, string>;
    for (const [code, dict] of Object.entries(locales)) {
      for (const [k, v] of Object.entries(dict)) {
        expect({ code, k, ph: placeholders(v) }).toEqual({ code, k, ph: placeholders(enDict[k] ?? '') });
      }
    }
  });

  it('mark RTL languages correctly', () => {
    expect(isRtl('ur')).toBe(true);
    expect(isRtl('ar')).toBe(true);
    expect(isRtl('en')).toBe(false);
    expect(isRtl('es')).toBe(false);
    expect(isRtl('fr')).toBe(false);
    expect(isRtl('de')).toBe(false);
  });
});

describe('t()', () => {
  it('translates keys and interpolates params', () => {
    expect(t(en, 'app.name')).toBe('Tabula');
    const s = t(en, 'import.rowCount', { count: 5 });
    expect(s).toContain('5');
  });

  it('falls back to the key when a translation is missing', () => {
    expect(t({}, 'nope.key')).toBe('nope.key');
  });

  it('interpolate replaces every placeholder', () => {
    expect(interpolate('{a}-{b}', { a: '1', b: '2' })).toBe('1-2');
    expect(interpolate('no vars', { a: '1' })).toBe('no vars');
    expect(interpolate('{missing}', {})).toBe('{missing}');
  });
});
