import React, { createContext, useContext, useState, useMemo, useCallback } from 'react';
import { idTranslations } from './locales/id';
import { enTranslations } from './locales/en';

export type SupportedLocale = 'id' | 'en';

export interface I18nContextType {
  locale: SupportedLocale;
  setLocale: (locale: SupportedLocale) => void;
  t: (text: string, params?: Record<string, any>) => string;
}

const LOCALE_STORAGE_KEY = 'anticeil_locale';

const dictionaries: Record<SupportedLocale, Record<string, string>> = {
  id: idTranslations,
  en: enTranslations,
};

export function getActiveLocale(): SupportedLocale {
  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY) as SupportedLocale;
    if (saved === 'id' || saved === 'en') {
      return saved;
    }
  } catch {}
  return 'id';
}

export function translateWithLocale(
  locale: SupportedLocale,
  text: string,
  params?: Record<string, any>
): string {
  const dict = dictionaries[locale] || dictionaries.id;
  let translated = dict[text] ?? text;

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      translated = translated.replace(new RegExp(`{{${key}}}`, 'g'), String(value ?? ''));
    }
  }

  return translated;
}

export function translate(text: string, params?: Record<string, any>): string {
  return translateWithLocale(getActiveLocale(), text, params);
}

const I18nContext = createContext<I18nContextType | undefined>(undefined);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<SupportedLocale>(getActiveLocale);

  const setLocale = useCallback((newLocale: SupportedLocale) => {
    setLocaleState(newLocale);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, newLocale);
    } catch {}
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('anticeil_settings_draft_changed'));
    }
  }, []);

  const t = useCallback(
    (text: string, params?: Record<string, any>): string =>
      translateWithLocale(locale, text, params),
    [locale]
  );

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useTranslation() {
  const context = useContext(I18nContext);

  if (!context) {
    if (import.meta.env.DEV) {
      const locale = getActiveLocale();

      return {
        locale,
        setLocale: () => undefined,
        t: (text: string, params?: Record<string, any>) =>
          translateWithLocale(locale, text, params),
      };
    }

    throw new Error('useTranslation must be used within an I18nProvider');
  }

  return context;
}

if (import.meta.hot) {
  import.meta.hot.invalidate();
}
