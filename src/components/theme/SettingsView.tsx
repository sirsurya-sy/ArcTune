'use client';

import { useState } from 'react';
import { Check, Moon, Pipette, Sun } from 'lucide-react';
import {
  DEFAULT_SEED_COLOR,
  THEME_PRESETS,
  normalizeHexColor,
  pickReadableInk,
  type ColorSourceMode,
  type ThemeVariant,
} from '@/lib/theme/m3Theme';
import { useTheme } from '@/context/ThemeContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { SlidingSegmentedGroup } from '@/components/motion/SlidingSegmentedGroup';

/** Full-page settings view for appearance mode, adaptive cover color matching, and palette customization. */
export function SettingsView() {
  const { t } = useOptionalLanguage();
  const {
    settings,
    effectiveSeedColor,
    tokens,
    setMode,
    setColorSource,
    setVariant,
    selectPreset,
    setCustomColor,
  } = useTheme();

  const [editingHex, setEditingHex] = useState<string | null>(null);
  const hexValue = editingHex ?? settings.seedColor;
  const resolvedPickerColor = normalizeHexColor(hexValue, effectiveSeedColor);

  const variantOptions: readonly { id: ThemeVariant; label: string; hint: string }[] = [
    {
      id: 'tonal',
      label: t.settingsModal.variants.tonal.label,
      hint: t.settingsModal.variants.tonal.hint,
    },
    {
      id: 'expressive',
      label: t.settingsModal.variants.expressive.label,
      hint: t.settingsModal.variants.expressive.hint,
    },
    {
      id: 'vibrant',
      label: t.settingsModal.variants.vibrant.label,
      hint: t.settingsModal.variants.vibrant.hint,
    },
  ];

  const sourceOptions: readonly { id: ColorSourceMode; label: string; hint: string }[] = [
    { id: 'dynamic', label: t.settingsModal.dynamicTitle, hint: t.settingsModal.dynamicHint },
    { id: 'preset', label: t.settingsModal.presetTitle, hint: t.settingsModal.presetHint },
  ];

  const handleHexSubmit = (value: string) => {
    setEditingHex(value);
    if (/^#?[0-9a-fA-F]{6}$/.test(value.trim())) {
      setCustomColor(normalizeHexColor(value));
      setEditingHex(null);
    }
  };

  return (
    <div className="@container space-y-6 pb-8">
      <header>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.settingsModal.title}</h1>
      </header>

      <div className="grid grid-cols-1 @[760px]:grid-cols-2 gap-4">
        <section className="glisse-sheen rounded-[22px] p-5 border bg-[var(--arc-card)] border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] space-y-3 m3-surface-transition">
          <h2 className="text-xs font-semibold text-[var(--arc-text-secondary)]">
            {t.settingsModal.displayMode}
          </h2>
          <SlidingSegmentedGroup
            activeKey={settings.mode}
            className="grid grid-cols-2 gap-2 rounded-full p-1 bg-[var(--arc-surface-secondary)] border border-[var(--arc-border-subtle)]"
            pillClassName="rounded-full shadow-sm"
            pillStyle={{ backgroundColor: tokens.primary }}
          >
            <button
              type="button"
              data-segment-id="light"
              aria-pressed={settings.mode === 'light'}
              onClick={() => setMode('light')}
              className="relative z-10 flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-150"
              style={
                settings.mode === 'light'
                  ? { backgroundColor: tokens.primary, color: tokens.onPrimary }
                  : { color: 'var(--arc-text-secondary)' }
              }
            >
              <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t.settingsModal.lightMode}
            </button>
            <button
              type="button"
              data-segment-id="dark"
              aria-pressed={settings.mode === 'dark'}
              onClick={() => setMode('dark')}
              className="relative z-10 flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-150"
              style={
                settings.mode === 'dark'
                  ? { backgroundColor: tokens.primary, color: tokens.onPrimary }
                  : { color: 'var(--arc-text-secondary)' }
              }
            >
              <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t.settingsModal.darkMode}
            </button>
          </SlidingSegmentedGroup>
        </section>

        <section className="glisse-sheen rounded-[22px] p-5 border bg-[var(--arc-card)] border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] space-y-3 m3-surface-transition">
          <h2 className="text-xs font-semibold text-[var(--arc-text-secondary)]">
            {t.settingsModal.colorSource}
          </h2>
          <SlidingSegmentedGroup
            activeKey={settings.colorSource === 'dynamic' ? 'dynamic' : 'preset'}
            className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 rounded-[20px] p-1.5 bg-[var(--arc-surface-inset)] border border-[var(--arc-border-subtle)]"
            pillClassName="rounded-[14px] [box-shadow:var(--arc-shadow-control)]"
            pillStyle={{
              backgroundColor: tokens.primaryContainer,
            }}
          >
            {sourceOptions.map((option) => {
              const active =
                option.id === 'dynamic'
                  ? settings.colorSource === 'dynamic'
                  : settings.colorSource !== 'dynamic';
              return (
                <button
                  key={option.id}
                  type="button"
                  data-segment-id={option.id}
                  aria-pressed={active}
                  onClick={() => setColorSource(option.id)}
                  className="relative z-10 flex flex-col items-start rounded-[14px] p-3 text-left transition-colors duration-150"
                  style={
                    active
                      ? {
                          backgroundColor: tokens.primaryContainer,
                          color: tokens.onPrimaryContainer,
                        }
                      : {
                          color: 'var(--md-sys-color-on-surface)',
                        }
                  }
                >
                  <span className="text-sm font-semibold">{option.label}</span>
                  <span className="mt-0.5 text-xs opacity-80">{option.hint}</span>
                </button>
              );
            })}
          </SlidingSegmentedGroup>
        </section>
      </div>

      <section className="rounded-[22px] p-5 border bg-[var(--arc-card)] border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] space-y-3.5 m3-surface-transition">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-[var(--arc-text-secondary)]">
            {t.settingsModal.paletteLabel}
          </h2>
          <span className="font-mono text-xs font-semibold" style={{ color: tokens.accentText }}>
            {effectiveSeedColor}
          </span>
        </div>

        <div className="grid grid-cols-1 min-[480px]:grid-cols-2 @[720px]:grid-cols-3 @[900px]:grid-cols-4 gap-2.5">
          {THEME_PRESETS.map((preset) => {
            const isSelected =
              settings.colorSource !== 'custom' && settings.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setEditingHex(null);
                  selectPreset(preset.id);
                }}
                className="glisse-sheen flex items-center gap-2.5 rounded-2xl p-2.5 text-left transition-[background-color,border-color,color] duration-150 border"
                style={
                  isSelected
                    ? {
                        backgroundColor: tokens.primaryContainer,
                        color: tokens.onPrimaryContainer,
                        borderColor: tokens.primary,
                      }
                    : {
                        backgroundColor: 'var(--arc-surface-inset)',
                        color: 'var(--md-sys-color-on-surface)',
                        borderColor: 'var(--arc-border-subtle)',
                      }
                }
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: preset.seedHex,
                    color: pickReadableInk(preset.seedHex),
                  }}
                >
                  {isSelected && <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold">{preset.name}</span>
                  <span className="block truncate text-[11px] opacity-75">
                    {t.settingsModal.presetTaglines[preset.id] ?? preset.tagline}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-2xl p-3 border bg-[var(--arc-surface-inset)] border-[var(--arc-border-subtle)]">
          <label htmlFor="arctune-color-picker" className="text-xs font-medium">
            {t.settingsModal.customColor}
          </label>
          <div
            className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--arc-border-strong)] [box-shadow:var(--arc-shadow-control)] transition-colors hover:border-[var(--arc-accent-border)] focus-within:ring-2 focus-within:ring-[var(--md-sys-color-primary)] focus-within:ring-offset-2 focus-within:ring-offset-[var(--arc-surface-inset)]"
            style={{
              backgroundColor: resolvedPickerColor,
              color: pickReadableInk(resolvedPickerColor),
            }}
          >
            <Pipette className="h-4 w-4 pointer-events-none" aria-hidden="true" />
            <input
              id="arctune-color-picker"
              type="color"
              value={resolvedPickerColor}
              onChange={(event) => handleHexSubmit(event.target.value)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              aria-label={t.settingsModal.customColorAria}
            />
          </div>
          <label htmlFor="arctune-hex-input" className="sr-only">
            {t.settingsModal.hexLabel}
          </label>
          <input
            id="arctune-hex-input"
            type="text"
            value={hexValue}
            onChange={(event) => handleHexSubmit(event.target.value)}
            onBlur={() => setEditingHex(null)}
            placeholder={DEFAULT_SEED_COLOR}
            maxLength={7}
            className="min-h-10 flex-1 min-w-[110px] rounded-full px-4 py-1.5 font-mono text-xs border bg-[var(--arc-input-bg)] text-[var(--md-sys-color-on-surface)] border-[var(--arc-border-strong)]"
          />
        </div>
      </section>

      <div className="grid grid-cols-1 @[760px]:grid-cols-2 gap-4">
        <section className="glisse-sheen rounded-[22px] p-5 border bg-[var(--arc-card)] border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] space-y-3 m3-surface-transition">
          <h2 className="text-xs font-semibold text-[var(--arc-text-secondary)]">
            {t.settingsModal.paletteCharacter}
          </h2>
          <SlidingSegmentedGroup
            activeKey={settings.variant}
            className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 rounded-[20px] p-1.5 bg-[var(--arc-surface-inset)] border border-[var(--arc-border-subtle)]"
            pillClassName="rounded-[14px] [box-shadow:var(--arc-shadow-control)]"
            pillStyle={{
              backgroundColor: tokens.primaryContainer,
            }}
          >
            {variantOptions.map((item) => {
              const active = settings.variant === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-segment-id={item.id}
                  aria-pressed={active}
                  onClick={() => setVariant(item.id)}
                  className="relative z-10 rounded-[14px] px-3 py-2.5 text-left transition-colors duration-150"
                  style={
                    active
                      ? {
                          backgroundColor: tokens.primaryContainer,
                          color: tokens.onPrimaryContainer,
                        }
                      : {
                          color: 'var(--md-sys-color-on-surface)',
                        }
                  }
                >
                  <span className="block text-xs font-semibold">{item.label}</span>
                  <span className="block text-[11px] opacity-80">{item.hint}</span>
                </button>
              );
            })}
          </SlidingSegmentedGroup>
        </section>

        <section className="rounded-[22px] p-5 border bg-[var(--arc-card)] border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] space-y-3 m3-surface-transition">
          <h2 className="text-xs font-semibold text-[var(--arc-text-secondary)]">
            {t.settingsModal.previewTitle}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-semibold text-center">
            <div
              className="rounded-full py-2.5 px-3"
              style={{ backgroundColor: tokens.primary, color: tokens.onPrimary }}
            >
              {t.settingsModal.previewAccent}
            </div>
            <div
              className="rounded-full py-2.5 px-3"
              style={{ backgroundColor: tokens.primaryContainer, color: tokens.onPrimaryContainer }}
            >
              {t.settingsModal.previewCard}
            </div>
            <div
              className="rounded-full py-2.5 px-3"
              style={{
                backgroundColor: tokens.secondaryContainer,
                color: tokens.onSecondaryContainer,
              }}
            >
              {t.settingsModal.previewSecondary}
            </div>
            <div
              className="rounded-full py-2.5 px-3"
              style={{
                backgroundColor: tokens.tertiaryContainer,
                color: tokens.onTertiaryContainer,
              }}
            >
              {t.settingsModal.previewHighlight}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
