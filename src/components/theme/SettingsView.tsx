'use client';

import { type ReactNode } from 'react';
import { ArrowUpCircle, Loader2, RefreshCw } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { useOptionalUpdate } from '@/context/UpdateContext';
import { LiquidGlassSwitch } from '@/components/motion/LiquidGlassSwitch';
import { CURRENT_APP_VERSION } from '@/lib/update/versionManifest';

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
  const { lang, t } = useOptionalLanguage();
  const update = useOptionalUpdate();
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
              {t.updates.currentVersionLabel}
            </p>
            <p className="text-xs text-[var(--arc-text-secondary)]">
              {t.settingsModal.appVersionHint}
            </p>
          </div>
          <span
            data-testid="app-version-badge"
            className="inline-flex shrink-0 items-center rounded-full border border-[var(--arc-border-strong)] bg-[var(--arc-surface-secondary)] px-3 py-1 font-mono text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
          >
            v{update?.currentVersion ?? CURRENT_APP_VERSION}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4 sm:gap-6 py-4">
          <div className="flex-1 min-w-0 space-y-0.5">
            <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
              {t.updates.latestVersionLabel}
            </p>
            <p className="text-xs text-[var(--arc-text-secondary)]">
              {t.updates.lastCheckedLabel}:{' '}
              <span data-testid="update-last-checked">
                {update?.lastCheckedAt
                  ? new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-US', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(update.lastCheckedAt))
                  : t.updates.neverChecked}
              </span>
            </p>
          </div>
          <span
            data-testid="update-latest-version"
            className="inline-flex shrink-0 items-center rounded-full border border-[var(--arc-border-strong)] bg-[var(--arc-surface-secondary)] px-3 py-1 font-mono text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
          >
            {update?.latestVersion ? `v${update.latestVersion}` : '—'}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 sm:gap-6 py-4">
          <div className="flex-1 min-w-[200px] space-y-0.5">
            <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
              {t.updates.updateStatusLabel}
            </p>
            <p
              data-testid="update-status-text"
              className={`text-xs font-medium ${
                update?.status === 'available'
                  ? 'text-[var(--arc-accent-text)]'
                  : update?.status === 'error'
                    ? 'text-[var(--md-sys-color-error)]'
                    : 'text-[var(--arc-text-secondary)]'
              }`}
            >
              {update?.status === 'checking'
                ? t.updates.checkingStatus
                : update?.status === 'available'
                  ? t.updates.availableStatus
                  : update?.status === 'error'
                    ? t.updates.errorStatus
                    : t.updates.latestStatus}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {update?.status === 'available' && (
              <button
                type="button"
                data-testid="settings-update-now-button"
                onClick={() => void update.applyUpdate()}
                disabled={update.isApplyingUpdate}
                className="m3-spring inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] px-4 text-xs font-bold text-[var(--md-sys-color-on-primary)] active:scale-[0.98] disabled:opacity-60"
              >
                {update.isApplyingUpdate ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowUpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{update.isApplyingUpdate ? t.updates.updatingNow : t.updates.updateNow}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="check-updates-button"
              onClick={() => void update?.checkForUpdates('manual')}
              disabled={!update || update.isChecking}
              className="m3-spring inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--arc-border-strong)] bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] px-4 text-xs font-semibold text-[var(--md-sys-color-on-surface)] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${update?.isChecking ? 'animate-spin text-[var(--arc-accent-text)]' : ''}`}
                aria-hidden="true"
              />
              <span>{t.updates.checkForUpdatesButton}</span>
            </button>
          </div>
        </div>
      </SettingsGroup>
    </div>
  );
}
