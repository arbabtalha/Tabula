/**
 * i18n core (framework-free so tests and workers can use it).
 * Full translations live in ./locales; this module provides lookup,
 * interpolation, language metadata and RTL detection.
 */

export interface TranslationDict {
  [key: string]: string;
}

export interface LanguageDef {
  code: string;
  /** Native label shown in the language picker. */
  label: string;
  dir: 'ltr' | 'rtl';
  intlLocale: string;
}

export const LANGUAGES: Record<string, LanguageDef> = {
  en: { code: 'en', label: 'English', dir: 'ltr', intlLocale: 'en' },
  ur: { code: 'ur', label: 'اردو', dir: 'rtl', intlLocale: 'ur' },
  ar: { code: 'ar', label: 'العربية', dir: 'rtl', intlLocale: 'ar' },
  es: { code: 'es', label: 'Español', dir: 'ltr', intlLocale: 'es' },
  fr: { code: 'fr', label: 'Français', dir: 'ltr', intlLocale: 'fr' },
  de: { code: 'de', label: 'Deutsch', dir: 'ltr', intlLocale: 'de' },
};

export function isRtl(code: string): boolean {
  return LANGUAGES[code]?.dir === 'rtl';
}

/** Replace {name} placeholders. Unknown placeholders are left visible. */
export function interpolate(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in params ? String(params[key]) : match,
  );
}

export function t(
  dict: TranslationDict,
  key: string,
  params?: Record<string, string | number>,
): string {
  const value = dict[key];
  if (value === undefined) return key;
  return params ? interpolate(value, params) : value;
}

/** Locale-aware number formatting helper. */
export function formatNumber(value: number, intlLocale: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(intlLocale, options).format(value);
}

/** Locale-aware date formatting helper (date-only, no timezone drift). */
export function formatDate(isoDate: string | Date, intlLocale: string): string {
  const d = typeof isoDate === 'string' ? new Date(isoDate) : isoDate;
  if (Number.isNaN(d.getTime())) return String(isoDate);
  return new Intl.DateTimeFormat(intlLocale, { dateStyle: 'medium', timeZone: 'UTC' }).format(d);
}
