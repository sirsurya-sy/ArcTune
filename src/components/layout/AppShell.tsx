'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  Home,
  LayoutGrid,
  ListMusic,
  Settings,
  Users,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLibrary } from '@/context/LibraryContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import {
  clampSidebarWidth,
  isMiniSidebarWidth,
  LEFT_SIDEBAR_EXPANDED_DEFAULT_WIDTH,
  LEFT_SIDEBAR_MAX_WIDTH,
  LEFT_SIDEBAR_MIN_EXPANDED_WIDTH,
  LEFT_SIDEBAR_MINI_WIDTH,
  resolveSidebarSnapWidth,
  saveSidebarWidth,
  useLeftSidebarWidth,
} from '@/lib/layout/leftSidebarStorage';
import { ShellLayoutContext } from '@/context/ShellLayoutContext';
import { NowPlayingWorkspace } from '@/components/player/NowPlayingWorkspace';
import { PlayerBar } from '@/components/player/PlayerBar';
import { GlobalSearchBar } from '@/components/search/GlobalSearchBar';
import { SmoothScrollController } from '@/components/motion/SmoothScrollController';
import { GlisseInteractionController } from '@/components/motion/GlisseInteractionController';
import { SlidingSegmentedGroup } from '@/components/motion/SlidingSegmentedGroup';
import { useSearchBarShiftTransition } from '@/components/motion/useSearchBarShiftTransition';
import { PlaylistCover } from '@/components/music/PlaylistCover';
import { UpdateNotificationBanner } from '@/components/update/UpdateNotificationBanner';

function ArcTuneLogo({
  mode,
  mini = false,
  className,
}: {
  mode: 'dark' | 'light';
  mini?: boolean;
  className: string;
}) {
  const src = mini
    ? mode === 'light'
      ? '/brand/arctune-mark-light.svg'
      : '/brand/arctune-mark-dark.svg'
    : mode === 'light'
      ? '/brand/arctune-logo-light.svg'
      : '/brand/arctune-logo-dark.svg';
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={src}
      src={src}
      alt="ARC Tune"
      width={mini ? 225 : 315}
      height={mini ? 187 : 53}
      draggable={false}
      data-logo-variant={mini ? 'mark' : 'full'}
      className={className}
    />
  );
}

/** Persistent rounded workstation shell housing navigation, playlists drawer, global search, language toggle, and player dock. */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { settings } = useTheme();
  const { lang, setLang, t } = useOptionalLanguage();
  const player = useOptionalPlayer();
  const library = useOptionalLibrary();

  const [isRightPanelOpen, setIsRightPanelOpen] = useState(false);
  const [playlistsExpanded, setPlaylistsExpanded] = useState(true);
  const persistedSidebarWidth = useLeftSidebarWidth();
  const [dragSidebarWidth, setDragSidebarWidth] = useState<number | null>(null);
  const sidebarWidth = dragSidebarWidth ?? persistedSidebarWidth;
  const isDraggingSidebar = dragSidebarWidth !== null;
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const mainScrollRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.Image === 'function') {
      for (const preloadSrc of ['/brand/arctune-mark-light.svg', '/brand/arctune-mark-dark.svg']) {
        const img = new window.Image();
        img.src = preloadSrc;
      }
    }
    return () => {
      dragCleanupRef.current?.();
      dragCleanupRef.current = null;
    };
  }, []);

  const isMiniSidebar = isMiniSidebarWidth(sidebarWidth);

  const handleSidebarResizeStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    dragCleanupRef.current?.();

    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startWidth = sidebarWidth;
    const resizerEl = event.currentTarget;
    let latestWidth = startWidth;

    try {
      resizerEl.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic pointer capture rejection in test environments.
    }

    setDragSidebarWidth(startWidth);

    const handleMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      const nextWidth = clampSidebarWidth(startWidth + (moveEvent.clientX - startX));
      latestWidth = nextWidth;
      setDragSidebarWidth(nextWidth);
    };

    const finishDrag = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      dragCleanupRef.current = null;
      try {
        if (resizerEl.hasPointerCapture(pointerId)) {
          resizerEl.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore capture release errors.
      }
      const snapped = resolveSidebarSnapWidth(latestWidth);
      saveSidebarWidth(snapped);
      setDragSidebarWidth(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    dragCleanupRef.current = finishDrag;
  };

  const handleSidebarToggleMini = () => {
    const nextWidth = isMiniSidebar ? LEFT_SIDEBAR_EXPANDED_DEFAULT_WIDTH : LEFT_SIDEBAR_MINI_WIDTH;
    setDragSidebarWidth(null);
    saveSidebarWidth(nextWidth);
  };

  const handleSidebarKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    let nextWidth: number | null = null;
    if (event.key === 'ArrowLeft') {
      nextWidth = isMiniSidebar
        ? LEFT_SIDEBAR_MINI_WIDTH
        : sidebarWidth - 16 < LEFT_SIDEBAR_MIN_EXPANDED_WIDTH
          ? LEFT_SIDEBAR_MINI_WIDTH
          : sidebarWidth - 16;
    } else if (event.key === 'ArrowRight') {
      nextWidth = isMiniSidebar
        ? LEFT_SIDEBAR_MIN_EXPANDED_WIDTH
        : clampSidebarWidth(sidebarWidth + 16);
    } else if (event.key === 'Home') {
      nextWidth = LEFT_SIDEBAR_MINI_WIDTH;
    } else if (event.key === 'End') {
      nextWidth = LEFT_SIDEBAR_EXPANDED_DEFAULT_WIDTH;
    }
    if (nextWidth !== null) {
      event.preventDefault();
      const snapped = resolveSidebarSnapWidth(nextWidth);
      setDragSidebarWidth(null);
      saveSidebarWidth(snapped);
    }
  };
  const wrapperScrollRef = useRef<HTMLDivElement>(null);
  const headerRowRef = useRef<HTMLDivElement>(null);
  const searchSectionRef = useRef<HTMLDivElement>(null);
  const rightControlsSpacerRef = useRef<HTMLDivElement>(null);
  const { captureBeforeToggle } = useSearchBarShiftTransition({
    headerRowRef,
    searchSectionRef,
    rightControlsSpacerRef,
    isRightPanelOpen,
  });
  const shellLayoutValue = useMemo(
    () => ({ isRightPanelOpen }),
    [isRightPanelOpen],
  );
  const handleDesktopToolbarPanelToggle = () => {
    captureBeforeToggle();
    setIsRightPanelOpen((prev) => !prev);
  };

  const primaryNav = [
    { href: '/', label: t.nav.home, icon: Home },
    { href: '/categories', label: t.nav.categories, icon: LayoutGrid },
    { href: '/artists', label: t.nav.artists, icon: Users },
  ] as const;

  const playlists = library?.playlists ?? [];
  const activePlaylistId = useSyncExternalStore(
    (onStoreChange) => {
      if (typeof window === 'undefined') return () => {};
      window.addEventListener('popstate', onStoreChange);
      window.addEventListener('arctune:playlist-nav', onStoreChange);
      return () => {
        window.removeEventListener('popstate', onStoreChange);
        window.removeEventListener('arctune:playlist-nav', onStoreChange);
      };
    },
    () => {
      if (typeof window === 'undefined') return null;
      if (!window.location.pathname.startsWith('/playlist')) return null;
      return new URLSearchParams(window.location.search).get('id');
    },
    () => null,
  );
  const normalizedPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  const libraryActive =
    normalizedPath === '/library' ||
    normalizedPath === '/playlist' ||
    normalizedPath.startsWith('/playlist/');
  const settingsActive = normalizedPath === '/settings';
  const likedActive = normalizedPath === '/liked';
  const desktopActiveSegment =
    normalizedPath === '/'
      ? '/'
      : normalizedPath === '/categories' || normalizedPath.startsWith('/categories/')
        ? '/categories'
        : normalizedPath === '/artists' || normalizedPath.startsWith('/artists/')
          ? '/artists'
          : libraryActive
            ? '/library'
            : '';

  return (
    <div className="h-dvh p-3 lg:p-4 flex flex-col bg-[var(--arc-canvas)] text-[var(--md-sys-color-on-surface)] m3-surface-transition">
      <div className="flex flex-1 min-h-0 flex-col bg-[var(--arc-shell)] rounded-[28px] overflow-hidden border border-[var(--arc-border-panel)] [box-shadow:var(--arc-shadow-shell)] m3-surface-transition">
        <div className="flex flex-1 min-h-0 min-w-0">
          <aside
            data-testid="left-sidebar"
            data-sidebar-mode={isMiniSidebar ? 'mini' : 'expanded'}
            aria-label={t.nav.mainLabel}
            style={{ width: `${sidebarWidth}px` }}
            className={`relative flex shrink-0 flex-col border-r border-[var(--arc-border-panel)] bg-[var(--arc-sidebar)] [box-shadow:var(--arc-shadow-rail-left)] m3-surface-transition select-none ${
              isDraggingSidebar
                ? ''
                : 'transition-[width,background-color,color,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]'
            }`}
          >
            <div
              className={`flex flex-1 min-h-0 flex-col overflow-y-auto overflow-x-hidden arc-scrollbar py-6 ${
                isMiniSidebar ? 'px-2.5' : 'px-4'
              }`}
            >
              <button
                type="button"
                data-testid="left-sidebar-logo-toggle"
                onClick={handleSidebarToggleMini}
                aria-label={
                  isMiniSidebar
                    ? `${t.nav.mainLabel}: expand sidebar`
                    : `${t.nav.mainLabel}: collapse sidebar`
                }
                aria-expanded={!isMiniSidebar}
                title="ARC Tune"
                className={`shrink-0 flex items-center rounded-2xl transition-opacity duration-150 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] cursor-pointer ${
                  isMiniSidebar ? 'justify-center px-1 py-1.5' : 'justify-start px-2.5 py-1.5'
                }`}
              >
                <ArcTuneLogo
                  mode={settings.mode}
                  mini={isMiniSidebar}
                  className={
                    isMiniSidebar ? 'h-7 w-7 object-contain' : 'h-7 w-auto object-contain'
                  }
                />
              </button>

              <nav aria-label={t.nav.mainLabel} className="my-auto py-4 space-y-1">
                  <SlidingSegmentedGroup
                    activeKey={desktopActiveSegment}
                    orientation="vertical"
                    variant="tab-bar"
                    role="none"
                    className="space-y-1"
                    pillClassName="rounded-2xl border border-[var(--arc-accent-border)] bg-[var(--arc-nav-active)] [box-shadow:var(--arc-shadow-control)]"
                  >
                    <ul className="space-y-1">
                      {primaryNav.map((item) => {
                        const Icon = item.icon;
                        const active =
                          item.href === '/'
                            ? normalizedPath === '/'
                            : normalizedPath === item.href || normalizedPath.startsWith(`${item.href}/`);
                        return (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              data-segment-id={item.href}
                              draggable={false}
                              aria-label={item.label}
                              title={isMiniSidebar ? item.label : undefined}
                              aria-current={active ? 'page' : undefined}
                              className={`relative z-10 m3-state-layer flex min-h-11 items-center rounded-2xl border py-2.5 text-sm font-medium transition-colors duration-150 ${
                                isMiniSidebar ? 'justify-center px-0 gap-0' : 'gap-3.5 px-3.5'
                              } ${
                                active
                                  ? 'bg-[var(--arc-nav-active)] border-[var(--arc-accent-border)] [box-shadow:var(--arc-shadow-control)] text-[var(--md-sys-color-on-surface)] font-semibold'
                                  : 'border-transparent text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-hover-surface)]'
                              }`}
                            >
                              <Icon
                                className={`h-[18px] w-[18px] shrink-0 ${
                                  active ? 'text-[var(--arc-accent-text)]' : ''
                                }`}
                                aria-hidden="true"
                              />
                              <span className={isMiniSidebar ? 'sr-only' : 'truncate'}>
                                {item.label}
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>

                    <div className="flex items-center justify-between gap-1">
                      <Link
                        href="/library"
                        data-segment-id="/library"
                        draggable={false}
                        aria-label={t.nav.playlists}
                        title={isMiniSidebar ? t.nav.playlists : undefined}
                        aria-current={libraryActive ? 'page' : undefined}
                        className={`relative z-10 m3-state-layer flex flex-1 min-h-11 items-center rounded-2xl border py-2.5 text-sm font-medium transition-colors duration-150 ${
                          isMiniSidebar ? 'justify-center px-0 gap-0' : 'gap-3.5 px-3.5'
                        } ${
                          libraryActive
                            ? 'bg-[var(--arc-nav-active)] border-[var(--arc-accent-border)] [box-shadow:var(--arc-shadow-control)] text-[var(--md-sys-color-on-surface)] font-semibold'
                            : 'border-transparent text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-hover-surface)]'
                        }`}
                      >
                        <ListMusic
                          className={`h-[18px] w-[18px] shrink-0 ${
                            libraryActive ? 'text-[var(--arc-accent-text)]' : ''
                          }`}
                          aria-hidden="true"
                        />
                        <span className={isMiniSidebar ? 'sr-only' : 'truncate'}>
                          {t.nav.playlists}
                        </span>
                      </Link>

                      {!isMiniSidebar && playlists.length > 0 && (
                        <button
                          type="button"
                          data-glisse-ignore="true"
                          onClick={() => setPlaylistsExpanded((prev) => !prev)}
                          aria-expanded={playlistsExpanded}
                          aria-label={playlistsExpanded ? t.nav.collapsePlaylists : t.nav.openPlaylists}
                          className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-hover-surface)]"
                        >
                          <ChevronDown
                            className={`h-4 w-4 transition-transform duration-350 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                              playlistsExpanded ? 'rotate-180' : 'rotate-0'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      )}
                    </div>
                  </SlidingSegmentedGroup>

                  {!isMiniSidebar && playlists.length > 0 && (
                    <div
                      data-testid="sidebar-playlists-drawer"
                      data-expanded={playlistsExpanded ? 'true' : 'false'}
                      aria-hidden={!playlistsExpanded}
                      className={`grid transition-[grid-template-rows,opacity,margin] duration-350 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                        playlistsExpanded
                          ? 'mt-1.5 grid-rows-[1fr] opacity-100'
                          : 'mt-0 grid-rows-[0fr] opacity-0 pointer-events-none'
                      }`}
                    >
                      <div className={playlistsExpanded ? 'overflow-visible' : 'overflow-hidden'}>
                        <div className={`pl-3 space-y-1 ${playlistsExpanded ? '' : 'invisible'}`}>
                          {playlists.map((pl, idx) => {
                            const plPath = `/playlist?id=${encodeURIComponent(pl.id)}`;
                            const plActive = normalizedPath === '/playlist' && activePlaylistId === pl.id;
                            return (
                              <Link
                                key={pl.id}
                                href={plPath}
                                onClick={() => {
                                  window.setTimeout(() => {
                                    window.dispatchEvent(new Event('arctune:playlist-nav'));
                                  }, 0);
                                }}
                                tabIndex={playlistsExpanded ? undefined : -1}
                                aria-current={plActive ? 'page' : undefined}
                                style={
                                  playlistsExpanded
                                    ? { animationDelay: `${Math.min(idx, 8) * 45}ms` }
                                    : undefined
                                }
                                className={`flex min-h-9 items-center gap-2.5 rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                                  playlistsExpanded
                                    ? 'arc-playlist-bounce-item'
                                    : 'opacity-0 -translate-y-2 scale-95'
                                } ${
                                  plActive
                                    ? 'bg-[var(--arc-nav-active)] border-[var(--arc-accent-border)] text-[var(--md-sys-color-on-surface)] font-semibold'
                                    : 'border-transparent text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-hover-surface)]'
                                }`}
                              >
                                <PlaylistCover
                                  coverUrl={pl.coverUrl}
                                  name={pl.name}
                                  size="xs"
                                  decorative
                                  className="h-5 w-5 shrink-0 rounded-md border border-[var(--arc-border-subtle)]"
                                />
                                <span className="truncate">{pl.name}</span>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </nav>

              <div className="shrink-0 pt-4 border-t border-[var(--arc-border-panel)]">
                <Link
                  href="/settings"
                  aria-label={t.nav.settings}
                  title={isMiniSidebar ? t.nav.settings : undefined}
                  aria-current={settingsActive ? 'page' : undefined}
                  className={`m3-spring m3-state-layer w-full flex items-center rounded-2xl border py-2.5 min-h-11 text-left text-sm font-medium transition-colors duration-150 ${
                    isMiniSidebar ? 'justify-center px-0 gap-0' : 'gap-3.5 px-3.5'
                  } ${
                    settingsActive
                      ? 'bg-[var(--arc-nav-active)] border-[var(--arc-accent-border)] [box-shadow:var(--arc-shadow-control)] text-[var(--md-sys-color-on-surface)] font-semibold'
                      : 'border-transparent text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-hover-surface)]'
                  }`}
                >
                  <Settings
                    className={`h-[18px] w-[18px] shrink-0 ${
                      settingsActive ? 'text-[var(--arc-accent-text)]' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <span className={isMiniSidebar ? 'sr-only' : 'truncate'}>{t.nav.settings}</span>
                </Link>
              </div>
            </div>

            <div
              role="separator"
              tabIndex={0}
              data-testid="left-sidebar-resizer"
              aria-orientation="vertical"
              aria-label={t.nav.resizeSidebar}
              aria-valuemin={LEFT_SIDEBAR_MINI_WIDTH}
              aria-valuemax={LEFT_SIDEBAR_MAX_WIDTH}
              aria-valuenow={sidebarWidth}
              title={t.nav.resizeSidebar}
              onPointerDown={handleSidebarResizeStart}
              onDoubleClick={handleSidebarToggleMini}
              onKeyDown={handleSidebarKeyDown}
              onDragStart={(e) => e.preventDefault()}
              style={{ touchAction: 'none' }}
              className={`group/resizer absolute inset-y-0 -right-1.5 z-40 flex w-3 cursor-col-resize items-center justify-center focus-visible:outline-none ${
                isDraggingSidebar ? 'bg-[var(--arc-accent-soft)]' : ''
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-10 w-1 rounded-full transition-opacity duration-150 ${
                  isDraggingSidebar
                    ? 'bg-[var(--md-sys-color-primary)] opacity-95'
                    : 'bg-[var(--arc-border-strong)] opacity-0 group-hover/resizer:opacity-80 group-focus-visible/resizer:opacity-95'
                }`}
              />
            </div>
          </aside>

          <div
            ref={wrapperScrollRef}
            className="flex flex-1 min-h-0 min-w-0 flex-row overflow-hidden"
          >
            <main
              ref={mainScrollRef}
              className="flex flex-1 flex-col min-w-0 overflow-y-auto arc-scrollbar pb-8"
            >
              <div className="mx-auto flex w-full max-w-[1400px] grow shrink-0 flex-col gap-6 px-5 py-5 lg:px-7 lg:py-6">
                <div
                  ref={headerRowRef}
                  data-testid="header-search-row"
                  className="relative z-30 flex items-center justify-between gap-2 w-full"
                >
                  <div
                    aria-hidden="true"
                    className={`hidden lg:block lg:grow lg:shrink lg:basis-0 lg:min-w-[2rem] xl:min-w-0 ${
                      isRightPanelOpen ? 'lg:hidden' : ''
                    }`}
                  />

                  <div
                    ref={searchSectionRef}
                    data-testid="header-search-section"
                    data-search-align={isRightPanelOpen ? 'start' : 'center'}
                    className={`flex flex-1 min-w-0 items-center gap-3 lg:grow-0 lg:shrink lg:basis-[39.5rem] max-w-[39.5rem] ${
                      isRightPanelOpen ? 'lg:basis-[35.5rem] max-w-[35.5rem]' : ''
                    }`}
                  >
                    <Link
                      href="/liked"
                      aria-label={t.header.likedSongsAria}
                      title={t.header.likedSongsAria}
                      aria-current={likedActive ? 'page' : undefined}
                      className={`m3-spring m3-state-layer flex h-11 w-11 shrink-0 items-center justify-center rounded-full border [box-shadow:var(--arc-shadow-control)] transition-colors ${
                        likedActive
                          ? 'bg-[var(--arc-nav-active)] border-[var(--arc-accent-border)] text-[var(--arc-accent-text)]'
                          : 'bg-[var(--arc-input-bg)] border-[var(--arc-border-strong)] text-[var(--arc-text-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] hover:text-[var(--md-sys-color-on-surface)]'
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${likedActive ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                    </Link>

                    <GlobalSearchBar className="relative flex-1 min-w-0" routeKey={normalizedPath} />
                  </div>

                  <div
                    ref={rightControlsSpacerRef}
                    className={`flex shrink-0 items-center justify-end lg:grow lg:min-w-fit ${
                      isRightPanelOpen ? 'lg:basis-0' : 'lg:basis-[3.5rem]'
                    }`}
                  >
                    <div
                      data-testid="header-right-controls"
                      className="flex items-center gap-2 pl-3 shrink-0"
                    >
                      <SlidingSegmentedGroup
                        activeKey={lang}
                        role="group"
                        ariaLabel={t.header.languageLabel}
                        className="inline-flex items-center rounded-full p-1 bg-[var(--arc-input-bg)] border border-[var(--arc-border-strong)] [box-shadow:var(--arc-shadow-control)]"
                        pillClassName="rounded-full bg-[var(--md-sys-color-primary)]"
                      >
                        {(['en', 'id'] as const).map((code) => {
                          const active = lang === code;
                          return (
                            <button
                              key={code}
                              type="button"
                              data-segment-id={code}
                              aria-pressed={active}
                              onClick={() => setLang(code)}
                              className={`relative z-10 inline-flex items-center justify-center leading-none min-h-9 rounded-full px-3.5 text-xs font-bold transition-colors ${
                                active
                                  ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                                  : 'text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)]'
                              }`}
                            >
                              {code.toUpperCase()}
                            </button>
                          );
                        })}
                      </SlidingSegmentedGroup>

                      {player && (
                        <button
                          type="button"
                          data-testid="desktop-right-panel-toggle"
                          onClick={handleDesktopToolbarPanelToggle}
                          aria-label={
                            isRightPanelOpen
                              ? t.header.hideRightPanel
                              : t.header.showRightPanel
                          }
                          title={
                            isRightPanelOpen
                              ? t.header.hideRightPanel
                              : t.header.showRightPanel
                          }
                          aria-expanded={isRightPanelOpen}
                          aria-controls="arctune-right-panel"
                          className={`m3-spring inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] ${
                            isRightPanelOpen
                              ? 'text-[var(--arc-accent-text)] hover:text-[var(--md-sys-color-on-surface)]'
                              : 'text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)]'
                          }`}
                        >
                          {isRightPanelOpen ? (
                            <ChevronRight className="h-5 w-5" aria-hidden="true" />
                          ) : (
                            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <ShellLayoutContext.Provider value={shellLayoutValue}>
                  {children}
                </ShellLayoutContext.Provider>
              </div>
            </main>

            {player && <NowPlayingWorkspace isDesktopOpen={isRightPanelOpen} />}
          </div>
        </div>

        {player && <PlayerBar isSheetOpen={false} onOpenSheet={handleDesktopToolbarPanelToggle} />}
      </div>

      <UpdateNotificationBanner hasPlayerBar={Boolean(player?.currentTrack)} />
      <GlisseInteractionController />
      <SmoothScrollController mainScrollRef={mainScrollRef} wrapperScrollRef={wrapperScrollRef} />
    </div>
  );
}
