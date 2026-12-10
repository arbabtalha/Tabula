import React, { createContext, useCallback, useContext, useMemo } from 'react';
import en from './locales/en.json';
import ur from './locales/ur.json';
import ar from './locales/ar.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import de from './locales/de.json';
import { LANGUAGES, formatDate, formatNumber, isRtl, t as translate, type TranslationDict } from './index';
import type { LanguageCode } from '../types';

const DICTS: Record<LanguageCode, TranslationDict> = { en, ur, ar, es, fr, de };

export interface I18nValue {
  language: LanguageCode;
  dir: 'ltr' | 'rtl';
  t: (key: string, params?: Record<string, string | number>) => string;
  fmtNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  fmtDate: (value: string | Date) => string;
  languages: typeof LANGUAGES;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ language, children }: { language: LanguageCode; children: React.ReactNode }) {
  const dict = DICTS[language] ?? en;
  const intlLocale = LANGUAGES[language]?.intlLocale ?? 'en';

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => translate(dict, key, params),
    [dict],
  );

  const value = useMemo<I18nValue>(
    () => ({
      language,
      dir: isRtl(language) ? 'rtl' : 'ltr',
      t,
      fmtNumber: (v, options) => formatNumber(v, intlLocale, options),
      fmtDate: (v) => formatDate(v, intlLocale),
      languages: LANGUAGES,
    }),
    [language, t, intlLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n outside provider');
  return ctx;
}
