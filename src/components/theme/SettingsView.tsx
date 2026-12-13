'use client';

import { useState, type ReactNode } from 'react';
import { Pipette } from 'lucide-react';
import {
  DEFAULT_SEED_COLOR,
  normalizeHexColor,
  pickReadableInk,
} from '@/lib/theme/m3Theme';
import { useTheme } from '@/context/ThemeContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { LiquidGlassSwitch } from '@/components/motion/LiquidGlassSwitch';

interface SettingsSwitchRowProps {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
}

function SettingsSwitchRow({
  id,
  title,
  description,
  checked,
  onCheckedChange,
}: SettingsSwitchRowProps) {
  const labelId = `${id}-label`;
  return (
    <div className="flex items-center justify-between gap-4 sm:gap-6 py-4 overflow-visible">
      <div className="flex-1 min-w-0 space-y-0.5">
        <label
          id={labelId}
          htmlFor={id}
          className="block cursor-pointer text-sm font-semibold text-[var(--md-sys-color-on-surface)]"
        >
          {title}
        </label>
        <p className="text-xs text-[var(--arc-text-secondary)]">{description}</p>
      </div>
      <LiquidGlassSwitch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        ariaLabelledBy={labelId}
      />
    </div>
  );
}

interface SettingsGroupProps {
  heading: string;
  children: ReactNode;
}

function SettingsGroup({ heading, children }: SettingsGroupProps) {
  return (
    <section className="space-y-1 overflow-visible">
      <h2 className="pb-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--arc-text-muted)]">
        {heading}
      </h2>
      <div className="divide-y divide-[var(--arc-border-subtle)] border-t border-b border-[var(--arc-border-subtle)] overflow-visible">
        {children}
      </div>
    </section>
  );
}

/** Open-list full-page settings view with Glisse right-aligned Liquid Glass switches and inline custom accent picker. */
export function SettingsView() {
  const { t } = useOptionalLanguage();
  const {
    settings,
    effectiveSeedColor,
    setMode,
    setColorSource,
    setCustomColor,
    setCrossfadeEnabled,
    setAudioFadeEnabled,
    setAutoRecommendEnabled,
    setGlassMotionEnabled,
    setSmoothScrollEnabled,
    setWavyProgressEnabled,
  } = useTheme();

  const [editingHex, setEditingHex] = useState<string | null>(null);
  const hexValue = editingHex ?? settings.seedColor;
  const resolvedPickerColor = normalizeHexColor(hexValue, effectiveSeedColor);
  const followCoverArt = settings.colorSource === 'dynamic';

  const handleHexSubmit = (value: string) => {
    setEditingHex(value);
    if (/^#?[0-9a-fA-F]{6}$/.test(value.trim())) {
      setCustomColor(normalizeHexColor(value));
      setEditingHex(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 pb-10 overflow-visible">
      <header>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.settingsModal.title}</h1>
      </header>

      <SettingsGroup heading={t.settingsModal.appearanceSection}>
        <SettingsSwitchRow
          id="setting-dark-mode"
          title={t.settingsModal.darkMode}
          description={t.settingsModal.darkModeHint}
          checked={settings.mode === 'dark'}
          onCheckedChange={(checked) => setMode(checked ? 'dark' : 'light')}
        />

        <SettingsSwitchRow
          id="setting-follow-cover"
          title={t.settingsModal.dynamicTitle}
          description={t.settingsModal.dynamicHint}
          checked={followCoverArt}
          onCheckedChange={(checked) => setColorSource(checked ? 'dynamic' : 'custom')}
        />

        <div
          className={`flex flex-wrap items-center justify-between gap-4 py-3.5 transition-opacity duration-200 ${
            followCoverArt ? 'opacity-75' : 'opacity-100'
          }`}
        >
          <div className="min-w-0 space-y-0.5">
            <label
              htmlFor="arctune-color-picker"
              className="block cursor-pointer text-sm font-semibold text-[var(--md-sys-color-on-surface)]"
            >
              {t.settingsModal.customColor}
            </label>
            <p className="text-xs text-[var(--arc-text-secondary)]">
              {t.settingsModal.customColorHint}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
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
              className="h-9 w-28 rounded-full px-3.5 text-center font-mono text-xs border bg-[var(--arc-input-bg)] text-[var(--md-sys-color-on-surface)] border-[var(--arc-border-strong)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
            <div
              className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--arc-border-strong)] [box-shadow:var(--arc-shadow-control)] transition-colors hover:border-[var(--arc-accent-border)] focus-within:ring-2 focus-within:ring-[var(--md-sys-color-primary)] focus-within:ring-offset-2"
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
          </div>
        </div>
      </SettingsGroup>

      <SettingsGroup heading={t.settingsModal.audioSection}>
        <SettingsSwitchRow
          id="setting-crossfade"
          title={t.settingsModal.crossfadeTitle}
          description={t.settingsModal.crossfadeHint}
          checked={settings.crossfadeEnabled}
          onCheckedChange={setCrossfadeEnabled}
        />

        <SettingsSwitchRow
          id="setting-audio-fade"
          title={t.settingsModal.audioFadeTitle}
          description={t.settingsModal.audioFadeHint}
          checked={settings.audioFadeEnabled}
          onCheckedChange={setAudioFadeEnabled}
        />

        <SettingsSwitchRow
          id="setting-auto-recommend"
          title={t.settingsModal.autoRecommendTitle}
          description={t.settingsModal.autoRecommendHint}
          checked={settings.autoRecommendEnabled}
          onCheckedChange={setAutoRecommendEnabled}
        />
      </SettingsGroup>

      <SettingsGroup heading={t.settingsModal.interactionSection}>
        <SettingsSwitchRow
          id="setting-glass-motion"
          title={t.settingsModal.glassMotionTitle}
          description={t.settingsModal.glassMotionHint}
          checked={settings.glassMotionEnabled}
          onCheckedChange={setGlassMotionEnabled}
        />

        <SettingsSwitchRow
          id="setting-smooth-scroll"
          title={t.settingsModal.smoothScrollTitle}
          description={t.settingsModal.smoothScrollHint}
          checked={settings.smoothScrollEnabled}
          onCheckedChange={setSmoothScrollEnabled}
        />

        <SettingsSwitchRow
          id="setting-wavy-progress"
          title={t.settingsModal.wavyProgressTitle}
          description={t.settingsModal.wavyProgressHint}
          checked={settings.wavyProgressEnabled}
          onCheckedChange={setWavyProgressEnabled}
        />
      </SettingsGroup>
    </div>
  );
}
