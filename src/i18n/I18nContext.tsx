import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Locale, LocalizedText } from '../types/danmaku';

export const SUPPORTED_LOCALES: Locale[] = ['zh-TW', 'en', 'ja'];

export const LOCALE_LABELS: Record<Locale, string> = {
  'zh-TW': '繁中',
  en: 'EN',
  ja: '日本語',
};

const APP_TITLES: LocalizedText = {
  'zh-TW': '星界萬神殿：拯救 DeepSeek 公主！',
  en: 'Pantheon Danmaku: Rescue Princess DeepSeek!',
  ja: '星界万神殿 ～ DeepSeek姫を救え！',
};

export function pickLocalized(text: LocalizedText, locale: Locale): string {
  return text[locale] ?? text.en ?? text['zh-TW'] ?? '';
}

export interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  pick: (text: LocalizedText) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export interface I18nProviderProps {
  initialLocale?: Locale;
  locale?: Locale;
  onLocaleChange?: (locale: Locale) => void;
  children: React.ReactNode;
}

export function I18nProvider({
  initialLocale = 'zh-TW',
  locale: controlledLocale,
  onLocaleChange,
  children,
}: I18nProviderProps) {
  const [internalLocale, setInternalLocale] = useState<Locale>(
    controlledLocale ?? initialLocale,
  );

  useEffect(() => {
    if (controlledLocale !== undefined && controlledLocale !== internalLocale) {
      setInternalLocale(controlledLocale);
    }
  }, [controlledLocale, internalLocale]);

  const activeLocale = controlledLocale ?? internalLocale;

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = activeLocale;
      document.title = pickLocalized(APP_TITLES, activeLocale);
    }
  }, [activeLocale]);

  const setLocale = useCallback(
    (next: Locale) => {
      setInternalLocale(next);
      onLocaleChange?.(next);
    },
    [onLocaleChange],
  );

  const pick = useCallback(
    (text: LocalizedText): string => pickLocalized(text, activeLocale),
    [activeLocale],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale: activeLocale,
      setLocale,
      pick,
    }),
    [activeLocale, setLocale, pick],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside an <I18nProvider>');
  }
  return ctx;
}
