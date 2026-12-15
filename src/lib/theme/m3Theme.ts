import {
  Hct,
  MaterialDynamicColors,
  SchemeExpressive,
  SchemeTonalSpot,
  SchemeVibrant,
  argbFromHex,
  hexFromArgb,
} from '@material/material-color-utilities';

export type ThemeMode = 'dark' | 'light';
export type ThemeVariant = 'tonal' | 'expressive' | 'vibrant';
export type ColorSourceMode = 'dynamic' | 'preset' | 'custom';

export interface ThemePreset {
  id: string;
  name: string;
  seedHex: string;
  tagline: string;
}

export interface M3ColorTokens {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  background: string;
  onBackground: string;
  surface: string;
  surfaceDim: string;
  surfaceBright: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  onSurface: string;
  onSurfaceVariant: string;
  outline: string;
  outlineVariant: string;
  inverseSurface: string;
  inverseOnSurface: string;
  inversePrimary: string;
  accentText: string;
  lyricsBg: string;
  lyricsFullscreenBg: string;
  lyricsBorder: string;
  lyricsInk: string;
  lyricsInkMuted: string;
}

export const DEFAULT_SEED_COLOR = '#FA243C';

export const THEME_PRESETS: readonly ThemePreset[] = [
  { id: 'arctune-gold', name: 'ARC Tune Gold', seedHex: '#B18D19', tagline: 'Emas khas yang elegan' },
  { id: 'emerald-pulse', name: 'Emerald Pulse', seedHex: '#10B981', tagline: 'Modern & ritmis' },
  { id: 'cyan-wave', name: 'Oceanic Cyan', seedHex: '#00B8D4', tagline: 'Segar & jernih' },
  { id: 'violet-groove', name: 'Violet Groove', seedHex: '#7C4DFF', tagline: 'Malam & ritmis' },
  { id: 'coral-pulse', name: 'Coral Pulse', seedHex: '#FF5252', tagline: 'Hangat & bertenaga' },
  { id: 'sage-chill', name: 'Sage Chill', seedHex: '#26A69A', tagline: 'Tenang & fokus' },
  { id: 'amber-vinyl', name: 'Amber Vinyl', seedHex: '#FFA000', tagline: 'Analog & akustik' },
  { id: 'rose-echo', name: 'Rose Echo', seedHex: '#EC407A', tagline: 'Ekspresif & pop' },
];

const mdc = new MaterialDynamicColors();

/** Normalize a 6-digit hex color to uppercase #RRGGBB, or return fallback when invalid. */
export function normalizeHexColor(input: string, fallback = DEFAULT_SEED_COLOR): string {
  const cleaned = input.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return fallback;
  }
  return `#${cleaned.toUpperCase()}`;
}

const LIGHT_NEUTRAL_SURFACES = {
  background: '#F5F6F7',
  onBackground: '#17212A',
  surface: '#F5F6F7',
  surfaceDim: '#E5E9EC',
  surfaceBright: '#FFFFFF',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#EBEEF0',
  surfaceContainer: '#FFFFFF',
  surfaceContainerHigh: '#FFFFFF',
  surfaceContainerHighest: '#E5E9EC',
  onSurface: '#17212A',
  onSurfaceVariant: '#52606D',
  outline: '#5B6975',
  outlineVariant: '#D9E0E5',
  inverseSurface: '#151B21',
  inverseOnSurface: '#F5F6F7',
} as const;

const DARK_NEUTRAL_SURFACES = {
  background: '#0C1013',
  onBackground: '#F5F6F7',
  surface: '#0C1013',
  surfaceDim: '#080B0E',
  surfaceBright: '#252E37',
  surfaceContainerLowest: '#0C1013',
  surfaceContainerLow: '#151B21',
  surfaceContainer: '#1B222A',
  surfaceContainerHigh: '#252E37',
  surfaceContainerHighest: '#2D3843',
  onSurface: '#F5F6F7',
  onSurfaceVariant: '#B5BEC8',
  outline: '#8D98A3',
  outlineVariant: '#2B353F',
  inverseSurface: '#F5F6F7',
  inverseOnSurface: '#17212A',
} as const;

/** Pick high-contrast ink (#17212A vs #FFFFFF) for solid buttons and swatch badges. */
export function pickReadableInk(backgroundHex: string): string {
  const darkRatio = computeContrastRatio('#17212A', backgroundHex);
  const lightRatio = computeContrastRatio('#FFFFFF', backgroundHex);
  return darkRatio >= lightRatio ? '#17212A' : '#FFFFFF';
}

function ensureAccessibleAccentText(accentHex: string, mode: ThemeMode): string {
  const referenceBg = mode === 'dark' ? DARK_NEUTRAL_SURFACES.surfaceContainerHigh : LIGHT_NEUTRAL_SURFACES.surfaceContainerLow;
  if (computeContrastRatio(accentHex, referenceBg) >= 4.6) {
    return normalizeHexColor(accentHex);
  }
  const sourceHct = Hct.fromInt(argbFromHex(accentHex));
  let tone = Math.round(sourceHct.tone);
  for (let step = 0; step < 90; step++) {
    tone = mode === 'dark' ? Math.min(96, tone + 2) : Math.max(12, tone - 2);
    const candidate = hexFromArgb(Hct.from(sourceHct.hue, sourceHct.chroma, tone).toInt()).toUpperCase();
    if (computeContrastRatio(candidate, referenceBg) >= 4.6) {
      return candidate;
    }
    if ((mode === 'dark' && tone >= 96) || (mode === 'light' && tone <= 12)) {
      return candidate;
    }
  }
  return mode === 'dark' ? '#FF7A88' : '#C90925';
}

/** Generate complete semantic and Material Design 3 color tokens from a seed hex color. */
export function generateM3Tokens(
  seedHex: string,
  mode: ThemeMode,
  variant: ThemeVariant = 'tonal',
): M3ColorTokens {
  const safeHex = normalizeHexColor(seedHex);
  const isDark = mode === 'dark';
  const neutral = isDark ? DARK_NEUTRAL_SURFACES : LIGHT_NEUTRAL_SURFACES;

  if (safeHex === DEFAULT_SEED_COLOR) {
    if (isDark) {
      const darkCrimsonPrimary = variant === 'vibrant' ? '#FF475C' : '#FA243C';
      const darkCrimsonContainer = variant === 'expressive' ? '#4F1A24' : '#4A1822';
      return {
        primary: darkCrimsonPrimary,
        onPrimary: '#FFFFFF',
        primaryContainer: darkCrimsonContainer,
        onPrimaryContainer: '#FFD9DF',
        secondary: '#F26B79',
        onSecondary: '#2C070E',
        secondaryContainer: '#3E1A22',
        onSecondaryContainer: '#FFD9DF',
        tertiary: '#E57A87',
        onTertiary: '#2A080F',
        tertiaryContainer: '#421F27',
        onTertiaryContainer: '#FFE2E6',
        error: '#F28B82',
        onError: '#2A0908',
        errorContainer: '#5C1B1A',
        onErrorContainer: '#FFDAD6',
        ...neutral,
        inversePrimary: '#FA243C',
        accentText: ensureAccessibleAccentText(darkCrimsonPrimary, 'dark'),
        lyricsBg: '#261318',
        lyricsFullscreenBg: '#160B0E',
        lyricsBorder: '#4D232C',
        lyricsInk: '#F5F6F7',
        lyricsInkMuted: '#B5BEC8',
      };
    }

    const lightCrimsonPrimary = '#FA243C';
    const lightCrimsonContainer = variant === 'vibrant' ? '#FFE2E6' : '#FFE8EB';
    return {
      primary: lightCrimsonPrimary,
      onPrimary: '#FFFFFF',
      primaryContainer: lightCrimsonContainer,
      onPrimaryContainer: '#4E000D',
      secondary: '#B8283B',
      onSecondary: '#FFFFFF',
      secondaryContainer: '#FFE6E9',
      onSecondaryContainer: '#41000B',
      tertiary: '#8E3B46',
      onTertiary: '#FFFFFF',
      tertiaryContainer: '#FFDCE0',
      onTertiaryContainer: '#3B0710',
      error: '#BA1A1A',
      onError: '#FFFFFF',
      errorContainer: '#FFDAD6',
      onErrorContainer: '#410002',
      ...neutral,
      inversePrimary: '#FF475C',
      accentText: ensureAccessibleAccentText(lightCrimsonPrimary, 'light'),
      lyricsBg: '#FFF0F2',
      lyricsFullscreenBg: '#FFF6F7',
      lyricsBorder: '#F2CDD2',
      lyricsInk: '#17212A',
      lyricsInkMuted: '#52606D',
    };
  }

  const hct = Hct.fromInt(argbFromHex(safeHex));
  const scheme =
    variant === 'expressive'
      ? new SchemeExpressive(hct, isDark, 0.0)
      : variant === 'vibrant'
        ? new SchemeVibrant(hct, isDark, 0.0)
        : new SchemeTonalSpot(hct, isDark, 0.0);

  const pick = (colorFn: () => { getArgb: (s: typeof scheme) => number }) =>
    hexFromArgb(colorFn().getArgb(scheme)).toUpperCase();

  const primary = pick(() => mdc.primary());
  const onPrimary = pick(() => mdc.onPrimary());
  const primaryContainer = pick(() => mdc.primaryContainer());
  const onPrimaryContainer = pick(() => mdc.onPrimaryContainer());
  // Anchor lyrics surfaces to primaryHue so they always harmonize with buttons, progress bars, and nav pills.
  const primaryHue = Hct.fromInt(argbFromHex(primary)).hue;
  const lyricsChroma = hct.chroma >= 8 ? Math.max(16, Math.min(36, hct.chroma * 0.65)) : hct.chroma;
  const lyricsBg = hexFromArgb(
    Hct.from(primaryHue, lyricsChroma * (isDark ? 0.68 : 0.52), isDark ? 19 : 93).toInt(),
  ).toUpperCase();
  const lyricsFullscreenBg = hexFromArgb(
    Hct.from(primaryHue, lyricsChroma * (isDark ? 0.56 : 0.36), isDark ? 10 : 97).toInt(),
  ).toUpperCase();
  const lyricsBorder = hexFromArgb(
    Hct.from(primaryHue, lyricsChroma * (isDark ? 0.65 : 0.48), isDark ? 31 : 82).toInt(),
  ).toUpperCase();

  return {
    primary,
    onPrimary,
    primaryContainer,
    onPrimaryContainer,
    secondary: pick(() => mdc.secondary()),
    onSecondary: pick(() => mdc.onSecondary()),
    secondaryContainer: pick(() => mdc.secondaryContainer()),
    onSecondaryContainer: pick(() => mdc.onSecondaryContainer()),
    tertiary: pick(() => mdc.tertiary()),
    onTertiary: pick(() => mdc.onTertiary()),
    tertiaryContainer: pick(() => mdc.tertiaryContainer()),
    onTertiaryContainer: pick(() => mdc.onTertiaryContainer()),
    error: pick(() => mdc.error()),
    onError: pick(() => mdc.onError()),
    errorContainer: pick(() => mdc.errorContainer()),
    onErrorContainer: pick(() => mdc.onErrorContainer()),
    ...neutral,
    inversePrimary: pick(() => mdc.inversePrimary()),
    accentText: ensureAccessibleAccentText(primary, mode),
    lyricsBg,
    lyricsFullscreenBg,
    lyricsBorder,
    lyricsInk: neutral.onSurface,
    lyricsInkMuted: neutral.onSurfaceVariant,
  };
}

/** Convert M3ColorTokens into CSS custom property key-value pairs. */
export function tokensToCssVars(tokens: M3ColorTokens): Record<string, string> {
  return {
    '--md-sys-color-primary': tokens.primary,
    '--md-sys-color-on-primary': tokens.onPrimary,
    '--md-sys-color-primary-container': tokens.primaryContainer,
    '--md-sys-color-on-primary-container': tokens.onPrimaryContainer,
    '--md-sys-color-secondary': tokens.secondary,
    '--md-sys-color-on-secondary': tokens.onSecondary,
    '--md-sys-color-secondary-container': tokens.secondaryContainer,
    '--md-sys-color-on-secondary-container': tokens.onSecondaryContainer,
    '--md-sys-color-tertiary': tokens.tertiary,
    '--md-sys-color-on-tertiary': tokens.onTertiary,
    '--md-sys-color-tertiary-container': tokens.tertiaryContainer,
    '--md-sys-color-on-tertiary-container': tokens.onTertiaryContainer,
    '--md-sys-color-error': tokens.error,
    '--md-sys-color-on-error': tokens.onError,
    '--md-sys-color-error-container': tokens.errorContainer,
    '--md-sys-color-on-error-container': tokens.onErrorContainer,
    '--md-sys-color-background': tokens.background,
    '--md-sys-color-on-background': tokens.onBackground,
    '--md-sys-color-surface': tokens.surface,
    '--md-sys-color-surface-dim': tokens.surfaceDim,
    '--md-sys-color-surface-bright': tokens.surfaceBright,
    '--md-sys-color-surface-container-lowest': tokens.surfaceContainerLowest,
    '--md-sys-color-surface-container-low': tokens.surfaceContainerLow,
    '--md-sys-color-surface-container': tokens.surfaceContainer,
    '--md-sys-color-surface-container-high': tokens.surfaceContainerHigh,
    '--md-sys-color-surface-container-highest': tokens.surfaceContainerHighest,
    '--md-sys-color-on-surface': tokens.onSurface,
    '--md-sys-color-on-surface-variant': tokens.onSurfaceVariant,
    '--md-sys-color-outline': tokens.outline,
    '--md-sys-color-outline-variant': tokens.outlineVariant,
    '--md-sys-color-inverse-surface': tokens.inverseSurface,
    '--md-sys-color-inverse-on-surface': tokens.inverseOnSurface,
    '--md-sys-color-inverse-primary': tokens.inversePrimary,
    '--arc-accent-text': tokens.accentText,
    '--arc-lyrics-bg': tokens.lyricsBg,
    '--arc-lyrics-fullscreen-bg': tokens.lyricsFullscreenBg,
    '--arc-lyrics-border': tokens.lyricsBorder,
    '--arc-lyrics-ink': tokens.lyricsInk,
    '--arc-lyrics-ink-muted': tokens.lyricsInkMuted,
  };
}

function relativeLuminance(hex: string): number {
  const safe = normalizeHexColor(hex).slice(1);
  const channels = [0, 2, 4].map((offset) => {
    const value = parseInt(safe.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/** Compute the WCAG 2.x contrast ratio between two hex colors. */
export function computeContrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}
