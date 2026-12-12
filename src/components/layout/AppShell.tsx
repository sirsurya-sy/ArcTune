'use client';

import { useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronDown,
  ChevronUp,
  Home,
  LayoutGrid,
  Library,
  ListMusic,
  Settings,
  Users,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLibrary } from '@/context/LibraryContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { ThemePickerModal } from '@/components/theme/ThemePickerModal';
import { NowPlayingWorkspace } from '@/components/player/NowPlayingWorkspace';
import { PlayerBar } from '@/components/player/PlayerBar';
import { LinearScrollBar } from '@/components/motion/LinearScrollBar';
import { GlobalSearchBar } from '@/components/search/GlobalSearchBar';

function ArcTuneLogo({ mode, className }: { mode: 'dark' | 'light'; className: string }) {
  const src = mode === 'light' ? '/brand/arctune-logo-light.png' : '/brand/arctune-logo-dark.png';
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="ARC Tune" width={300} height={51} className={className} />
  );
}

/** Persistent rounded workstation shell housing navigation, playlists drawer, global search, language toggle, and player dock. */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { settings } = useTheme();
  const { lang, setLang, t } = useOptionalLanguage();
  const player = useOptionalPlayer();
  const library = useOptionalLibrary();

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [playlistsExpanded, setPlaylistsExpanded] = useState(true);

  const scrollViewportRef = useRef<HTMLDivElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);

  const primaryNav = [
    { href: '/', label: t.nav.home, icon: Home },
    { href: '/categories', label: t.nav.categories, icon: LayoutGrid },
    { href: '/artists', label: t.nav.artists, icon: Users },
  ] as const;

  const playlists = library?.playlists ?? [];
  const libraryActive = pathname === '/library' || pathname.startsWith('/playlist/');

  return (
    <div className="min-h-dvh lg:h-dvh lg:p-3 flex flex-col bg-[var(--arc-canvas)] text-[var(--md-sys-color-on-surface)] m3-surface-transition">
      <div className="flex flex-1 min-h-0 flex-col bg-[var(--arc-shell)] lg:rounded-[28px] lg:overflow-hidden lg:border lg:border-[var(--arc-border-subtle)] m3-surface-transition">
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--arc-border-subtle)] bg-[var(--arc-sidebar)]/95 backdrop-blur-md">
          <Link href="/" className="flex items-center min-h-11 py-1 shrink-0">
            <ArcTuneLogo mode={settings.mode} className="h-6 w-auto object-contain" />
          </Link>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label={t.header.languageLabel}
              className="inline-flex rounded-full p-0.5 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)]"
            >
              {(['en', 'id'] as const).map((code) => {
                const active = lang === code;
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLang(code)}
                    className={`min-h-8 rounded-full px-2.5 text-[11px] font-bold transition-colors ${
                      active
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                        : 'text-[var(--arc-text-muted)]'
                    }`}
                  >
                    {code.toUpperCase()}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              aria-label={t.header.settingsButtonLabel}
              className="m3-spring m3-state-layer flex min-h-11 items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)]"
            >
              <Settings className="h-4 w-4 text-[var(--md-sys-color-primary)]" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">{t.header.mobileSettingsLabel}</span>
            </button>
          </div>
        </header>

        <div className="flex flex-1 min-h-0 min-w-0">
          <aside
            aria-label={t.nav.mainLabel}
            className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:justify-between border-r border-[var(--arc-border-subtle)] bg-[var(--arc-sidebar)] px-4 py-6 m3-surface-transition overflow-y-auto arc-scrollbar"
          >
            <div className="space-y-6">
              <Link
                href="/"
                className="flex items-center px-2.5 py-1.5 rounded-2xl transition-opacity duration-150 hover:opacity-85"
              >
                <ArcTuneLogo mode={settings.mode} className="h-7 w-auto object-contain" />
              </Link>

              <nav aria-label={t.nav.mainLabel} className="space-y-1.5">
                <ul className="space-y-1">
                  {primaryNav.map((item) => {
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

                <div className="pt-2">
                  <div className="flex items-center justify-between gap-1">
                    <Link
                      href="/library"
                      aria-current={libraryActive ? 'page' : undefined}
                      className={`m3-spring m3-state-layer flex flex-1 min-h-11 items-center gap-3.5 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 ${
                        libraryActive
                          ? 'bg-[var(--arc-nav-active)] text-[var(--md-sys-color-on-surface)] font-semibold'
                          : 'text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-card)]/60'
                      }`}
                    >
                      <ListMusic
                        className={`h-[18px] w-[18px] shrink-0 ${
                          libraryActive ? 'text-[var(--md-sys-color-primary)]' : ''
                        }`}
                        aria-hidden="true"
                      />
                      <span>{t.nav.playlists}</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => setPlaylistsExpanded((prev) => !prev)}
                      aria-expanded={playlistsExpanded}
                      aria-label={playlistsExpanded ? t.nav.collapsePlaylists : t.nav.openPlaylists}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-card)]/60"
                    >
                      {playlistsExpanded ? (
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {playlistsExpanded && (
                    <div className="mt-1.5 pl-3 space-y-1">
                      <Link
                        href="/library"
                        className={`flex min-h-9 items-center gap-2.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                          pathname === '/library'
                            ? 'text-[var(--md-sys-color-primary)] bg-[var(--arc-card)]/80 font-semibold'
                            : 'text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]'
                        }`}
                      >
                        <Library className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{t.nav.allLibrary}</span>
                      </Link>

                      {playlists.map((pl) => {
                        const plPath = `/playlist/${encodeURIComponent(pl.id)}`;
                        const plActive = pathname === plPath;
                        const cover = pl.tracks[0]?.thumbnailUrl;
                        return (
                          <Link
                            key={pl.id}
                            href={plPath}
                            aria-current={plActive ? 'page' : undefined}
                            className={`flex min-h-9 items-center gap-2.5 rounded-xl px-3 py-1.5 text-xs transition-colors ${
                              plActive
                                ? 'bg-[var(--arc-nav-active)] text-[var(--md-sys-color-on-surface)] font-semibold'
                                : 'text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-card)]/50'
                            }`}
                          >
                            {cover ? (
                              <span className="h-5 w-5 shrink-0 overflow-hidden rounded-md bg-[var(--arc-card-elevated)]">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={cover}
                                  alt=""
                                  width={24}
                                  height={24}
                                  className="h-full w-full object-cover scale-[1.34]"
                                />
                              </span>
                            ) : (
                              <span
                                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--arc-card-elevated)] text-[11px] font-bold"
                                aria-hidden="true"
                              >
                                ♪
                              </span>
                            )}
                            <span className="truncate">{pl.name}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              </nav>
            </div>

            <div className="pt-4 border-t border-[var(--arc-border-subtle)]">
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                aria-label={t.header.settingsButtonLabel}
                className="m3-spring m3-state-layer w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 min-h-11 text-left text-sm font-medium text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-card)]"
              >
                <Settings className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                <span>{t.nav.settings}</span>
              </button>
            </div>
          </aside>

          <div
            ref={scrollViewportRef}
            className="flex flex-1 min-h-0 min-w-0 flex-col xl:flex-row overflow-y-auto xl:overflow-hidden arc-scrollbar pb-44 lg:pb-0"
          >
            <main ref={mainScrollRef} className="flex-1 min-w-0 xl:overflow-y-auto arc-scrollbar lg:pb-8">
              <LinearScrollBar containers={[scrollViewportRef, mainScrollRef]} />
              <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-7 lg:py-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <GlobalSearchBar />

                  <div
                    role="group"
                    aria-label={t.header.languageLabel}
                    className="hidden lg:inline-flex items-center rounded-full p-1 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] shrink-0"
                  >
                    {(['en', 'id'] as const).map((code) => {
                      const active = lang === code;
                      return (
                        <button
                          key={code}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setLang(code)}
                          className={`m3-spring min-h-9 rounded-full px-3.5 text-xs font-bold transition-colors ${
                            active
                              ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                              : 'text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]'
                          }`}
                        >
                          {code.toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                </div>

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
        aria-label={t.nav.mobileNav}
        className="lg:hidden fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[var(--arc-border-subtle)] bg-[var(--arc-sidebar)] px-1 py-1.5"
      >
        {[
          { href: '/', label: t.nav.home, icon: Home },
          { href: '/categories', label: t.nav.categories, icon: LayoutGrid },
          { href: '/artists', label: t.nav.artists, icon: Users },
          { href: '/library', label: t.nav.library, icon: ListMusic },
        ].map((item) => {
          const Icon = item.icon;
          const active =
            item.href === '/'
              ? pathname === '/'
              : pathname === item.href ||
                pathname.startsWith(`${item.href}/`) ||
                (item.href === '/library' && pathname.startsWith('/playlist/'));
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className="flex flex-col items-center justify-center gap-1 min-h-12 py-1 text-[11px] font-semibold"
            >
              <span
                className={`m3-spring flex h-8 w-14 items-center justify-center rounded-full ${
                  active
                    ? 'bg-[var(--arc-nav-active)] text-[var(--md-sys-color-primary)]'
                    : 'text-[var(--arc-text-muted)]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span
                className={`truncate max-w-full px-1 ${
                  active ? 'text-[var(--md-sys-color-on-surface)]' : 'text-[var(--arc-text-muted)]'
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      <ThemePickerModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </div>
  );
}
