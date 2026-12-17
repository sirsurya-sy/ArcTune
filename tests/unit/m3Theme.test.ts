import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SEED_COLOR,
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

  it('meets WCAG AA 4.5:1 contrast for primary, secondary, muted, and surface text pairs across all presets in dark and light modes', () => {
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
        expect(
          computeContrastRatio(tokens.onSurfaceVariant, tokens.surfaceContainerHighest),
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          computeContrastRatio(tokens.accentText, tokens.surfaceContainerLow),
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          computeContrastRatio(tokens.accentText, tokens.surfaceContainerHigh),
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('uses ARC Tune #FA243C crimson and neutral surface tokens cleanly by default', () => {
    expect(DEFAULT_SEED_COLOR).toBe('#FA243C');
    const dark = generateM3Tokens(DEFAULT_SEED_COLOR, 'dark', 'tonal');
    const darkVibrant = generateM3Tokens(DEFAULT_SEED_COLOR, 'dark', 'vibrant');
    const light = generateM3Tokens(DEFAULT_SEED_COLOR, 'light', 'tonal');

    expect(dark.primary).toBe('#FA243C');
    expect(darkVibrant.primary).toBe('#FF475C');
    expect(dark.onPrimary).toBe('#FFFFFF');
    expect(dark.background).toBe('#0C1013');
    expect(dark.surfaceContainerLow).toBe('#151B21');
    expect(dark.surfaceContainer).toBe('#1B222A');
    expect(dark.surfaceContainerHigh).toBe('#252E37');
    expect(dark.onSurface).toBe('#F5F6F7');
    expect(dark.onSurfaceVariant).toBe('#B5BEC8');
    expect(computeContrastRatio(dark.accentText, dark.surfaceContainerHigh)).toBeGreaterThanOrEqual(4.5);

    expect(light.primary).toBe('#FA243C');
    expect(light.onPrimary).toBe('#FFFFFF');
    expect(light.background).toBe('#F5F6FA');
    expect(light.surfaceContainerLow).toBe('#ECEEF4');
    expect(light.surfaceContainer).toBe('#FFFFFF');
    expect(light.surfaceContainerHighest).toBe('#E5E9F1');
    expect(light.outlineVariant).toBe('#DDE2EB');
    expect(light.onSurface).toBe('#171923');
    expect(light.onSurfaceVariant).toBe('#596273');
    expect(computeContrastRatio(light.accentText, light.surfaceContainerLow)).toBeGreaterThanOrEqual(4.5);

    expect(computeContrastRatio('#596273', light.surfaceContainerHighest)).toBeGreaterThanOrEqual(4.5);
    expect(computeContrastRatio('#8D98A3', dark.surfaceContainerHigh)).toBeGreaterThanOrEqual(4.5);
  });

  it('maps tokens to --md-sys-color-* and --arc-accent-text CSS variables', () => {
    const tokens = generateM3Tokens('#7C4DFF', 'dark', 'vibrant');
    const vars = tokensToCssVars(tokens);

    expect(vars['--md-sys-color-primary']).toBe(tokens.primary);
    expect(vars['--md-sys-color-surface-container-highest']).toBe(tokens.surfaceContainerHighest);
    expect(vars['--md-sys-color-on-primary-container']).toBe(tokens.onPrimaryContainer);
    expect(vars['--arc-accent-text']).toBe(tokens.accentText);
    expect(vars['--arc-lyrics-bg']).toBe(tokens.lyricsBg);
    expect(vars['--arc-lyrics-fullscreen-bg']).toBe(tokens.lyricsFullscreenBg);
    expect(vars['--arc-lyrics-ink']).toBe(tokens.lyricsInk);
    expect(computeContrastRatio(tokens.lyricsInk, tokens.lyricsBg)).toBeGreaterThanOrEqual(4.5);
    expect(computeContrastRatio(tokens.lyricsInk, tokens.lyricsFullscreenBg)).toBeGreaterThanOrEqual(4.5);

    // Pink cover stays pink on primary & lyrics tokens under vibrant and harmonizes even under expressive
    const pinkVibrant = generateM3Tokens('#C2185B', 'light', 'vibrant');
    expect(pinkVibrant.primary).toBe('#BB0055');
    expect(pinkVibrant.primaryContainer).toBe('#FFD9DF');
    const pinkExpressive = generateM3Tokens('#C2185B', 'light', 'expressive');
    expect(pinkExpressive.lyricsBg.slice(1, 3)).not.toBe('FF'); // Anchored to expressive blue primary hue
  });
});
