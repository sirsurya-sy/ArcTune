'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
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
  mode: 'dark',
  colorSource: 'dynamic',
  presetId: THEME_PRESETS[0].id,
  seedColor: DEFAULT_SEED_COLOR,
  variant: 'expressive',
};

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

function loadSavedTheme(): ThemeSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ThemeSettings>;
    return {
      mode: parsed.mode === 'light' ? 'light' : 'dark',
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
        parsed.variant === 'tonal' || parsed.variant === 'vibrant'
          ? parsed.variant
          : 'expressive',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Provides dynamic Material You M3 tonal tokens and persists theme preferences locally. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<ThemeSettings>(() => loadSavedTheme());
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

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors in restricted browsing modes.
    }
  }, [settings]);

  const setMode = useCallback((mode: ThemeMode) => {
    setSettings((prev) => ({ ...prev, mode }));
  }, []);

  const setColorSource = useCallback((colorSource: ColorSourceMode) => {
    setSettings((prev) => ({ ...prev, colorSource }));
  }, []);

  const setVariant = useCallback((variant: ThemeVariant) => {
    setSettings((prev) => ({ ...prev, variant }));
  }, []);

  const selectPreset = useCallback((presetId: string) => {
    const preset = THEME_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setSettings((prev) => ({
      ...prev,
      presetId: preset.id,
      seedColor: preset.seedHex,
      colorSource: 'preset',
    }));
  }, []);

  const setCustomColor = useCallback((hex: string) => {
    const normalized = normalizeHexColor(hex);
    setSettings((prev) => ({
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
