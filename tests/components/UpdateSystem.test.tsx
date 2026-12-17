import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/context/LanguageContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { UpdateProvider } from '@/context/UpdateContext';
import { UpdateNotificationBanner } from '@/components/update/UpdateNotificationBanner';
import { SettingsView } from '@/components/theme/SettingsView';

function buildManifestPayload(latestVersion: string, notes = ['Faster startup performance', 'Refined Light Mode contrast']) {
  return {
    ok: true,
    data: {
      latestVersion,
      currentVersion: '0.2.0',
      releaseDate: '2026-12-20',
      category: 'MINOR — Feature Update',
      summary: `ArcTune v${latestVersion} brings smoother updates.`,
      releaseNotes: notes,
      updateAvailable: latestVersion !== '0.2.0',
      downloadUrl: 'https://github.com/sirsurya-sy/ArcTune/releases/latest',
      changelogUrl: 'https://github.com/sirsurya-sy/ArcTune/blob/main/CHANGELOG.md',
      publishedAt: '2026-12-20T00:00:00.000Z',
    },
  };
}

describe('Automatic Update Detection & Optional Update System', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('detects newer remote version, displays New Update Available + What\'s New, supports Later without reload, and triggers Update Now safely on Web', async () => {
    const onWebReload = vi.fn();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      if (url.includes('/api/version')) {
        return new Response(JSON.stringify(buildManifestPayload('0.3.0')), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 404 });
    });

    render(
      <LanguageProvider>
        <ThemeProvider>
          <UpdateProvider
            initialCurrentVersion="0.2.0"
            runtimeKindOverride="web"
            startupDelayMs={5}
            onWebReload={onWebReload}
          >
            <UpdateNotificationBanner />
            <SettingsView />
          </UpdateProvider>
        </ThemeProvider>
      </LanguageProvider>,
    );

    // Wait for automatic startup check to surface floating notification
    await waitFor(() => {
      expect(screen.getByTestId('update-notification-banner')).toBeInTheDocument();
    });

    expect(screen.getByText('New Update Available')).toBeInTheDocument();
    expect(screen.getByTestId('update-banner-version')).toHaveTextContent('v0.3.0');
    expect(screen.getByTestId('update-banner-notes')).toHaveTextContent('Faster startup performance');
    expect(screen.getByTestId('update-status-text')).toHaveTextContent('New update available.');
    expect(screen.getByTestId('update-latest-version')).toHaveTextContent('v0.3.0');

    // Selecting Later closes banner, performs NO reload, and preserves current running version
    fireEvent.click(screen.getByTestId('update-later-button'));
    expect(screen.queryByTestId('update-notification-banner')).toBeNull();
    expect(onWebReload).not.toHaveBeenCalled();
    expect(screen.getByTestId('app-version-badge')).toHaveTextContent('v0.2.0');

    // User can still re-check manually from Settings and then invoke Update Now
    fireEvent.click(screen.getByTestId('check-updates-button'));
    await waitFor(() => {
      expect(screen.getByTestId('update-notification-banner')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('update-now-button'));
    await waitFor(() => {
      expect(onWebReload).toHaveBeenCalledTimes(1);
    });
    expect(fetchMock).toHaveBeenCalled();
  });

  it('re-checks periodically on interval without forcing reload', async () => {
    vi.useFakeTimers();
    const onWebReload = vi.fn();
    let remoteVersion = '0.2.0';

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      if (url.includes('/api/version')) {
        return new Response(JSON.stringify(buildManifestPayload(remoteVersion)), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 404 });
    });

    render(
      <LanguageProvider>
        <ThemeProvider>
          <UpdateProvider
            initialCurrentVersion="0.2.0"
            runtimeKindOverride="web"
            startupDelayMs={10}
            checkIntervalMs={60_000}
            onWebReload={onWebReload}
          >
            <UpdateNotificationBanner />
            <SettingsView />
          </UpdateProvider>
        </ThemeProvider>
      </LanguageProvider>,
    );

    // Trigger startup check
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20);
    });
    expect(screen.queryByTestId('update-notification-banner')).toBeNull();
    expect(screen.getByTestId('update-status-text')).toHaveTextContent("You're using the latest version.");

    // Server receives a newer deployment before next periodic interval
    remoteVersion = '0.2.1';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });

    expect(screen.getByTestId('update-notification-banner')).toBeInTheDocument();
    expect(screen.getByTestId('update-banner-version')).toHaveTextContent('v0.2.1');
    expect(onWebReload).not.toHaveBeenCalled();
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('handles offline/unreachable server gracefully without blocking the app or showing false errors on desktop release open', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network down'));

    render(
      <LanguageProvider>
        <ThemeProvider>
          <UpdateProvider
            initialCurrentVersion="0.2.0"
            runtimeKindOverride="web"
            startupDelayMs={5}
          >
            <UpdateNotificationBanner />
            <SettingsView />
          </UpdateProvider>
        </ThemeProvider>
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('update-status-text')).toHaveTextContent('Unable to check for updates.');
    });
    expect(screen.queryByTestId('update-notification-banner')).toBeNull();
    expect(screen.getByTestId('app-version-badge')).toHaveTextContent('v0.2.0');
  });

  it('triggers /_desktop/open-release cleanly on Desktop when Update Now is clicked without interrupting active UI', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      if (url.includes('/api/version')) {
        return new Response(JSON.stringify(buildManifestPayload('0.4.0')), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/_desktop/open-release')) {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    });

    render(
      <LanguageProvider>
        <ThemeProvider>
          <UpdateProvider
            initialCurrentVersion="0.2.0"
            runtimeKindOverride="desktop"
            startupDelayMs={5}
          >
            <UpdateNotificationBanner hasPlayerBar />
          </UpdateProvider>
        </ThemeProvider>
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('update-notification-banner')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('update-now-button'));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/_desktop/open-release',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
