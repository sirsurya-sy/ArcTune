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
      <SettingsPage />
    </div>
  );
}

describe('SettingsPage & ThemeContext', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('defaults to light mode and switches presets & dark/light modes interactively', () => {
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

    fireEvent.click(screen.getByRole('button', { name: /Coral Pulse/i }));
    expect(screen.getByTestId('seed')).toHaveTextContent('#FF5252');
    expect(screen.getByTestId('primary').textContent).not.toBe(initialPrimary);

    fireEvent.click(screen.getByRole('button', { name: /Dark Mode/i }));
    expect(screen.getByTestId('mode')).toHaveTextContent('dark');

    const dynamicButton = screen.getByRole('button', { name: /Follow Cover Art/i });
    expect(dynamicButton.querySelector('svg')).toBeNull();

    const colorPicker = screen.getByLabelText(/Pick custom color/i);
    expect(colorPicker.parentElement?.querySelector('svg')).not.toBeNull();
    fireEvent.change(colorPicker, { target: { value: '#123456' } });
    expect(screen.getByTestId('seed')).toHaveTextContent('#123456');
  });
});
