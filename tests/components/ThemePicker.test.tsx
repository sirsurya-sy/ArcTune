import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { LanguageProvider } from '@/context/LanguageContext';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import SettingsPage from '@/app/settings/page';

function ThemeTestHarness() {
  const { settings, tokens } = useTheme();
  return (
    <div>
      <span data-testid="mode">{settings.mode}</span>
      <span data-testid="seed">{settings.seedColor}</span>
      <span data-testid="primary">{tokens.primary}</span>
      <span data-testid="crossfade">{String(settings.crossfadeEnabled)}</span>
      <span data-testid="smooth-scroll">{String(settings.smoothScrollEnabled)}</span>
      <span data-testid="wavy-progress">{String(settings.wavyProgressEnabled)}</span>
      <span data-testid="low-end-mode">{String(settings.lowEndMode)}</span>
      <span data-testid="show-scrollbars">{String(settings.showScrollbars)}</span>
      <SettingsPage />
    </div>
  );
}

describe('SettingsPage & ThemeContext', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('defaults to dark mode with right-aligned switches, removes presets, and updates custom accent & playback configs interactively', () => {
    render(
      <LanguageProvider>
        <ThemeProvider>
          <ThemeTestHarness />
        </ThemeProvider>
      </LanguageProvider>,
    );

    expect(screen.getByTestId('mode')).toHaveTextContent('dark');
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Coral Pulse/i })).toBeNull();
    expect(screen.queryByLabelText(/Pick custom color/i)).toBeNull();
    expect(document.querySelector('#arctune-hex-input')).toBeNull();

    const followCoverSwitch = screen.getByRole('switch', { name: /Follow Cover Art/i });
    expect(followCoverSwitch).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByTestId('seed')).toHaveTextContent('#FA243C');
    expect(screen.getByTestId('primary')).toHaveTextContent('#FF475C');
    expect(followCoverSwitch.parentElement?.querySelector('label svg')).toBeNull();
    fireEvent.click(followCoverSwitch);
    expect(followCoverSwitch).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(followCoverSwitch);
    expect(followCoverSwitch).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByTestId('seed')).toHaveTextContent('#FA243C');
    expect(screen.getByTestId('primary')).toHaveTextContent('#FF475C');

    const darkSwitch = screen.getByRole('switch', { name: /Dark Mode/i });
    expect(darkSwitch).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(darkSwitch);
    expect(screen.getByTestId('mode')).toHaveTextContent('light');
    expect(darkSwitch).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(darkSwitch);
    expect(screen.getByTestId('mode')).toHaveTextContent('dark');
    expect(darkSwitch).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(screen.getByRole('switch', { name: /Crossfade Tracks/i }));
    fireEvent.click(screen.getByRole('switch', { name: /Smooth Scrolling/i }));
    fireEvent.click(screen.getByRole('switch', { name: /Wavy Progress Bar/i }));
    expect(screen.getByTestId('show-scrollbars')).toHaveTextContent('false');
    expect(document.documentElement.dataset.scrollbars).toBe('hidden');
    fireEvent.click(screen.getByRole('switch', { name: /Low-End Performance Mode/i }));
    fireEvent.click(screen.getByRole('switch', { name: /Show Scrollbars/i }));
    expect(screen.getByTestId('crossfade')).toHaveTextContent('false');
    expect(screen.getByTestId('smooth-scroll')).toHaveTextContent('false');
    expect(screen.getByTestId('wavy-progress')).toHaveTextContent('false');
    expect(screen.getByTestId('low-end-mode')).toHaveTextContent('true');
    expect(screen.getByTestId('show-scrollbars')).toHaveTextContent('true');
    expect(document.documentElement.dataset.performanceMode).toBe('lite');
    expect(document.documentElement.dataset.scrollbars).toBe('visible');
    expect(screen.getByTestId('app-version-badge')).toHaveTextContent(/^v\d+\.\d+\.\d+/);
  });
});
