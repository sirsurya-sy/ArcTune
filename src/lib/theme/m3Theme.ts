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
}

export const DEFAULT_SEED_COLOR = '#10B981';

export const THEME_PRESETS: readonly ThemePreset[] = [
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

/** Generate complete Material Design 3 color tokens from a seed hex color. */
export function generateM3Tokens(
  seedHex: string,
  mode: ThemeMode,
  variant: ThemeVariant = 'tonal',
): M3ColorTokens {
  const safeHex = normalizeHexColor(seedHex);
  const hct = Hct.fromInt(argbFromHex(safeHex));
  const isDark = mode === 'dark';

  const scheme =
    variant === 'expressive'
      ? new SchemeExpressive(hct, isDark, 0.0)
      : variant === 'vibrant'
        ? new SchemeVibrant(hct, isDark, 0.0)
        : new SchemeTonalSpot(hct, isDark, 0.0);

  const pick = (colorFn: () => { getArgb: (s: typeof scheme) => number }) =>
    hexFromArgb(colorFn().getArgb(scheme)).toUpperCase();

  return {
    primary: pick(() => mdc.primary()),
    onPrimary: pick(() => mdc.onPrimary()),
    primaryContainer: pick(() => mdc.primaryContainer()),
    onPrimaryContainer: pick(() => mdc.onPrimaryContainer()),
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
    background: pick(() => mdc.background()),
    onBackground: pick(() => mdc.onBackground()),
    surface: pick(() => mdc.surface()),
    surfaceDim: pick(() => mdc.surfaceDim()),
    surfaceBright: pick(() => mdc.surfaceBright()),
    surfaceContainerLowest: pick(() => mdc.surfaceContainerLowest()),
    surfaceContainerLow: pick(() => mdc.surfaceContainerLow()),
    surfaceContainer: pick(() => mdc.surfaceContainer()),
    surfaceContainerHigh: pick(() => mdc.surfaceContainerHigh()),
    surfaceContainerHighest: pick(() => mdc.surfaceContainerHighest()),
    onSurface: pick(() => mdc.onSurface()),
    onSurfaceVariant: pick(() => mdc.onSurfaceVariant()),
    outline: pick(() => mdc.outline()),
    outlineVariant: pick(() => mdc.outlineVariant()),
    inverseSurface: pick(() => mdc.inverseSurface()),
    inverseOnSurface: pick(() => mdc.inverseOnSurface()),
    inversePrimary: pick(() => mdc.inversePrimary()),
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
