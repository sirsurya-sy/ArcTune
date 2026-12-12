'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Library, Palette, Search } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { ThemePickerModal } from '@/components/theme/ThemePickerModal';
import { NowPlayingWorkspace } from '@/components/player/NowPlayingWorkspace';
import { PlayerBar } from '@/components/player/PlayerBar';

const NAV_ITEMS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/search', label: 'Cari', icon: Search },
  { href: '/library', label: 'Library', icon: Library },
] as const;

function ArcTuneBrandMark() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="10" fill="var(--md-sys-color-primary-container)" />
      <path
        d="M9.5 21.5C11.2 15.2 14.3 10.5 19.5 10.5C21.8 10.5 23.2 11.7 23.2 13.7C23.2 16.5 20.1 19 16.3 19C14.7 19 13.4 18.4 12.6 17.5"
        stroke="var(--md-sys-color-on-primary-container)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="21.5" cy="21" r="2.2" fill="var(--md-sys-color-primary)" />
    </svg>
  );
}

/** Responsive charcoal Material You application shell preserving sidebar navigation, persistent YouTube host, and docked PlayerBar. */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { effectiveSeedColor, settings } = useTheme();
  const player = useOptionalPlayer();
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  return (
    <div className="min-h-dvh lg:h-dvh lg:p-3 flex flex-col bg-[var(--arc-canvas)] text-[var(--md-sys-color-on-surface)] m3-surface-transition">
      <div className="flex flex-1 min-h-0 flex-col bg-[var(--arc-shell)] lg:rounded-[28px] lg:overflow-hidden lg:border lg:border-[var(--arc-border-subtle)] lg:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)] m3-surface-transition">
        {/* Mobile / Tablet Compact Header */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--arc-border-subtle)] bg-[var(--arc-sidebar)]/95 backdrop-blur-md">
          <Link href="/" className="flex items-center gap-2.5 min-h-11">
            <ArcTuneBrandMark />
            <span className="text-lg font-bold tracking-tight">ArcTune</span>
          </Link>
          <button
            type="button"
            onClick={() => setIsThemeModalOpen(true)}
            aria-label="Buka Material You Studio"
            className="m3-spring m3-state-layer flex min-h-11 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)] active:scale-95"
          >
            <span
              className="h-3.5 w-3.5 rounded-full border border-white/25"
              style={{ backgroundColor: effectiveSeedColor }}
              aria-hidden="true"
            />
            <span>Tema</span>
          </button>
        </header>

        <div className="flex flex-1 min-h-0 min-w-0">
          {/* Minimalist Desktop Left Navigation Rail */}
          <aside
            aria-label="Navigasi utama"
            className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:justify-between border-r border-[var(--arc-border-subtle)] bg-[var(--arc-sidebar)] px-4 py-6 m3-surface-transition"
          >
            <div className="space-y-8">
              <Link
                href="/"
                className="flex items-center gap-3 px-2.5 py-1 rounded-2xl transition-opacity hover:opacity-90"
              >
                <ArcTuneBrandMark />
                <div>
                  <span className="block text-lg font-bold tracking-tight leading-none text-[var(--md-sys-color-primary)]">
                    ArcTune
                  </span>
                  <span className="block text-[11px] text-[var(--arc-text-muted)] mt-1">
                    Material You Music
                  </span>
                </div>
              </Link>

              <nav className="space-y-2" aria-label="Menu utama">
                <span className="px-3 text-[11px] font-semibold tracking-wide text-[var(--arc-text-muted)]">
                  Jelajah
                </span>
                <ul className="space-y-1.5">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active =
                      item.href === '/'
                        ? pathname === '/'
                        : pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? 'page' : undefined}
                          className={`m3-spring m3-state-layer flex min-h-11 items-center gap-3.5 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                            active
                              ? 'bg-[var(--arc-nav-active)] text-[var(--md-sys-color-on-surface)] font-semibold'
                              : 'text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-card)]/60'
                          }`}
                        >
                          <Icon
                            className={`h-[18px] w-[18px] shrink-0 ${
                              active ? 'text-[var(--md-sys-color-primary)]' : ''
                            }`}
                            aria-hidden="true"
                          />
                          <span>{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </div>

            <div className="pt-4 border-t border-[var(--arc-border-subtle)]">
              <button
                type="button"
                onClick={() => setIsThemeModalOpen(true)}
                className="m3-spring m3-state-layer w-full flex items-center justify-between gap-2.5 rounded-2xl p-2.5 text-left bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] hover:border-[var(--arc-border-strong)] text-[var(--md-sys-color-on-surface)] active:scale-[0.98]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: effectiveSeedColor,
                      color: '#0A0D12',
                    }}
                  >
                    <Palette className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <span className="block truncate text-xs font-semibold">Material You</span>
                    <span className="block truncate text-[11px] text-[var(--arc-text-muted)]">
                      {settings.colorSource === 'dynamic'
                        ? 'Adaptif Lagu'
                        : settings.mode === 'dark'
                          ? 'Dark M3'
                          : 'Light M3'}
                    </span>
                  </div>
                </div>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
                  Ubah
                </span>
              </button>
            </div>
          </aside>

          <div className="flex flex-1 min-h-0 min-w-0 flex-col xl:flex-row overflow-y-auto xl:overflow-hidden arc-scrollbar pb-44 lg:pb-0">
            {/* Main Content Area */}
            <main className="flex-1 min-w-0 xl:overflow-y-auto arc-scrollbar lg:pb-8">
              <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-7 lg:py-6">
                {children}
              </div>
            </main>

            {/* Official YouTube Player + Up Next Queue (single mounted host) */}
            {player && (
              <NowPlayingWorkspace
                isSheetOpen={isSheetOpen}
                onOpenSheet={() => setIsSheetOpen(true)}
                onCloseSheet={() => setIsSheetOpen(false)}
              />
            )}
          </div>
        </div>

        {/* Integrated Full-Width Bottom Player Dock */}
        {player && (
          <PlayerBar isSheetOpen={isSheetOpen} onOpenSheet={() => setIsSheetOpen(true)} />
        )}
      </div>

      {/* Mobile Bottom M3 Navigation Bar */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="lg:hidden fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-[var(--arc-border-subtle)] bg-[var(--arc-sidebar)] px-2 py-1.5"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === '/'
              ? pathname === '/'
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className="flex flex-col items-center justify-center gap-1 min-h-12 py-1 text-xs font-semibold"
            >
              <span
                className={`m3-spring flex h-8 w-16 items-center justify-center rounded-full ${
                  active
                    ? 'bg-[var(--arc-nav-active)] text-[var(--md-sys-color-primary)]'
                    : 'text-[var(--arc-text-muted)]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span
                className={
                  active ? 'text-[var(--md-sys-color-on-surface)]' : 'text-[var(--arc-text-muted)]'
                }
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      <ThemePickerModal isOpen={isThemeModalOpen} onClose={() => setIsThemeModalOpen(false)} />
    </div>
  );
}
