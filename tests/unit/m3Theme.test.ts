import { describe, expect, it } from 'vitest';
import {
  THEME_PRESETS,
  computeContrastRatio,
  generateM3Tokens,
  normalizeHexColor,
  tokensToCssVars,
} from '@/lib/theme/m3Theme';

describe('m3Theme engine', () => {
  it('normalizes valid hex colors and falls back safely on invalid values', () => {
    expect(normalizeHexColor('ff5252')).toBe('#FF5252');
    expect(normalizeHexColor(' #00b8d4 ')).toBe('#00B8D4');
    expect(normalizeHexColor('not-a-color', '#7C4DFF')).toBe('#7C4DFF');
  });

  it('generates distinct dark and light Material 3 tonal tokens from a seed color', () => {
    const dark = generateM3Tokens('#00B8D4', 'dark', 'tonal');
    const light = generateM3Tokens('#00B8D4', 'light', 'tonal');

    expect(dark.primary).toMatch(/^#[0-9A-F]{6}$/i);
    expect(dark.surfaceContainerHigh).toMatch(/^#[0-9A-F]{6}$/i);
    expect(light.surface).not.toBe(dark.surface);
    expect(light.primary).not.toBe(dark.primary);
  });

  it('produces distinct schemes when switching between preset seed colors', () => {
    const cyan = generateM3Tokens('#00B8D4', 'dark', 'expressive');
    const coral = generateM3Tokens('#FF5252', 'dark', 'expressive');

    expect(cyan.primary).not.toBe(coral.primary);
    expect(cyan.primaryContainer).not.toBe(coral.primaryContainer);
  });

  it('meets WCAG AA 4.5:1 contrast for primary and surface text pairs across all presets in dark and light modes', () => {
    for (const preset of THEME_PRESETS) {
      for (const mode of ['dark', 'light'] as const) {
        const tokens = generateM3Tokens(preset.seedHex, mode, 'tonal');
        expect(computeContrastRatio(tokens.onPrimary, tokens.primary)).toBeGreaterThanOrEqual(4.5);
        expect(
          computeContrastRatio(tokens.onPrimaryContainer, tokens.primaryContainer),
        ).toBeGreaterThanOrEqual(4.5);
        expect(computeContrastRatio(tokens.onSurface, tokens.surface)).toBeGreaterThanOrEqual(4.5);
        expect(
          computeContrastRatio(tokens.onSurface, tokens.surfaceContainerHigh),
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          computeContrastRatio(tokens.onSurfaceVariant, tokens.surfaceContainer),
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('maps tokens to --md-sys-color-* CSS variables', () => {
    const tokens = generateM3Tokens('#7C4DFF', 'dark', 'vibrant');
    const vars = tokensToCssVars(tokens);

    expect(vars['--md-sys-color-primary']).toBe(tokens.primary);
    expect(vars['--md-sys-color-surface-container-highest']).toBe(tokens.surfaceContainerHighest);
    expect(vars['--md-sys-color-on-primary-container']).toBe(tokens.onPrimaryContainer);
  });
});
