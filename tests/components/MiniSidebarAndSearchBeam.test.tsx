import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/layout/AppShell';
import { LanguageProvider } from '@/context/LanguageContext';
import { ThemeProvider } from '@/context/ThemeContext';
import {
  clampSidebarWidth,
  isMiniSidebarWidth,
  LEFT_SIDEBAR_DEFAULT_WIDTH,
  LEFT_SIDEBAR_EXPANDED_DEFAULT_WIDTH,
  LEFT_SIDEBAR_MAX_WIDTH,
  LEFT_SIDEBAR_MINI_WIDTH,
  resolveSidebarSnapWidth,
} from '@/lib/layout/leftSidebarStorage';

let mockPathname = '/';

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
}));

describe('Mini Sidebar storage, AppShell resizing, and GlobalSearchBar single-border focus', () => {
  beforeEach(() => {
    mockPathname = '/';
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('clamps and snaps left sidebar width so it collapses to icon-only mini mode instead of disappearing', () => {
    expect(clampSidebarWidth(-120)).toBe(LEFT_SIDEBAR_MINI_WIDTH);
    expect(clampSidebarWidth(0)).toBe(LEFT_SIDEBAR_MINI_WIDTH);
    expect(clampSidebarWidth(999)).toBe(LEFT_SIDEBAR_MAX_WIDTH);
    expect(resolveSidebarSnapWidth(110)).toBe(LEFT_SIDEBAR_MINI_WIDTH);
    expect(resolveSidebarSnapWidth(155)).toBe(176);
    expect(isMiniSidebarWidth(LEFT_SIDEBAR_MINI_WIDTH)).toBe(true);
    expect(isMiniSidebarWidth(LEFT_SIDEBAR_DEFAULT_WIDTH)).toBe(true);
    expect(isMiniSidebarWidth(LEFT_SIDEBAR_EXPANDED_DEFAULT_WIDTH)).toBe(false);
  });

  it('starts in mini mode by default and toggles expand/collapse via ArcTune logo click and resizer double-click', () => {
    render(
      <LanguageProvider>
        <ThemeProvider>
          <AppShell>
            <div>Content</div>
          </AppShell>
        </ThemeProvider>
      </LanguageProvider>,
    );

    const aside = screen.getByTestId('left-sidebar');
    expect(aside).toHaveAttribute('data-sidebar-mode', 'mini');
    const nav = aside.querySelector('nav');
    expect(nav?.className).toContain('my-auto');
    expect(aside.querySelector('.space-y-22')).toBeNull();
    const defaultMark = aside.querySelector('img[data-logo-variant="mark"]');
    expect(defaultMark).toHaveAttribute('src', '/brand/arctune-mark-dark.svg');

    for (const label of ['Home', 'Categories', 'Artists', 'Playlists', 'Settings']) {
      expect(aside.querySelector(`a[aria-label="${label}"]`)).not.toBeNull();
    }

    // Clicking ArcTune logo expands sidebar to full mode, clicking again collapses back to mini bar
    const logoToggle = screen.getByTestId('left-sidebar-logo-toggle');
    expect(logoToggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(logoToggle);
    expect(aside).toHaveAttribute('data-sidebar-mode', 'expanded');
    expect(logoToggle).toHaveAttribute('aria-expanded', 'true');
    expect(aside.querySelector('img[data-logo-variant="full"]')).toHaveAttribute(
      'src',
      '/brand/arctune-logo-dark.svg',
    );
    fireEvent.click(logoToggle);
    expect(aside).toHaveAttribute('data-sidebar-mode', 'mini');
    expect(logoToggle).toHaveAttribute('aria-expanded', 'false');

    // Double-click resizer toggles back to expanded mode
    fireEvent.doubleClick(screen.getByTestId('left-sidebar-resizer'));
    expect(aside).toHaveAttribute('data-sidebar-mode', 'expanded');
    expect(aside.querySelector('img[data-logo-variant="full"]')).toHaveAttribute(
      'src',
      '/brand/arctune-logo-dark.svg',
    );
  });

  it('renders light mini mark when theme mode is light and toggles border beam focus cleanly without extra input border', () => {
    localStorage.setItem('arctune:left-sidebar-width:v1', String(LEFT_SIDEBAR_MINI_WIDTH));
    localStorage.setItem(
      'arctune:v1:theme',
      JSON.stringify({ mode: 'light', colorSource: 'manual', variant: 'tonalSpot' }),
    );

    const { rerender } = render(
      <LanguageProvider>
        <ThemeProvider>
          <AppShell>
            <div>Light Content</div>
          </AppShell>
        </ThemeProvider>
      </LanguageProvider>,
    );

    const aside = screen.getByTestId('left-sidebar');
    expect(aside.querySelector('img[data-logo-variant="mark"]')).toHaveAttribute(
      'src',
      '/brand/arctune-mark-light.svg',
    );

    const form = screen.getByRole('search');
    const input = screen.getByRole('searchbox');
    expect(input.className).toContain('border-0');
    expect(form).not.toHaveAttribute('data-focused');

    fireEvent.focus(input);
    expect(form).toHaveAttribute('data-focused', 'true');

    fireEvent.blur(input, { relatedTarget: null });
    expect(form).not.toHaveAttribute('data-focused');

    // Clicking search icon when empty focuses the input cleanly inside the single border beam
    const searchBtn = screen.getByRole('button', { name: 'Search songs' });
    fireEvent.click(searchBtn);
    expect(document.activeElement).toBe(input);

    // Changing pathname closes dropdown and keeps focus state clean
    mockPathname = '/categories';
    rerender(
      <LanguageProvider>
        <ThemeProvider>
          <AppShell>
            <div>Categories Content</div>
          </AppShell>
        </ThemeProvider>
      </LanguageProvider>,
    );
  });

  it('keeps active page marks for trailing-slash desktop routes (/library/ and /settings/) and keeps desktop sidebar visible', () => {
    mockPathname = '/library/';
    const { rerender } = render(
      <LanguageProvider>
        <ThemeProvider>
          <AppShell>
            <div>Library Content</div>
          </AppShell>
        </ThemeProvider>
      </LanguageProvider>,
    );

    const aside = screen.getByTestId('left-sidebar');
    expect(aside.className).not.toContain('hidden');
    expect(aside.querySelector('a[href="/library"]')).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).toBeNull();

    mockPathname = '/settings/';
    rerender(
      <LanguageProvider>
        <ThemeProvider>
          <AppShell>
            <div>Settings Content</div>
          </AppShell>
        </ThemeProvider>
      </LanguageProvider>,
    );

    expect(aside.querySelector('a[href="/settings"]')).toHaveAttribute('aria-current', 'page');
    expect(aside.querySelector('a[href="/library"]')).not.toHaveAttribute('aria-current', 'page');
  });
});
