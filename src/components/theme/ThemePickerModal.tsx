'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Check, Disc3, Moon, Settings, Sun, X } from 'lucide-react';
import {
  THEME_PRESETS,
  normalizeHexColor,
  type ColorSourceMode,
  type ThemeVariant,
} from '@/lib/theme/m3Theme';
import { useTheme } from '@/context/ThemeContext';
import { useOptionalLanguage } from '@/context/LanguageContext';

interface ThemePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Settings dialog for appearance mode, adaptive cover color matching, and palette customization. */
export function ThemePickerModal({ isOpen, onClose }: ThemePickerModalProps) {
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

  const headingId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [editingHex, setEditingHex] = useState<string | null>(null);
  const hexValue = editingHex ?? settings.seedColor;

  useEffect(() => {
    if (!isOpen) return;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const variantOptions: readonly { id: ThemeVariant; label: string; hint: string }[] = [
    { id: 'tonal', label: t.settingsModal.variants.tonal.label, hint: t.settingsModal.variants.tonal.hint },
    { id: 'expressive', label: t.settingsModal.variants.expressive.label, hint: t.settingsModal.variants.expressive.hint },
    { id: 'vibrant', label: t.settingsModal.variants.vibrant.label, hint: t.settingsModal.variants.vibrant.hint },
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
    <div
      className="arc-backdrop-enter fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="arc-modal-enter w-full max-w-lg max-h-[90dvh] overflow-y-auto arc-scrollbar rounded-[24px] p-6 shadow-2xl border transition-[background-color,color,border-color] duration-200"
        style={{
          backgroundColor: tokens.surfaceContainerHigh,
          color: tokens.onSurface,
          borderColor: tokens.outlineVariant,
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-2xl"
              style={{
                backgroundColor: tokens.primaryContainer,
                color: tokens.onPrimaryContainer,
              }}
            >
              <Settings className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id={headingId} className="text-lg font-bold tracking-tight">
                {t.settingsModal.title}
              </h2>
              <p className="text-xs" style={{ color: tokens.onSurfaceVariant }}>
                {t.settingsModal.subtitle}
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label={t.settingsModal.closeAria}
            className="flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-150 active:scale-95"
            style={{
              backgroundColor: tokens.surfaceContainerHighest,
              color: tokens.onSurface,
            }}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <section className="mt-6 space-y-2.5">
          <span className="text-xs font-semibold" style={{ color: tokens.onSurfaceVariant }}>
            {t.settingsModal.displayMode}
          </span>
          <div
            className="grid grid-cols-2 gap-2 rounded-full p-1"
            style={{ backgroundColor: tokens.surfaceContainerLow }}
          >
            <button
              type="button"
              aria-pressed={settings.mode === 'light'}
              onClick={() => setMode('light')}
              className="flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-[transform,background-color,color] duration-150 active:scale-[0.98]"
              style={
                settings.mode === 'light'
                  ? { backgroundColor: tokens.primary, color: tokens.onPrimary }
                  : { color: tokens.onSurfaceVariant }
              }
            >
              <Sun className="h-4 w-4" aria-hidden="true" />
              {t.settingsModal.lightMode}
            </button>
            <button
              type="button"
              aria-pressed={settings.mode === 'dark'}
              onClick={() => setMode('dark')}
              className="flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-[transform,background-color,color] duration-150 active:scale-[0.98]"
              style={
                settings.mode === 'dark'
                  ? { backgroundColor: tokens.primary, color: tokens.onPrimary }
                  : { color: tokens.onSurfaceVariant }
              }
            >
              <Moon className="h-4 w-4" aria-hidden="true" />
              {t.settingsModal.darkMode}
            </button>
          </div>
        </section>

        <section className="mt-5 space-y-2.5">
          <span className="text-xs font-semibold" style={{ color: tokens.onSurfaceVariant }}>
            {t.settingsModal.colorSource}
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            {sourceOptions.map((option) => {
              const active =
                option.id === 'dynamic'
                  ? settings.colorSource === 'dynamic'
                  : settings.colorSource !== 'dynamic';
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setColorSource(option.id)}
                  className="flex flex-col items-start rounded-2xl p-3 text-left transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.98] border"
                  style={
                    active
                      ? {
                          backgroundColor: tokens.primaryContainer,
                          color: tokens.onPrimaryContainer,
                          borderColor: tokens.primary,
                        }
                      : {
                          backgroundColor: tokens.surfaceContainer,
                          color: tokens.onSurface,
                          borderColor: tokens.outlineVariant,
                        }
                  }
                >
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    {option.id === 'dynamic' && <Disc3 className="h-3.5 w-3.5" aria-hidden="true" />}
                    {option.label}
                  </span>
                  <span className="mt-0.5 text-xs opacity-80">{option.hint}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="mt-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold" style={{ color: tokens.onSurfaceVariant }}>
              {t.settingsModal.paletteLabel}
            </span>
            <span className="font-mono text-xs" style={{ color: tokens.primary }}>
              {effectiveSeedColor}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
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
                  className="flex items-center gap-2.5 rounded-2xl p-2.5 text-left transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97] border"
                  style={
                    isSelected
                      ? {
                          backgroundColor: tokens.secondaryContainer,
                          color: tokens.onSecondaryContainer,
                          borderColor: tokens.primary,
                        }
                      : {
                          backgroundColor: tokens.surfaceContainer,
                          color: tokens.onSurface,
                          borderColor: tokens.outlineVariant,
                        }
                  }
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center transition-[border-radius] duration-200"
                    style={{
                      backgroundColor: preset.seedHex,
                      borderRadius: isSelected ? '10px' : '9999px',
                      color: '#0A0D12',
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

          <div
            className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl p-3 border"
            style={{
              backgroundColor: tokens.surfaceContainer,
              borderColor: tokens.outlineVariant,
            }}
          >
            <label htmlFor="arctune-color-picker" className="text-xs font-medium">
              {t.settingsModal.customColor}
            </label>
            <input
              id="arctune-color-picker"
              type="color"
              value={normalizeHexColor(hexValue, effectiveSeedColor)}
              onChange={(event) => handleHexSubmit(event.target.value)}
              className="h-10 w-12 cursor-pointer rounded-xl border-0 bg-transparent p-0"
              aria-label={t.settingsModal.customColorAria}
            />
            <label htmlFor="arctune-hex-input" className="sr-only">
              {t.settingsModal.hexLabel}
            </label>
            <input
              id="arctune-hex-input"
              type="text"
              value={hexValue}
              onChange={(event) => handleHexSubmit(event.target.value)}
              onBlur={() => setEditingHex(null)}
              placeholder="#10B981"
              maxLength={7}
              className="min-h-10 flex-1 min-w-[110px] rounded-xl px-3 py-1.5 font-mono text-xs border"
              style={{
                backgroundColor: tokens.surfaceContainerLowest,
                color: tokens.onSurface,
                borderColor: tokens.outline,
              }}
            />
          </div>
        </section>

        <section className="mt-5 space-y-2.5">
          <span className="text-xs font-semibold" style={{ color: tokens.onSurfaceVariant }}>
            {t.settingsModal.paletteCharacter}
          </span>
          <div className="grid grid-cols-3 gap-2">
            {variantOptions.map((item) => {
              const active = settings.variant === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setVariant(item.id)}
                  className="rounded-2xl px-3 py-2.5 text-left transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.98] border"
                  style={
                    active
                      ? {
                          backgroundColor: tokens.tertiaryContainer,
                          color: tokens.onTertiaryContainer,
                          borderColor: tokens.tertiary,
                        }
                      : {
                          backgroundColor: tokens.surfaceContainer,
                          color: tokens.onSurface,
                          borderColor: tokens.outlineVariant,
                        }
                  }
                >
                  <span className="block text-xs font-semibold">{item.label}</span>
                  <span className="block text-[11px] opacity-80">{item.hint}</span>
                </button>
              );
            })}
          </div>
        </section>

        <div
          className="mt-5 rounded-2xl p-3 border"
          style={{
            backgroundColor: tokens.surfaceContainerLow,
            borderColor: tokens.outlineVariant,
          }}
        >
          <span className="block text-[11px] font-medium mb-2" style={{ color: tokens.onSurfaceVariant }}>
            {t.settingsModal.previewTitle}
          </span>
          <div className="grid grid-cols-4 gap-2 text-[11px] font-semibold text-center">
            <div className="rounded-xl py-2 px-1" style={{ backgroundColor: tokens.primary, color: tokens.onPrimary }}>
              {t.settingsModal.previewAccent}
            </div>
            <div
              className="rounded-xl py-2 px-1"
              style={{ backgroundColor: tokens.primaryContainer, color: tokens.onPrimaryContainer }}
            >
              {t.settingsModal.previewCard}
            </div>
            <div
              className="rounded-xl py-2 px-1"
              style={{ backgroundColor: tokens.secondaryContainer, color: tokens.onSecondaryContainer }}
            >
              {t.settingsModal.previewSecondary}
            </div>
            <div
              className="rounded-xl py-2 px-1"
              style={{ backgroundColor: tokens.tertiaryContainer, color: tokens.onTertiaryContainer }}
            >
              {t.settingsModal.previewHighlight}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
