'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  DEFAULT_SEED_COLOR,
  THEME_PRESETS,
  generateM3Tokens,
  normalizeHexColor,
  tokensToCssVars,
  type ColorSourceMode,
  type M3ColorTokens,
  type ThemeMode,
  type ThemeVariant,
} from '@/lib/theme/m3Theme';

export interface ThemeSettings {
  mode: ThemeMode;
  colorSource: ColorSourceMode;
  presetId: string;
  seedColor: string;
  variant: ThemeVariant;
}

const THEME_STORAGE_KEY = 'arctune:v1:theme';

const DEFAULT_SETTINGS: ThemeSettings = {
  mode: 'light',
  colorSource: 'dynamic',
  presetId: THEME_PRESETS[0].id,
  seedColor: DEFAULT_SEED_COLOR,
  variant: 'tonal',
};

function parseThemeSettings(raw: string | null): ThemeSettings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const parsed = JSON.parse(raw) as Partial<ThemeSettings>;
    return {
      mode: parsed.mode === 'dark' ? 'dark' : 'light',
      colorSource:
        parsed.colorSource === 'preset' || parsed.colorSource === 'custom'
          ? parsed.colorSource
          : 'dynamic',
      presetId:
        typeof parsed.presetId === 'string' && parsed.presetId.length > 0
          ? parsed.presetId
          : DEFAULT_SETTINGS.presetId,
      seedColor:
        typeof parsed.seedColor === 'string'
          ? normalizeHexColor(parsed.seedColor)
          : DEFAULT_SEED_COLOR,
      variant:
        parsed.variant === 'expressive' || parsed.variant === 'vibrant'
          ? parsed.variant
          : 'tonal',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let cachedThemeRaw: string | null | undefined;
let cachedThemeSnapshot: ThemeSettings = DEFAULT_SETTINGS;
const themeListeners = new Set<() => void>();

function notifyThemeListeners() {
  for (const listener of themeListeners) {
    listener();
  }
}

function getThemeSnapshot(): ThemeSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw !== cachedThemeRaw) {
      cachedThemeRaw = raw;
      cachedThemeSnapshot = parseThemeSettings(raw);
    }
    return cachedThemeSnapshot;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function getThemeServerSnapshot(): ThemeSettings {
  return DEFAULT_SETTINGS;
}

function subscribeTheme(listener: () => void): () => void {
  themeListeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) {
      cachedThemeRaw = undefined;
      listener();
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    themeListeners.delete(listener);
    window.removeEventListener('storage', handleStorage);
  };
}

function updateStoredTheme(updater: (prev: ThemeSettings) => ThemeSettings): void {
  const next = updater(getThemeSnapshot());
  const serialized = JSON.stringify(next);
  cachedThemeRaw = serialized;
  cachedThemeSnapshot = next;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
  notifyThemeListeners();
}

interface ThemeContextValue {
  settings: ThemeSettings;
  effectiveSeedColor: string;
  trackSeedHex: string | null;
  tokens: M3ColorTokens;
  setMode: (mode: ThemeMode) => void;
  setColorSource: (source: ColorSourceMode) => void;
  setVariant: (variant: ThemeVariant) => void;
  selectPreset: (presetId: string) => void;
  setCustomColor: (hex: string) => void;
  applyTrackSeed: (hex: string | null) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Provides dynamic Material You M3 tonal tokens and persists theme preferences locally without hydration mismatch. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const settings = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot,
  );
  const [trackSeedHex, setTrackSeedHex] = useState<string | null>(null);

  const effectiveSeedColor = useMemo(() => {
    if (settings.colorSource === 'dynamic' && trackSeedHex) {
      return trackSeedHex;
    }
    return settings.seedColor;
  }, [settings.colorSource, settings.seedColor, trackSeedHex]);

  const tokens = useMemo(
    () => generateM3Tokens(effectiveSeedColor, settings.mode, settings.variant),
    [effectiveSeedColor, settings.mode, settings.variant],
  );

  useEffect(() => {
    const root = document.documentElement;
    const vars = tokensToCssVars(tokens);
    for (const [key, value] of Object.entries(vars)) {
      root.style.setProperty(key, value);
    }
    root.style.colorScheme = settings.mode;
    root.dataset.themeMode = settings.mode;
  }, [tokens, settings.mode]);

  const setMode = useCallback((mode: ThemeMode) => {
    updateStoredTheme((prev) => ({ ...prev, mode }));
  }, []);

  const setColorSource = useCallback((colorSource: ColorSourceMode) => {
    updateStoredTheme((prev) => ({ ...prev, colorSource }));
  }, []);

  const setVariant = useCallback((variant: ThemeVariant) => {
    updateStoredTheme((prev) => ({ ...prev, variant }));
  }, []);

  const selectPreset = useCallback((presetId: string) => {
    const preset = THEME_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    updateStoredTheme((prev) => ({
      ...prev,
      presetId: preset.id,
      seedColor: preset.seedHex,
      colorSource: 'preset',
    }));
  }, []);

  const setCustomColor = useCallback((hex: string) => {
    const normalized = normalizeHexColor(hex);
    updateStoredTheme((prev) => ({
      ...prev,
      seedColor: normalized,
      colorSource: 'custom',
    }));
  }, []);

  const applyTrackSeed = useCallback((hex: string | null) => {
    setTrackSeedHex(hex ? normalizeHexColor(hex) : null);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      settings,
      effectiveSeedColor,
      trackSeedHex,
      tokens,
      setMode,
      setColorSource,
      setVariant,
      selectPreset,
      setCustomColor,
      applyTrackSeed,
    }),
    [
      settings,
      effectiveSeedColor,
      trackSeedHex,
      tokens,
      setMode,
      setColorSource,
      setVariant,
      selectPreset,
      setCustomColor,
      applyTrackSeed,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Read the active Material You theme context. */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}

/** Optional theme hook for standalone component renders. */
export function useOptionalTheme(): ThemeContextValue | null {
  return useContext(ThemeContext);
}
