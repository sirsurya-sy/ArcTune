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
      <SettingsPage />
    </div>
  );
}

describe('SettingsPage & ThemeContext', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('defaults to light mode with right-aligned switches, removes presets, and updates custom accent & playback configs interactively', () => {
    render(
      <LanguageProvider>
        <ThemeProvider>
          <ThemeTestHarness />
        </ThemeProvider>
      </LanguageProvider>,
    );

    const initialPrimary = screen.getByTestId('primary').textContent;
    expect(screen.getByTestId('mode')).toHaveTextContent('light');
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Coral Pulse/i })).toBeNull();

    const followCoverSwitch = screen.getByRole('switch', { name: /Follow Cover Art/i });
    expect(followCoverSwitch).toHaveAttribute('aria-checked', 'true');
    expect(followCoverSwitch.parentElement?.querySelector('label svg')).toBeNull();

    const colorPicker = screen.getByLabelText(/Pick custom color/i);
    expect(colorPicker.parentElement?.querySelector('svg')).not.toBeNull();
    fireEvent.change(colorPicker, { target: { value: '#FF5252' } });
    expect(screen.getByTestId('seed')).toHaveTextContent('#FF5252');
    expect(screen.getByTestId('primary').textContent).not.toBe(initialPrimary);
    expect(followCoverSwitch).toHaveAttribute('aria-checked', 'false');

    const darkSwitch = screen.getByRole('switch', { name: /Dark Mode/i });
    fireEvent.click(darkSwitch);
    expect(screen.getByTestId('mode')).toHaveTextContent('dark');
    expect(darkSwitch).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(screen.getByRole('switch', { name: /Crossfade Tracks/i }));
    fireEvent.click(screen.getByRole('switch', { name: /Smooth Scrolling/i }));
    fireEvent.click(screen.getByRole('switch', { name: /Wavy Progress Bar/i }));
    expect(screen.getByTestId('crossfade')).toHaveTextContent('false');
    expect(screen.getByTestId('smooth-scroll')).toHaveTextContent('false');
    expect(screen.getByTestId('wavy-progress')).toHaveTextContent('false');
  });
});
