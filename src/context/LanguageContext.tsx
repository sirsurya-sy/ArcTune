'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { getMessages, type LanguageCode, type Messages } from '@/lib/i18n/messages';

const LANG_STORAGE_KEY = 'arctune:v1:lang';
const DEFAULT_LANGUAGE: LanguageCode = 'en';

let cachedLangRaw: string | null | undefined;
let cachedLangSnapshot: LanguageCode = DEFAULT_LANGUAGE;
const langListeners = new Set<() => void>();

function parseLanguage(raw: string | null): LanguageCode {
  return raw === 'id' ? 'id' : 'en';
}

function getLangSnapshot(): LanguageCode {
  if (typeof window === 'undefined') return DEFAULT_LANGUAGE;
  try {
    const raw = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (raw !== cachedLangRaw) {
      cachedLangRaw = raw;
      cachedLangSnapshot = parseLanguage(raw);
    }
    return cachedLangSnapshot;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

function getLangServerSnapshot(): LanguageCode {
  return DEFAULT_LANGUAGE;
}

function subscribeLang(listener: () => void): () => void {
  langListeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === LANG_STORAGE_KEY || event.key === null) {
      cachedLangRaw = undefined;
      listener();
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    langListeners.delete(listener);
    window.removeEventListener('storage', handleStorage);
  };
}

function writeStoredLang(lang: LanguageCode): void {
  cachedLangRaw = lang;
  cachedLangSnapshot = lang;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage write failures in restricted browsing modes.
  }
  for (const listener of langListeners) {
    listener();
  }
}

interface LanguageContextValue {
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  t: Messages;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

/** Provides English (default) and Indonesian language state persisted locally. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribeLang, getLangSnapshot, getLangServerSnapshot);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((nextLang: LanguageCode) => {
    writeStoredLang(nextLang);
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      t: getMessages(lang),
    }),
    [lang, setLang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/** Access current UI language and translated copy inside LanguageProvider. */
export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return ctx;
}

const FALLBACK_CONTEXT: LanguageContextValue = {
  lang: 'en',
  setLang: () => {},
  t: getMessages('en'),
};

/** Safe language hook for standalone unit tests rendered outside AppProviders. */
export function useOptionalLanguage(): LanguageContextValue {
  return useContext(LanguageContext) ?? FALLBACK_CONTEXT;
}
