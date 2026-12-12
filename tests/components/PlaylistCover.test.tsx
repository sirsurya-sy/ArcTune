import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/context/LanguageContext';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { CatalogProvider } from '@/context/CatalogContext';
import { LibraryProvider } from '@/context/LibraryContext';
import { PlaylistCover } from '@/components/music/PlaylistCover';
import { CURATED_GLOBAL_TRACKS, CURATED_SHELVES } from '@/lib/youtube/seeds';
import LibraryPage from '@/app/library/page';
import LikedSongsPage from '@/app/liked/page';
import ArtistsPage from '@/app/artists/page';
import CategoriesPage from '@/app/categories/page';
import { BackupModal } from '@/components/music/BackupModal';

vi.mock('next/navigation', () => ({
  usePathname: () => '/library',
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

function TestProviders({
  children,
  withCatalog = false,
}: {
  children: ReactNode;
  withCatalog?: boolean;
}) {
  const inner = <LibraryProvider>{children}</LibraryProvider>;
  return (
    <LanguageProvider>
      <ThemeProvider>{withCatalog ? <CatalogProvider>{inner}</CatalogProvider> : inner}</ThemeProvider>
    </LanguageProvider>
  );
}

describe('PlaylistCover and updated page headers', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders ArcTune A SVG placeholder matching Light/Dark mode and falls back to placeholder if custom cover errors', () => {
    function ThemeModeCoverHarness() {
      const { setMode } = useTheme();
      return (
        <div>
          <button type="button" onClick={() => setMode('dark')}>
            Switch Dark
          </button>
          <button type="button" onClick={() => setMode('light')}>
            Switch Light
          </button>
          <PlaylistCover coverUrl={undefined} name="Night Mix" />
        </div>
      );
    }

    const { container } = render(
      <ThemeProvider>
        <ThemeModeCoverHarness />
      </ThemeProvider>,
    );
    const placeholderBox = container.querySelector('[data-cover-state="placeholder"]')!;
    expect(placeholderBox).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Night Mix' })).toHaveAttribute(
      'src',
      '/brand/arctune-mark-light.svg',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Switch Dark' }));
    expect(screen.getByRole('img', { name: 'Night Mix' })).toHaveAttribute(
      'src',
      '/brand/arctune-mark-dark.svg',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Switch Light' }));
    expect(screen.getByRole('img', { name: 'Night Mix' })).toHaveAttribute(
      'src',
      '/brand/arctune-mark-light.svg',
    );

    const { container: customContainer } = render(
      <PlaylistCover coverUrl="https://example.com/broken.jpg" name="Broken Mix" />,
    );
    expect(customContainer.firstChild).toHaveAttribute('data-cover-state', 'custom');
    const img = screen.getByRole('img', { name: 'Broken Mix' });
    fireEvent.error(img);
    expect(customContainer.firstChild).toHaveAttribute('data-cover-state', 'placeholder');
    expect(customContainer.querySelector('img')).toHaveAttribute(
      'src',
      '/brand/arctune-mark-light.svg',
    );
  });

  it('omits the three removed subtitle texts on Library, Artists, and Categories pages', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            ok: true,
            cached: false,
            source: 'curated-fallback',
            data: {
              region: 'US',
              tracks: CURATED_GLOBAL_TRACKS,
              shelves: CURATED_SHELVES,
              apiKeyConfigured: false,
            },
          }),
          { status: 200 },
        ),
      ),
    );

    const { unmount: unmountLib } = render(
      <TestProviders>
        <LibraryPage />
      </TestProviders>,
    );
    expect(
      screen.queryByText(
        /Playlists, liked tracks, and listening history saved on this device without an account\./i,
      ),
    ).not.toBeInTheDocument();
    unmountLib();

    const { unmount: unmountArtists } = render(
      <TestProviders withCatalog>
        <ArtistsPage />
      </TestProviders>,
    );
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^Artists$/i })).toBeInTheDocument();
      expect(screen.getAllByText(CURATED_GLOBAL_TRACKS[0].channelTitle).length).toBeGreaterThan(0);
    });
    expect(
      screen.queryByText(
        /Browse performers across trending charts and your local listening collection\./i,
      ),
    ).not.toBeInTheDocument();
    unmountArtists();

    render(
      <TestProviders withCatalog>
        <CategoriesPage />
      </TestProviders>,
    );
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Music Categories/i })).toBeInTheDocument();
      expect(screen.getAllByText(CURATED_GLOBAL_TRACKS[0].title).length).toBeGreaterThan(0);
    });
    expect(
      screen.queryByText(
        /Pick a category to filter tracks or start a continuous listening queue\./i,
      ),
    ).not.toBeInTheDocument();
  });

  it('allows creating a playlist via bottom-right create modal, updating cover via URL, and resetting to placeholder', () => {
    render(
      <TestProviders>
        <LibraryPage />
      </TestProviders>,
    );

    // Inline create bar and library tab bar must be removed
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('New playlist name')).not.toBeInTheDocument();

    // Open Create Playlist modal from the separate + button
    fireEvent.click(screen.getByRole('button', { name: 'Create Playlist' }));
    const modal = screen.getByRole('dialog', { name: 'Create Playlist' });
    expect(modal).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('New playlist name'), {
      target: { value: 'English' },
    });
    const submitCreate = modal.querySelector('button[type="submit"]')!;
    fireEvent.click(submitCreate);

    expect(screen.getByRole('heading', { name: 'English' })).toBeInTheDocument();
    const card = screen.getByRole('heading', { name: 'English' }).closest('article')!;
    expect(card.querySelector('[data-cover-state="placeholder"]')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Change cover for English' }));
    fireEvent.change(screen.getByLabelText('Image URL'), {
      target: { value: 'https://example.com/english-cover.jpg' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Cover' }));

    expect(card.querySelector('[data-cover-state="custom"]')).toBeInTheDocument();
    expect(card.querySelector('img[src="https://example.com/english-cover.jpg"]')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Change cover for English' }));
    fireEvent.click(screen.getByRole('button', { name: 'Use ArcTune Default' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Cover' }));

    expect(card.querySelector('[data-cover-state="placeholder"]')).toBeInTheDocument();

    // Creating a new playlist via + modal with a cover chosen beforehand
    fireEvent.click(screen.getByRole('button', { name: 'Create Playlist' }));
    fireEvent.click(screen.getByRole('button', { name: 'Choose cover image' }));
    fireEvent.change(screen.getByLabelText('Image URL'), {
      target: { value: 'https://example.com/preselected.jpg' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Cover' }));
    fireEvent.change(screen.getByLabelText('New playlist name'), {
      target: { value: 'Custom New Mix' },
    });
    const modal2 = screen.getByRole('dialog', { name: 'Create Playlist' });
    fireEvent.click(modal2.querySelector('button[type="submit"]')!);

    const newCard = screen.getByRole('heading', { name: 'Custom New Mix' }).closest('article')!;
    expect(newCard.querySelector('[data-cover-state="custom"]')).toBeInTheDocument();
    expect(newCard.querySelector('img[src="https://example.com/preselected.jpg"]')).toBeInTheDocument();
  });

  it('renders dedicated LikedSongsPage and BackupModal cleanly', () => {
    const { unmount } = render(
      <TestProviders>
        <LikedSongsPage />
      </TestProviders>,
    );
    expect(screen.getByRole('heading', { name: 'Liked Songs' })).toBeInTheDocument();
    expect(screen.getByText('No liked songs yet.')).toBeInTheDocument();
    unmount();

    render(
      <TestProviders>
        <BackupModal isOpen onClose={() => {}} />
      </TestProviders>,
    );
    expect(screen.getByRole('dialog', { name: 'Backup & Restore' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download Backup' })).toBeInTheDocument();
    expect(screen.getByLabelText('Restore JSON File')).toBeInTheDocument();
  });
});
