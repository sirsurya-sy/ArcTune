'use client';

import { ArrowUpCircle, Loader2, Sparkles, X } from 'lucide-react';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { useOptionalUpdate } from '@/context/UpdateContext';

interface UpdateNotificationBannerProps {
  hasPlayerBar?: boolean;
}

/** Non-intrusive floating update notification showing parsed changelog highlights with optional Update Now / Later actions. */
export function UpdateNotificationBanner({
  hasPlayerBar = false,
}: UpdateNotificationBannerProps) {
  const { t } = useOptionalLanguage();
  const update = useOptionalUpdate();

  if (!update || !update.bannerVisible) {
    return null;
  }

  const latestVersion = update.latestVersion ?? update.currentVersion;
  const summary =
    update.manifest?.summary ??
    (update.pendingServiceWorker ? t.updates.readyWaiting : t.updates.availableStatus);
  const notes = (update.manifest?.releaseNotes ?? []).slice(0, 4);

  return (
    <aside
      role="status"
      aria-live="polite"
      aria-label={t.updates.bannerTitle}
      data-testid="update-notification-banner"
      className={`arc-toast-enter glisse-glass-elevated fixed right-4 z-50 w-[calc(100vw-2rem)] max-w-[360px] rounded-[22px] border border-[var(--arc-border-strong)] p-4 text-[var(--md-sys-color-on-surface)] transition-[bottom,transform,opacity] duration-200 ${
        hasPlayerBar ? 'bottom-[92px]' : 'bottom-5'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--arc-accent-text)] border border-[var(--arc-accent-border)]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="text-sm font-bold leading-snug">{t.updates.bannerTitle}</h2>
              <span
                data-testid="update-banner-version"
                className="inline-flex items-center rounded-full bg-[var(--md-sys-color-primary)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--md-sys-color-on-primary)]"
              >
                v{latestVersion}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] font-mono text-[var(--arc-text-secondary)]">
              v{update.currentVersion} → v{latestVersion}
              {update.manifest?.releaseDate ? ` · ${update.manifest.releaseDate}` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={update.dismissUpdateBanner}
          aria-label={t.updates.closeAria}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--arc-text-secondary)] hover:bg-[var(--arc-hover-surface)] hover:text-[var(--md-sys-color-on-surface)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-[var(--arc-text-secondary)]">
        {summary}
      </p>

      {notes.length > 0 && (
        <div className="mt-2.5 rounded-2xl border border-[var(--arc-border-subtle)] bg-[var(--arc-surface-inset)] px-3 py-2.5 space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--arc-text-secondary)]">
            {t.updates.whatsNew}
          </p>
          <ul
            data-testid="update-banner-notes"
            className="space-y-1 text-xs leading-snug text-[var(--md-sys-color-on-surface)]"
          >
            {notes.map((item, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--md-sys-color-primary)]"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {update.applyError && (
        <p
          role="alert"
          data-testid="update-apply-error"
          className="mt-2.5 rounded-xl bg-[var(--md-sys-color-error-container)] px-3 py-2 text-[11px] font-medium text-[var(--md-sys-color-on-error-container)]"
        >
          {t.updates.applyFailed}
        </p>
      )}

      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          data-testid="update-later-button"
          onClick={update.dismissUpdateBanner}
          disabled={update.isApplyingUpdate}
          className="m3-spring inline-flex min-h-9 items-center justify-center rounded-full border border-[var(--arc-border-strong)] bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] px-3.5 text-xs font-semibold text-[var(--md-sys-color-on-surface)] disabled:opacity-50"
        >
          {t.updates.later}
        </button>
        <button
          type="button"
          data-testid="update-now-button"
          onClick={() => void update.applyUpdate()}
          disabled={update.isApplyingUpdate}
          className="m3-spring inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] px-4 text-xs font-bold text-[var(--md-sys-color-on-primary)] active:scale-[0.98] disabled:opacity-60"
        >
          {update.isApplyingUpdate ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <ArrowUpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{update.isApplyingUpdate ? t.updates.updatingNow : t.updates.updateNow}</span>
        </button>
      </div>
    </aside>
  );
}
