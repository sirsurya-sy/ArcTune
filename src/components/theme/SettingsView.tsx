'use client';

import { type ReactNode } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { LiquidGlassSwitch } from '@/components/motion/LiquidGlassSwitch';
import packageMeta from '../../../package.json';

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

/** Open-list full-page settings view with Glisse right-aligned Liquid Glass switches. */
export function SettingsView() {
  const { t } = useOptionalLanguage();
  const {
    settings,
    setMode,
    setColorSource,
    setCrossfadeEnabled,
    setAudioFadeEnabled,
    setAutoRecommendEnabled,
    setGlassMotionEnabled,
    setSmoothScrollEnabled,
    setWavyProgressEnabled,
    setLowEndMode,
    setShowScrollbars,
  } = useTheme();

  const followCoverArt = settings.colorSource === 'dynamic';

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

        <SettingsSwitchRow
          id="setting-low-end-mode"
          title={t.settingsModal.lowEndModeTitle}
          description={t.settingsModal.lowEndModeHint}
          checked={settings.lowEndMode}
          onCheckedChange={setLowEndMode}
        />

        <SettingsSwitchRow
          id="setting-show-scrollbars"
          title={t.settingsModal.showScrollbarsTitle}
          description={t.settingsModal.showScrollbarsHint}
          checked={settings.showScrollbars}
          onCheckedChange={setShowScrollbars}
        />
      </SettingsGroup>

      <SettingsGroup heading={t.settingsModal.aboutSection}>
        <div className="flex items-center justify-between gap-4 sm:gap-6 py-4">
          <div className="flex-1 min-w-0 space-y-0.5">
            <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
              {t.settingsModal.appVersionTitle}
            </p>
            <p className="text-xs text-[var(--arc-text-secondary)]">{t.settingsModal.appVersionHint}</p>
          </div>
          <span
            data-testid="app-version-badge"
            className="inline-flex shrink-0 items-center rounded-full border border-[var(--arc-border-strong)] bg-[var(--arc-surface-secondary)] px-3 py-1 font-mono text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
          >
            v{packageMeta.version}
          </span>
        </div>
      </SettingsGroup>
    </div>
  );
}
