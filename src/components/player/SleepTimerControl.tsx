'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Timer, X } from 'lucide-react';
import { usePlayer } from '@/context/PlayerContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { formatPlayerClock } from '@/lib/youtube/parsers';

interface SleepTimerControlProps {
  variant?: 'fullscreen' | 'bar';
  className?: string;
}

const PRESET_MINUTES = [5, 10, 15, 30, 45, 60] as const;

/** Sleep timer trigger + upward popover allowing preset durations, custom minutes, or end-of-track stop. */
export function SleepTimerControl({
  variant = 'fullscreen',
  className = '',
}: SleepTimerControlProps) {
  const {
    sleepTimerMode,
    sleepTimerRemainingSec,
    setSleepTimerMinutes,
    setSleepTimerEndOfTrack,
    cancelSleepTimer,
  } = usePlayer();
  const { t } = useOptionalLanguage();

  const [open, setOpen] = useState(false);
  const [customMinutes, setCustomMinutes] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open]);

  const isActive = sleepTimerMode !== 'off';
  const countdownText =
    sleepTimerMode === 'duration' ? formatPlayerClock(sleepTimerRemainingSec) : null;
  const activeAria =
    sleepTimerMode === 'duration' && countdownText
      ? t.player.sleepTimerActiveLabel(countdownText)
      : sleepTimerMode === 'end-of-track'
        ? t.player.sleepTimerEndOfTrackActive
        : t.player.sleepTimerLabel;

  const handleCustomSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = Number(customMinutes.trim());
    if (!Number.isFinite(parsed) || parsed < 1) return;
    setSleepTimerMinutes(parsed);
    setCustomMinutes('');
    setOpen(false);
  };

  return (
    <div ref={rootRef} className={`relative inline-flex items-center ${className}`}>
      <button
        type="button"
        data-testid={`sleep-timer-button-${variant}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-label={activeAria}
        title={activeAria}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`m3-spring inline-flex items-center justify-center gap-1.5 rounded-full transition-colors ${
          isActive
            ? 'h-9 px-2.5 bg-[var(--md-sys-color-primary-container)] text-[var(--arc-accent-text)] font-mono text-[11px] font-bold tabular-nums'
            : variant === 'fullscreen'
              ? 'h-9 w-9 text-[var(--arc-lyrics-ink-muted)] hover:text-[var(--arc-lyrics-ink)] hover:bg-[var(--arc-surface-secondary)]/55'
              : 'h-10 w-10 text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)] m3-state-layer'
        }`}
      >
        <Timer className="h-4 w-4 shrink-0" aria-hidden="true" />
        {sleepTimerMode === 'duration' && countdownText && <span>{countdownText}</span>}
        {sleepTimerMode === 'end-of-track' && <span className="font-sans text-[10px]">1x</span>}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.player.sleepTimerTitle}
          data-testid={`sleep-timer-popover-${variant}`}
          className={`arc-modal-enter glisse-glass-elevated bg-[var(--arc-shell)]/92 backdrop-blur-xl absolute bottom-[calc(100%+10px)] z-50 w-64 rounded-[22px] border border-[var(--arc-border-strong)] p-3.5 text-[var(--md-sys-color-on-surface)] space-y-3 ${
            variant === 'fullscreen' ? 'left-1/2 -translate-x-1/2 sm:left-auto sm:right-0 sm:translate-x-0' : 'right-0'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Timer className="h-4 w-4 shrink-0 text-[var(--arc-accent-text)]" aria-hidden="true" />
              <span className="text-xs font-bold truncate">{t.player.sleepTimerTitle}</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t.queue.closeQueueView}
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-surface-secondary)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {PRESET_MINUTES.map((mins) => (
              <button
                key={mins}
                type="button"
                data-testid={`sleep-timer-preset-${mins}`}
                onClick={() => {
                  setSleepTimerMinutes(mins);
                  setOpen(false);
                }}
                className="m3-spring rounded-full border border-[var(--arc-border-subtle)] bg-[var(--arc-surface-secondary)]/85 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--md-sys-color-on-surface)] hover:border-[var(--arc-accent-border)] hover:bg-[var(--md-sys-color-primary-container)]"
              >
                {mins === 60 ? t.player.sleepTimerHour : t.player.sleepTimerMinutes(mins)}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="sleep-timer-end-of-track"
            onClick={() => {
              setSleepTimerEndOfTrack();
              setOpen(false);
            }}
            className={`m3-spring w-full rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
              sleepTimerMode === 'end-of-track'
                ? 'border-[var(--arc-accent-border)] bg-[var(--md-sys-color-primary-container)] text-[var(--arc-accent-text)]'
                : 'border-[var(--arc-border-subtle)] bg-[var(--arc-surface-secondary)]/85 text-[var(--md-sys-color-on-surface)] hover:border-[var(--arc-border-strong)]'
            }`}
          >
            {t.player.sleepTimerEndOfTrack}
          </button>

          <form onSubmit={handleCustomSubmit} className="flex items-center gap-1.5">
            <input
              type="number"
              min={1}
              max={480}
              inputMode="numeric"
              value={customMinutes}
              onChange={(event) => setCustomMinutes(event.target.value)}
              placeholder={t.player.sleepTimerCustomPlaceholder}
              aria-label={t.player.sleepTimerCustomPlaceholder}
              className="h-9 flex-1 min-w-0 rounded-full border border-[var(--arc-border-strong)] bg-[var(--arc-input-bg)] px-3 text-xs text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--arc-text-muted)]"
            />
            <button
              type="submit"
              disabled={!customMinutes.trim() || Number(customMinutes) < 1}
              className="m3-spring inline-flex h-9 shrink-0 items-center justify-center rounded-full px-3.5 text-[11px] font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] disabled:opacity-50"
            >
              {t.player.sleepTimerSetButton}
            </button>
          </form>

          {isActive && (
            <button
              type="button"
              onClick={() => {
                cancelSleepTimer();
                setOpen(false);
              }}
              className="w-full rounded-full border border-[var(--arc-border-subtle)] py-1.5 text-[11px] font-bold text-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error-container)]/40"
            >
              {t.player.sleepTimerOff}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
