'use client';

import { useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Library, Palette, Search } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { ThemePickerModal } from '@/components/theme/ThemePickerModal';
import { NowPlayingWorkspace } from '@/components/player/NowPlayingWorkspace';
import { PlayerBar } from '@/components/player/PlayerBar';
import { LinearScrollBar } from '@/components/motion/LinearScrollBar';

const NAV_ITEMS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/search', label: 'Cari', icon: Search },
  { href: '/library', label: 'Library', icon: Library },
] as const;

function ArcTuneLogo({ mode, className }: { mode: 'dark' | 'light'; className: string }) {
  const src = mode === 'light' ? '/brand/arctune-logo-light.png' : '/brand/arctune-logo-dark.png';
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt="ARC Tune"
      width={300}
      height={51}
      className={className}
    />
  );
}

/** Persistent rounded workstation shell housing sidebar navigation, linear scroll progress, YouTube player host, and docked controls. */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { effectiveSeedColor, settings } = useTheme();
  const player = useOptionalPlayer();
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const scrollViewportRef = useRef<HTMLDivElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);

  return (
    <div className="min-h-dvh lg:h-dvh lg:p-3 flex flex-col bg-[var(--arc-canvas)] text-[var(--md-sys-color-on-surface)] m3-surface-transition">
      <div className="flex flex-1 min-h-0 flex-col bg-[var(--arc-shell)] lg:rounded-[28px] lg:overflow-hidden lg:border lg:border-[var(--arc-border-subtle)] lg:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)] m3-surface-transition">
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--arc-border-subtle)] bg-[var(--arc-sidebar)]/95 backdrop-blur-md">
          <Link href="/" className="flex items-center min-h-11 py-1">
            <ArcTuneLogo mode={settings.mode} className="h-6 w-auto object-contain" />
          </Link>
          <button
            type="button"
            onClick={() => setIsThemeModalOpen(true)}
            aria-label="Atur tema tampilan"
            className="m3-spring m3-state-layer flex min-h-11 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)] active:scale-[0.97]"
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
          <aside
            aria-label="Navigasi utama"
            className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:justify-between border-r border-[var(--arc-border-subtle)] bg-[var(--arc-sidebar)] px-4 py-6 m3-surface-transition"
          >
            <div className="space-y-8">
              <Link
                href="/"
                className="flex items-center px-2.5 py-1.5 rounded-2xl transition-opacity duration-150 hover:opacity-85"
              >
                <ArcTuneLogo mode={settings.mode} className="h-7 w-auto object-contain" />
              </Link>

              <nav aria-label="Menu utama">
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
                          className={`m3-spring m3-state-layer flex min-h-11 items-center gap-3.5 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 ${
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
                aria-label="Atur tema tampilan"
                className="m3-spring m3-state-layer w-full flex items-center gap-2.5 rounded-2xl p-2.5 text-left bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] hover:border-[var(--arc-border-strong)] text-[var(--md-sys-color-on-surface)] active:scale-[0.97]"
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: effectiveSeedColor,
                    color: '#0A0D12',
                  }}
                >
                  <Palette className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold">Tema Tampilan</span>
                  <span className="block truncate text-[11px] text-[var(--arc-text-muted)]">
                    {settings.colorSource === 'dynamic'
                      ? 'Ikuti sampul lagu'
                      : settings.mode === 'dark'
                        ? 'Dark Mode'
                        : 'Light Mode'}
                  </span>
                </div>
              </button>
            </div>
          </aside>

          <div
            ref={scrollViewportRef}
            className="flex flex-1 min-h-0 min-w-0 flex-col xl:flex-row overflow-y-auto xl:overflow-hidden arc-scrollbar pb-44 lg:pb-0"
          >
            <main ref={mainScrollRef} className="flex-1 min-w-0 xl:overflow-y-auto arc-scrollbar lg:pb-8">
              <LinearScrollBar containers={[scrollViewportRef, mainScrollRef]} />
              <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-7 lg:py-6">
                {children}
              </div>
            </main>

            {player && (
              <NowPlayingWorkspace
                isSheetOpen={isSheetOpen}
                onOpenSheet={() => setIsSheetOpen(true)}
                onCloseSheet={() => setIsSheetOpen(false)}
              />
            )}
          </div>
        </div>

        {player && (
          <PlayerBar isSheetOpen={isSheetOpen} onOpenSheet={() => setIsSheetOpen(true)} />
        )}
      </div>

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
